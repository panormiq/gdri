/**
 * Rédacteur de spec : il met à jour la fiche d'un agent déjà nommé.
 * Il ne crée pas l'agent et il ne fait pas son travail.
 * Fichier : backend/core/project/specAgent.js
 */

const fs = require('fs');
const path = require('path');
const { readProject } = require('./projectStore');
const { list, find } = require('./agentPool');
const MARK = '---SPEC---';
const MAX_LINES = 8;
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function oneLine(value, label, max) {
  const text = String(value || '').trim();
  if (!text || text.length > max) throw fail(400, `${label} requis`);
  return text;
}

function linesOf(value, label) {
  const list = Array.isArray(value) ? value : String(value || '').split('\n');
  const clean = list.map((item) => String(item || '').trim()).filter(Boolean);
  if (!clean.length || clean.length > MAX_LINES || clean.some((item) => item.length > 200)) {
    throw fail(400, `${label} requis`);
  }
  return clean;
}

function pathKey(value) {
  return String(value || '').trim().replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function markdownOf(card) {
  const lines = [`# ${card.title}`, '', card.role, '', '## Fait', ''];
  card.does.forEach((item) => lines.push(`- ${item}`));
  lines.push('', '## Ne fait pas', '');
  card.doesNot.forEach((item) => lines.push(`- ${item}`));
  lines.push('', '## Entrée', '', card.input, '', '## Sortie', '', card.output, '');
  return `${lines.join('\n')}\n`;
}

function projectAgentsDir(root, entrepriseId, projectId) {
  readProject(root, entrepriseId, projectId);
  return path.join(root, entrepriseId, projectId, 'agents');
}

function cleanCard(raw) {
  if (!raw || typeof raw !== 'object' || !ID_RE.test(String(raw.id || ''))) return null;
  const list = (value) => (Array.isArray(value) ? value : []).map((item) => String(item || '').trim()).filter(Boolean).slice(0, MAX_LINES);
  return {
    id: String(raw.id),
    title: String(raw.title || raw.id).trim().slice(0, 80),
    role: String(raw.role || '').trim().slice(0, 240),
    does: list(raw.does),
    doesNot: list(raw.doesNot),
    input: String(raw.input || '').trim().slice(0, 160),
    output: String(raw.output || '').trim().slice(0, 160),
    folder: String(raw.folder || '').trim()
  };
}

function readCards(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort().map((name) => {
    try {
      return cleanCard(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
    } catch (error) {
      return null;
    }
  }).filter(Boolean);
}

function isPath(value) {
  return /[\\/]/.test(String(value || ''));
}

function flowOf(agents) {
  const linked = agents.filter((agent) => isPath(agent.input) && isPath(agent.output));
  const byInput = new Map();
  linked.forEach((agent) => {
    const key = pathKey(agent.input);
    if (!byInput.has(key)) byInput.set(key, []);
    byInput.get(key).push(agent);
  });
  const produced = new Set(linked.map((agent) => pathKey(agent.output)));
  const seen = new Set();
  const steps = [];
  function walk(agent) {
    if (!agent || seen.has(agent.id)) return;
    seen.add(agent.id);
    steps.push({ id: agent.id, title: agent.title, input: agent.input, output: agent.output });
    (byInput.get(pathKey(agent.output)) || []).forEach(walk);
  }
  linked.filter((agent) => !produced.has(pathKey(agent.input))).forEach(walk);
  linked.forEach(walk);
  return steps;
}

function board(root, entrepriseId, projectId) {
  const cards = readCards(projectAgentsDir(root, entrepriseId, projectId));
  const byId = new Map(cards.map((card) => [card.id, card]));
  const agents = list().map((agent) => {
    const card = byId.get(agent.id);
    byId.delete(agent.id);
    if (!card) return { ...agent, origin: 'pool' };
    return {
      ...agent,
      role: card.role,
      does: card.does,
      doesNot: card.doesNot,
      input: card.input,
      output: card.output,
      origin: 'projet'
    };
  });
  byId.forEach((card) => agents.push({ ...card, folder: card.folder || 'ajoute', origin: 'ajoute' }));
  return { agents, flow: flowOf(agents) };
}

function writeCard(dir, card) {
  const stored = {
    id: card.id,
    title: card.title,
    folder: card.folder || '',
    role: card.role,
    does: card.does,
    doesNot: card.doesNot,
    input: card.input,
    output: card.output
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${stored.id}.json`), `${JSON.stringify(stored, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, `${stored.id}.md`), markdownOf(stored));
  return stored;
}

function promptFor(agent, text) {
  const current = {
    role: agent.role,
    does: agent.does,
    doesNot: agent.doesNot,
    input: agent.input,
    output: agent.output
  };
  return [
    'Tu es le rédacteur de spec. Tu mets à jour la spec d\'un agent déjà nommé.',
    'Tu ne crées pas l\'agent. Tu ne fais pas son travail. Tu gardes le même titre.',
    'Écris d\'abord deux phrases en français, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"role":"","does":[""],"doesNot":[""],"input":"","output":""}',
    '',
    `Agent : ${agent.title}`,
    `Spec actuelle : ${JSON.stringify(current)}`,
    '',
    `Demande : ${text}`
  ].join('\n');
}

function parseCard(raw) {
  const text = String(raw || '').trim();
  const mark = text.indexOf(MARK);
  const source = mark >= 0 ? text.slice(mark + MARK.length) : text;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw fail(502, 'Réponse du rédacteur illisible');
  try {
    return JSON.parse(source.slice(start, end + 1));
  } catch (error) {
    throw fail(502, 'Réponse du rédacteur illisible');
  }
}

function cardFrom(agent, raw) {
  return {
    id: agent.id,
    title: agent.title,
    folder: agent.folder || 'ajoute',
    role: oneLine(raw && raw.role, 'Rôle', 240),
    does: linesOf(raw && raw.does, 'Fait'),
    doesNot: linesOf(raw && raw.doesNot, 'Ne fait pas'),
    input: oneLine(raw && raw.input, 'Entrée', 160),
    output: oneLine(raw && raw.output, 'Sortie', 160)
  };
}

async function revise(root, entrepriseId, projectId, request, generate) {
  const body = request && typeof request === 'object' ? request : {};
  const text = String(body.text || '').trim();
  if (!text || text.length > 2000) throw fail(400, 'Demande requise');
  const id = String(body.id || '').trim();
  if (!ID_RE.test(id)) throw fail(400, 'Agent inconnu');
  const current = board(root, entrepriseId, projectId).agents.find((agent) => agent.id === id);
  if (!current) throw fail(400, 'Agent inconnu');
  const result = await generate(promptFor(current, text));
  if (!result || !result.success) {
    throw fail(502, (result && result.error && result.error.message) || 'Rédacteur de spec indisponible');
  }
  let card;
  try {
    card = cardFrom(current, parseCard(result.raw));
  } catch (error) {
    if (error.status === 400 || error.status === 502) throw fail(502, 'Réponse du rédacteur illisible');
    throw error;
  }
  writeCard(projectAgentsDir(root, entrepriseId, projectId), card);
  const next = board(root, entrepriseId, projectId);
  return {
    reply: `Spec mise à jour : ${card.title}.`,
    agent: next.agents.find((agent) => agent.id === card.id),
    agents: next.agents,
    flow: next.flow
  };
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findCited(label) {
  const exact = find('', label);
  if (exact) return exact;
  const key = fold(label);
  if (!key) return null;
  return list().find((agent) => {
    const title = fold(agent.title);
    return title.startsWith(key) || key.startsWith(title);
  }) || null;
}

function namedIn(workflow) {
  const seen = new Set();
  const agents = [];
  function add(agent) {
    if (!agent || seen.has(agent.id)) return;
    seen.add(agent.id);
    agents.push(agent);
  }
  add(find(workflow.agent));
  (workflow.steps || []).forEach((step) => {
    add(findCited(step.from));
    add(findCited(step.to));
  });
  return agents;
}

function sameAgent(agent, label) {
  const found = findCited(label);
  return !!(found && found.id === agent.id);
}

function lineOf(step) {
  return String(step.manner || step.title || '').trim().slice(0, 200);
}

function incomingOf(agent, step) {
  if (step.kind === 'gate') {
    if (!sameAgent(agent, step.to)) return '';
    return (step.needs || []).map((need) => need.value).filter(Boolean).join(' + ').slice(0, 160);
  }
  if (!step.input) return '';
  if (sameAgent(agent, step.to)) return String(step.input).slice(0, 160);
  if (step.kind === 'handoff' && sameAgent(agent, step.from)) return String(step.input).slice(0, 160);
  return '';
}

function outgoingOf(agent, step) {
  if (!step.output || !sameAgent(agent, step.to)) return '';
  return String(step.output).slice(0, 160);
}

function pushLine(list, line) {
  const text = String(line || '').trim().slice(0, 200);
  if (!text || list.includes(text) || list.length >= MAX_LINES) return;
  list.push(text);
}

function specFrom(agent, workflow) {
  const does = [];
  const refuses = [];
  let input = '';
  let output = '';
  (workflow.steps || []).forEach((step) => {
    const owner = agent.id === workflow.agent;
    const cited = sameAgent(agent, step.from) || sameAgent(agent, step.to);
    if (!owner && !cited) return;
    pushLine(does, lineOf(step));
    if (cited || (owner && step.kind === 'start')) {
      (step.does || []).forEach((item) => pushLine(does, item));
      (step.doesNot || []).forEach((item) => pushLine(refuses, item));
    }
    if (!input) input = incomingOf(agent, step);
    const produced = outgoingOf(agent, step);
    if (produced) output = produced;
  });
  return {
    id: agent.id,
    title: agent.title,
    folder: agent.folder || '',
    role: agent.role,
    does: does.length ? does : [agent.title],
    doesNot: refuses.length ? refuses : (agent.doesNot && agent.doesNot.length ? agent.doesNot : ['Ne dépasse pas son rôle.']),
    input: input || agent.input || 'la demande',
    output: output || agent.output || 'le travail confié'
  };
}

function applyWorkflow(root, entrepriseId, projectId, workflow) {
  const dir = projectAgentsDir(root, entrepriseId, projectId);
  const specs = namedIn(workflow).map((agent) => {
    const card = writeCard(dir, specFrom(agent, workflow));
    return { id: card.id, title: card.title };
  });
  return { specs };
}

module.exports = { board, revise, flowOf, applyWorkflow };
