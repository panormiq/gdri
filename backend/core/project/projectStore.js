/**
 * Projets sur disque : un dossier, un contrat .json, un .md du même nom.
 * Fichier : backend/core/project/projectStore.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { webProjectTree } = require('./projectWeb');
const { questionsFor } = require('./blockQuestions');
const { find } = require('./agentPool');

const AGENTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'agents.json'), 'utf8'));

function agentTitle(id) {
  const pooled = find(id);
  if (pooled) return pooled.title;
  const found = AGENTS.find((agent) => agent.id === id);
  return found ? found.title : id;
}

function dialogueOf(contract) {
  const replies = contract.replies && typeof contract.replies === 'object' ? contract.replies : {};
  const asked = [];
  let next = null;
  questionsFor(contract.agent).forEach((question) => {
    if (replies[question.id]) {
      asked.push({ id: question.id, ask: question.ask, text: String(replies[question.id]) });
    } else if (!next) {
      next = { id: question.id, ask: question.ask };
    }
  });
  return { agentTitle: agentTitle(contract.agent), asked, next };
}

function writeMarkdown(dir, id, contract) {
  const lines = [`# ${contract.title}`, ''];
  dialogueOf(contract).asked.forEach((turn) => {
    lines.push(turn.ask, '', turn.text, '');
  });
  fs.writeFileSync(path.join(dir, `${id}.md`), `${lines.join('\n')}\n`);
}

const DEFAULT_ROOT = path.join(__dirname, '../../data/projects');
const ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const STEP_RE = /^A[0-9]+(-[a-z0-9]+)?$/;

function slug(name) {
  const base = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const tail = crypto.randomBytes(3).toString('hex');
  return `${base || 'projet'}-${tail}`;
}

function assertId(value, label) {
  if (!ID_RE.test(String(value || ''))) {
    const error = new Error(`${label} invalide`);
    error.status = 400;
    throw error;
  }
}

function parseAddress(address) {
  const raw = String(address || 'A0').trim();
  const steps = raw.split('/').filter(Boolean);
  if (!steps.length || steps[0] !== 'A0') {
    const error = new Error('Le chemin part de A0');
    error.status = 400;
    throw error;
  }
  steps.forEach((step) => {
    if (!STEP_RE.test(step)) {
      const error = new Error('Chemin invalide');
      error.status = 400;
      throw error;
    }
  });
  return steps;
}

function writeTree(parentDir, tree) {
  const dir = path.join(parentDir, tree.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${tree.id}.json`), `${JSON.stringify(tree.contract, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, `${tree.id}.md`), tree.md);
  (tree.children || []).forEach((child, index) => {
    child.contract.order = index;
    writeTree(dir, child);
  });
}

function readContract(dir, id) {
  const file = path.join(dir, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function childIds(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && STEP_RE.test(entry.name))
    .map((entry) => entry.name);
}

function createProject(root, entrepriseId, name) {
  assertId(entrepriseId, 'Entreprise');
  const title = String(name || '').trim();
  if (!title || title.length > 80) {
    const error = new Error('Nom de projet requis');
    error.status = 400;
    throw error;
  }
  const id = slug(title);
  const dir = path.join(root, entrepriseId, id);
  fs.mkdirSync(dir, { recursive: true });
  const meta = { id, name: title, createdAt: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, 'project.json'), `${JSON.stringify(meta, null, 2)}\n`);
  writeTree(dir, webProjectTree(title));
  return meta;
}

function listProjects(root, entrepriseId) {
  assertId(entrepriseId, 'Entreprise');
  const dir = path.join(root, entrepriseId);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const file = path.join(dir, entry.name, 'project.json');
      if (!fs.existsSync(file)) return null;
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    })
    .filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function projectDir(root, entrepriseId, projectId) {
  assertId(entrepriseId, 'Entreprise');
  assertId(projectId, 'Projet');
  const base = path.resolve(root, entrepriseId);
  const dir = path.resolve(base, projectId);
  const rel = path.relative(base, dir);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    const error = new Error('Projet invalide');
    error.status = 400;
    throw error;
  }
  return dir;
}

function readProject(root, entrepriseId, projectId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const file = path.join(dir, 'project.json');
  if (!fs.existsSync(file)) {
    const error = new Error('Projet introuvable');
    error.status = 404;
    throw error;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function setProjectLlm(root, entrepriseId, projectId, llmId) {
  const id = String(llmId || '').trim();
  if (!id || id.length > 180 || id.includes('..') || !/^[A-Za-z0-9_.:/-]+$/.test(id)) {
    const error = new Error('LLM invalide');
    error.status = 400;
    throw error;
  }
  const dir = projectDir(root, entrepriseId, projectId);
  const file = path.join(dir, 'project.json');
  if (!fs.existsSync(file)) {
    const error = new Error('Projet introuvable');
    error.status = 404;
    throw error;
  }
  const meta = JSON.parse(fs.readFileSync(file, 'utf8'));
  meta.llmId = id;
  fs.writeFileSync(file, `${JSON.stringify(meta, null, 2)}\n`);
  return meta;
}

function setScenarioFlow(root, entrepriseId, projectId, flowId) {
  const id = String(flowId || '').trim();
  if (id && !/^[a-f0-9]{24}$/i.test(id)) {
    const error = new Error('Agent invalide');
    error.status = 400;
    throw error;
  }
  const dir = projectDir(root, entrepriseId, projectId);
  const file = path.join(dir, 'project.json');
  if (!fs.existsSync(file)) {
    const error = new Error('Projet introuvable');
    error.status = 404;
    throw error;
  }
  const meta = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (id) meta.scenarioFlowId = id;
  else delete meta.scenarioFlowId;
  fs.writeFileSync(file, `${JSON.stringify(meta, null, 2)}\n`);
  return { id: meta.id, scenarioFlowId: meta.scenarioFlowId || '' };
}

function deleteProject(root, entrepriseId, projectId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const metaFile = path.join(dir, 'project.json');
  if (!fs.existsSync(metaFile)) {
    const error = new Error('Projet introuvable');
    error.status = 404;
    throw error;
  }
  fs.rmSync(dir, { recursive: true });
  return { id: projectId };
}

function readNode(root, entrepriseId, projectId, address) {
  assertId(entrepriseId, 'Entreprise');
  assertId(projectId, 'Projet');
  const steps = parseAddress(address);
  const projectDir = path.join(root, entrepriseId, projectId);
  const metaFile = path.join(projectDir, 'project.json');
  if (!fs.existsSync(metaFile)) {
    const error = new Error('Projet introuvable');
    error.status = 404;
    throw error;
  }
  let dir = projectDir;
  let contract = null;
  const crumbs = [];
  for (let i = 0; i < steps.length; i += 1) {
    dir = path.join(dir, steps[i]);
    contract = readContract(dir, steps[i]);
    if (!contract) {
      const error = new Error('Carte introuvable');
      error.status = 404;
      throw error;
    }
    crumbs.push({
      id: steps[i],
      title: contract.title,
      address: steps.slice(0, i + 1).join('/')
    });
  }
  const markdown = fs.readFileSync(path.join(dir, `${steps[steps.length - 1]}.md`), 'utf8');
  const children = childIds(dir).map((kid) => {
    const kidContract = readContract(path.join(dir, kid), kid);
    if (!kidContract) return null;
    return {
      id: kid,
      title: kidContract.title,
      agent: kidContract.agent,
      agentTitle: agentTitle(kidContract.agent),
      output: kidContract.output,
      order: Number(kidContract.order) || 0,
      replies: kidContract.replies || {},
      architecture: kidContract.architecture || '',
      discussion: kidContract.discussion || [],
      markdown: fs.existsSync(path.join(dir, kid, `${kid}.md`))
        ? fs.readFileSync(path.join(dir, kid, `${kid}.md`), 'utf8')
        : '',
      address: `${steps.join('/')}/${kid}`
    };
  }).filter(Boolean).sort((a, b) => a.order - b.order);
  return {
    project: JSON.parse(fs.readFileSync(metaFile, 'utf8')),
    address: steps.join('/'),
    parent: steps.length > 1 ? steps.slice(0, -1).join('/') : null,
    crumbs,
    contract: { ...contract, agentTitle: agentTitle(contract.agent) },
    dialogue: dialogueOf(contract),
    markdown,
    children
  };
}

function replyToNode(root, entrepriseId, projectId, address, text) {
  const answer = String(text || '').trim();
  if (!answer) {
    const error = new Error('Réponse vide');
    error.status = 400;
    throw error;
  }
  const node = readNode(root, entrepriseId, projectId, address);
  if (!node.dialogue.next) {
    const error = new Error('Rien à demander');
    error.status = 400;
    throw error;
  }
  const steps = parseAddress(address);
  let dir = path.join(root, entrepriseId, projectId);
  steps.forEach((step) => {
    dir = path.join(dir, step);
  });
  const id = steps[steps.length - 1];
  const contract = readContract(dir, id);
  contract.replies = contract.replies && typeof contract.replies === 'object' ? contract.replies : {};
  contract.replies[node.dialogue.next.id] = answer;
  fs.writeFileSync(path.join(dir, `${id}.json`), `${JSON.stringify(contract, null, 2)}\n`);
  writeMarkdown(dir, id, contract);
  return readNode(root, entrepriseId, projectId, address);
}

module.exports = {
  DEFAULT_ROOT,
  createProject,
  listProjects,
  readProject,
  setProjectLlm,
  setScenarioFlow,
  deleteProject,
  readNode,
  replyToNode,
  parseAddress
};
