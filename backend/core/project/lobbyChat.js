/**
 * Discussions d'entrée. Un chat simple, ou une discussion rattachée à un projet.
 * Fichier : backend/core/project/lobbyChat.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { listProjects } = require('./projectStore');
const evdakinaTurn = require('./evdakinaTurn');

const ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function assertEntreprise(id) {
  if (!ID_RE.test(String(id || ''))) throw fail(400, 'Entreprise invalide');
}

function lobbyDir(root, entrepriseId) {
  assertEntreprise(entrepriseId);
  return path.join(root, entrepriseId, '_lobby');
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function contextFile(dir) {
  return path.join(dir, 'context.json');
}

function talksDir(dir) {
  return path.join(dir, 'conversations');
}

function indexFile(dir) {
  return path.join(talksDir(dir), 'index.json');
}

function talkFile(dir, id) {
  if (!ID_RE.test(String(id || ''))) throw fail(400, 'Discussion invalide');
  return path.join(talksDir(dir), `${id}.json`);
}

function projectsOf(root, entrepriseId) {
  return listProjects(root, entrepriseId).map((item) => ({ id: item.id, name: item.name }));
}

function readPin(root, entrepriseId) {
  const projects = projectsOf(root, entrepriseId);
  const saved = readJson(contextFile(lobbyDir(root, entrepriseId)), {}).projectId || '';
  return projects.find((item) => item.id === saved) || null;
}

function cardOf(talk) {
  return {
    id: talk.id,
    title: talk.title || 'Chat',
    projectId: talk.projectId || '',
    status: talk.status === 'archived' ? 'archived' : 'open',
    updatedAt: talk.updatedAt
  };
}

const GREETING = 'En quoi puis-je vous aider ?';

function blankTalk(projectId) {
  const now = new Date().toISOString();
  const talk = {
    id: crypto.randomBytes(4).toString('hex'),
    title: projectId ? 'Discussion' : 'Nouvelle discussion',
    projectId: projectId || '',
    status: 'open',
    messages: [],
    updatedAt: now
  };
  if (!projectId) {
    talk.messages.push({ role: 'agent', who: 'assistant', text: GREETING, at: now });
  }
  return talk;
}

function loadIndex(dir) {
  const saved = readJson(indexFile(dir), null);
  if (saved && Array.isArray(saved.conversations)) return saved;
  const legacy = readJson(path.join(talksDir(dir), 'courant.json'), null);
  const pin = readJson(contextFile(dir), {}).projectId || '';
  const conversations = [];
  if (legacy && legacy.id && ID_RE.test(legacy.id)) {
    const talk = {
      id: legacy.id,
      title: legacy.title || 'Chat',
      projectId: legacy.projectId || pin || '',
      messages: Array.isArray(legacy.messages) ? legacy.messages : [],
      updatedAt: legacy.updatedAt || new Date().toISOString()
    };
    writeJson(talkFile(dir, talk.id), talk);
    conversations.push(cardOf(talk));
  }
  const index = { conversations };
  writeJson(indexFile(dir), index);
  return index;
}

function saveTalk(dir, talk) {
  writeJson(talkFile(dir, talk.id), talk);
  const index = loadIndex(dir);
  index.conversations = [cardOf(talk)].concat(index.conversations.filter((item) => item.id !== talk.id));
  writeJson(indexFile(dir), index);
}

function loadTalk(dir, id) {
  const talk = readJson(talkFile(dir, id), null);
  if (!talk) throw fail(404, 'Discussion introuvable');
  talk.messages = Array.isArray(talk.messages) ? talk.messages : [];
  talk.projectId = talk.projectId || '';
  talk.status = talk.status === 'archived' ? 'archived' : 'open';
  return talk;
}

function listed(dir) {
  return loadIndex(dir).conversations;
}

function remove(root, entrepriseId, id) {
  const dir = lobbyDir(root, entrepriseId);
  const talk = loadTalk(dir, id);
  if (talk.projectId) throw fail(400, 'Une discussion de projet s\'archive');
  fs.unlinkSync(talkFile(dir, id));
  const index = loadIndex(dir);
  index.conversations = index.conversations.filter((item) => item.id !== id);
  writeJson(indexFile(dir), index);
  return { conversations: index.conversations };
}

function forgetProject(root, entrepriseId, projectId) {
  const id = String(projectId || '').trim();
  const dir = lobbyDir(root, entrepriseId);
  const index = loadIndex(dir);
  const kept = [];
  index.conversations.forEach((item) => {
    if (item.projectId !== id) {
      kept.push(item);
      return;
    }
    const file = talkFile(dir, item.id);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  });
  index.conversations = kept;
  writeJson(indexFile(dir), index);
  const context = readJson(contextFile(dir), {});
  if (context.projectId === id) writeJson(contextFile(dir), { projectId: '' });
  return { conversations: kept, projects: projectsOf(root, entrepriseId) };
}

function setStatus(root, entrepriseId, id, status) {
  const dir = lobbyDir(root, entrepriseId);
  const talk = loadTalk(dir, id);
  if (!talk.projectId) throw fail(400, 'Une discussion simple se ferme');
  talk.status = status;
  talk.updatedAt = new Date().toISOString();
  saveTalk(dir, talk);
  return { conversation: talk, conversations: listed(dir) };
}

function setPin(root, entrepriseId, projectId) {
  const id = String(projectId || '').trim();
  const projects = projectsOf(root, entrepriseId);
  if (id && !projects.some((item) => item.id === id)) throw fail(404, 'Projet introuvable');
  const dir = lobbyDir(root, entrepriseId);
  writeJson(contextFile(dir), { projectId: id });
  return { project: projects.find((item) => item.id === id) || null, projects };
}

function create(root, entrepriseId, projectId) {
  const id = String(projectId || '').trim();
  const projects = projectsOf(root, entrepriseId);
  if (id && !projects.some((item) => item.id === id)) throw fail(404, 'Projet introuvable');
  const dir = lobbyDir(root, entrepriseId);
  const talk = blankTalk(id);
  saveTalk(dir, talk);
  return { conversation: talk, conversations: loadIndex(dir).conversations, projects };
}

function open(root, entrepriseId, id) {
  const dir = lobbyDir(root, entrepriseId);
  loadIndex(dir);
  return { conversation: loadTalk(dir, id) };
}

function state(root, entrepriseId) {
  const dir = lobbyDir(root, entrepriseId);
  const index = loadIndex(dir);
  const first = index.conversations[0];
  return {
    conversations: index.conversations,
    conversation: first ? loadTalk(dir, first.id) : null,
    project: readPin(root, entrepriseId),
    projects: projectsOf(root, entrepriseId)
  };
}

function ensureTalk(dir) {
  const index = loadIndex(dir);
  if (index.conversations[0]) return loadTalk(dir, index.conversations[0].id);
  const talk = blankTalk('');
  saveTalk(dir, talk);
  return talk;
}

function hooksOf(value) {
  if (typeof value === 'function') return { thinking: value };
  if (value && typeof value === 'object') return value;
  return {};
}

async function post(root, entrepriseId, text, author, conversationId, hooks, turn) {
  const message = String(text || '').trim();
  if (!message) throw fail(400, 'Message vide');
  const dir = lobbyDir(root, entrepriseId);
  const requested = String(conversationId || '').trim();
  const talk = requested ? loadTalk(dir, requested) : ensureTalk(dir);
  if (talk.status === 'archived') throw fail(400, 'Discussion archivée');
  const known = projectsOf(root, entrepriseId);
  const pinned = talk.projectId ? known.find((item) => item.id === talk.projectId) || null : null;
  const notify = hooksOf(hooks);
  const suite = (talk.messages || []).some((item) => item && item.role === 'user');
  const result = typeof turn === 'function'
    ? await turn({ entrepriseId, message, pinned, projects: known, root, suite, onThinking: notify.thinking, onRun: notify.run })
    : await evdakinaTurn.turn({ entrepriseId, message, pinned, suite, onRun: notify.run });
  if (result.exit === 'projet' && result.project && !talk.projectId) {
    talk.projectId = result.project.id;
    writeJson(contextFile(dir), { projectId: result.project.id });
  }
  if (result.workspace && result.workspace.projet && result.project && result.project.id) {
    result.workspace.projet.emplacement = path.join(root, entrepriseId, result.project.id);
    if (result.run) result.run.workspace = result.workspace;
  }
  if (result.workspace) talk.workspace = result.workspace;
  if (result.run) talk.run = result.run;
  if (talk.title === 'Chat' || talk.title === 'Discussion' || talk.title === 'Nouvelle discussion') {
    talk.title = message.slice(0, 48);
  }
  const now = new Date().toISOString();
  const who = author && author.name ? { id: String(author.id || ''), name: author.name } : null;
  const userTurn = { role: 'user', text: message, at: now };
  if (who) userTurn.author = who;
  talk.messages.push(userTurn);
  result.steps.forEach((step) => {
    const agentTurn = {
      role: 'agent',
      who: step.from,
      text: step.text,
      exit: step.exit,
      handoff: step.handoff,
      at: new Date().toISOString()
    };
    if (step.prompt) agentTurn.prompt = step.prompt;
    if (step.response) agentTurn.response = step.response;
    if (step.reasoning) agentTurn.reasoning = step.reasoning;
    if (Array.isArray(step.claims) && step.claims.length) agentTurn.claims = step.claims;
    talk.messages.push(agentTurn);
  });
  talk.updatedAt = new Date().toISOString();
  saveTalk(dir, talk);
  const projects = projectsOf(root, entrepriseId);
  return {
    conversation: talk,
    conversations: loadIndex(dir).conversations,
    exit: result.exit,
    project: result.exit === 'projet' ? result.project : readPin(root, entrepriseId),
    created: result.created,
    projects
  };
}

function setClaim(root, entrepriseId, id, body) {
  const dir = lobbyDir(root, entrepriseId);
  const talk = loadTalk(dir, id);
  const index = Number(body && body.index);
  const turn = talk.messages[index];
  const claim = turn && Array.isArray(turn.claims)
    ? turn.claims.find((item) => item.id === String((body && body.id) || ''))
    : null;
  if (!claim) throw fail(400, 'Affirmation introuvable');
  claim.ok = !body || body.ok !== false;
  claim.note = claim.ok ? '' : String((body && body.note) || '').trim().slice(0, 400);
  talk.updatedAt = new Date().toISOString();
  saveTalk(dir, talk);
  return talk;
}

module.exports = {
  state,
  setPin,
  post,
  create,
  open,
  remove,
  forgetProject,
  setClaim,
  archive: (root, entrepriseId, id) => setStatus(root, entrepriseId, id, 'archived'),
  reopen: (root, entrepriseId, id) => setStatus(root, entrepriseId, id, 'open')
};
