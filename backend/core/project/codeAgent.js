/**
 * Programmeur : une discussion, des fichiers écrits dans src/ du projet.
 * Fichier : backend/core/project/codeAgent.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MARK, createReasonStream } = require('./codeReason');
const chefAgent = require('./chefAgent');

const ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const EXT = new Set(['.html', '.css', '.js', '.json', '.md']);
const MAX_BYTES = 200000;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function assertId(value, label) {
  if (!ID_RE.test(String(value || ''))) throw fail(400, `${label} invalide`);
}

function projectDir(root, entrepriseId, projectId) {
  assertId(entrepriseId, 'Entreprise');
  assertId(projectId, 'Projet');
  const dir = path.join(root, entrepriseId, projectId);
  if (!fs.existsSync(path.join(dir, 'project.json'))) throw fail(404, 'Projet introuvable');
  return dir;
}

function inside(base, target) {
  const root = path.resolve(base);
  const dest = path.resolve(target);
  const rel = path.relative(root, dest);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function safeFolder(value) {
  const rel = String(value || '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!rel) return '';
  const parts = rel.split('/');
  if (rel.length > 120 || parts.some((part) => !part || part === '.' || part === '..' || !/^[A-Za-z0-9_.-]+$/.test(part))) {
    throw fail(400, 'Dossier refusé');
  }
  return rel;
}

function safeRel(value) {
  const rel = String(value || '').replace(/\\/g, '/').replace(/^\/+/, '');
  if (!rel || rel.split('/').includes('..') || path.posix.isAbsolute(rel)) {
    throw fail(400, 'Chemin refusé');
  }
  if (!EXT.has(path.posix.extname(rel).toLowerCase())) throw fail(400, 'Extension refusée');
  return rel;
}

function srcDir(dir) {
  return path.join(dir, 'src');
}

function talkDir(dir) {
  return path.join(dir, 'conversations');
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function indexFile(dir) {
  return path.join(talkDir(dir), 'index.json');
}

function loadIndex(dir) {
  const index = readJson(indexFile(dir), { conversations: [] });
  index.conversations = Array.isArray(index.conversations) ? index.conversations : [];
  return index;
}

function conversationPath(dir, id) {
  assertId(id, 'Conversation');
  return path.join(talkDir(dir), `${id}.json`);
}

function loadConversation(dir, id) {
  const file = conversationPath(dir, id);
  if (!fs.existsSync(file)) throw fail(404, 'Conversation introuvable');
  return readJson(file, null);
}

function saveConversation(dir, conversation, index) {
  writeJson(conversationPath(dir, conversation.id), conversation);
  const card = {
    id: conversation.id,
    title: conversation.title,
    subject: conversation.subject || '',
    status: conversation.status,
    llmName: conversation.llm && conversation.llm.name ? conversation.llm.name : '',
    updatedAt: conversation.updatedAt
  };
  const found = index.conversations.findIndex((item) => item.id === conversation.id);
  if (found >= 0) index.conversations[found] = card;
  else index.conversations.unshift(card);
  writeJson(indexFile(dir), index);
}

const OPENING_TITLE = 'Définition du projet';

function blankConversation() {
  const now = new Date().toISOString();
  return {
    id: crypto.randomBytes(4).toString('hex'),
    title: 'Nouvelle conversation',
    subject: '',
    status: 'open',
    pendingSplit: null,
    messages: [],
    updatedAt: now
  };
}

function createConversation(root, entrepriseId, projectId, title) {
  const dir = projectDir(root, entrepriseId, projectId);
  const conversation = blankConversation();
  const name = cleanTitle(title || OPENING_TITLE);
  conversation.title = name;
  conversation.subject = name;
  conversation.agent = chefAgent.ID;
  saveConversation(dir, conversation, loadIndex(dir));
  return conversation;
}

function placeInFolder(folder, filePath) {
  const base = safeFolder(folder);
  const rel = safeRel(filePath);
  if (!base || rel === base || rel.startsWith(`${base}/`)) return rel;
  return safeRel(`${base}/${rel}`);
}

function readFolder(dir) {
  const meta = readJson(path.join(dir, 'project.json'), {});
  return safeFolder(meta.folder || '');
}

function applyFiles(dir, files, folder) {
  const base = srcDir(dir);
  const written = [];
  (files || []).forEach((file) => {
    const rel = placeInFolder(folder, file && file.path);
    const content = String(file && file.content != null ? file.content : '');
    if (Buffer.byteLength(content) > MAX_BYTES) throw fail(400, 'Fichier trop grand');
    const dest = path.join(base, ...rel.split('/'));
    if (!inside(base, dest)) throw fail(400, 'Chemin refusé');
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content);
    written.push(rel);
  });
  return written;
}

function parseTurn(raw) {
  const text = String(raw || '').trim();
  const mark = text.indexOf(MARK);
  const source = mark >= 0 ? text.slice(mark + MARK.length) : text;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw fail(502, 'Réponse du programmeur illisible');
  let turn;
  try {
    turn = JSON.parse(source.slice(start, end + 1));
  } catch (error) {
    throw fail(502, 'Réponse du programmeur illisible');
  }
  return {
    reply: String(turn.reply || '').trim() || 'Fait.',
    subject: String(turn.subject || '').trim(),
    newSubject: String(turn.newSubject || '').trim(),
    archive: Boolean(turn.archive),
    next: String(turn.next || '').trim(),
    input: String(turn.input || '').trim(),
    output: String(turn.output || '').trim(),
    files: Array.isArray(turn.files) ? turn.files : []
  };
}

function cleanAuthor(author) {
  const name = String(author && author.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!name) return null;
  return { id: String(author && author.id || '').slice(0, 80), name };
}

function voice(message) {
  if (message.role === 'user') return (message.author && message.author.name) || 'Utilisateur';
  return (message.llm && message.llm.name) || 'Programmeur';
}

function promptFor(conversation, text, files, folder, author) {
  const history = (conversation.messages || []).slice(-12).map((message) => (
    `${voice(message)} : ${message.text}`
  )).join('\n');
  const speaker = (author && author.name) || 'Utilisateur';
  const where = folder ? `src/${folder}` : 'src';
  return [
    `Tu es le programmeur. Tu écris le code dans le dossier ${where} du projet, sur le serveur.`,
    'Une conversation porte un seul sujet. Si le message ouvre un autre sujet, remplis newSubject et laisse files vide.',
    'archive vaut true seulement quand le sujet en cours est terminé.',
    'Écris d\'abord le raisonnement en français, en quelques phrases, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"reply":"","subject":"","newSubject":"","archive":false,"files":[{"path":"index.html","content":""}]}',
    `Les chemins sont relatifs à ${where}. Extensions html, css, js, json, md.`,
    '',
    `Dossier de travail : ${where}`,
    `Sujet en cours : ${conversation.subject || '(aucun)'}`,
    `Fichiers déjà là : ${files.join(', ') || '(aucun)'}`,
    history ? `Fil :\n${history}` : '',
    `${speaker} : ${text}`
  ].filter(Boolean).join('\n');
}

function walk(dir, base, out) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, base, out);
    else if (entry.isFile()) out.push(path.relative(base, abs).split(path.sep).join('/'));
  });
}

function listCodeFolders(root, entrepriseId, projectId) {
  const base = srcDir(projectDir(root, entrepriseId, projectId));
  const folders = [''];
  function walkDirs(dir) {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      if (!entry.isDirectory()) return;
      const abs = path.join(dir, entry.name);
      folders.push(path.relative(base, abs).split(path.sep).join('/'));
      walkDirs(abs);
    });
  }
  walkDirs(base);
  return folders;
}

function folderCard(folder, current) {
  return {
    path: folder,
    name: folder || 'src',
    selected: folder === current
  };
}

function folderState(root, entrepriseId, projectId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const current = readFolder(dir);
  const folders = listCodeFolders(root, entrepriseId, projectId);
  if (current && !folders.includes(current)) folders.push(current);
  const items = folders
    .map((folder) => folderCard(folder, current))
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      return a.name.localeCompare(b.name, 'fr');
    });
  return { current: items.find((item) => item.selected) || items[0], folders: items };
}

function chooseFolder(root, entrepriseId, projectId, folder) {
  const dir = projectDir(root, entrepriseId, projectId);
  const clean = safeFolder(folder);
  const meta = readJson(path.join(dir, 'project.json'), {});
  meta.folder = clean;
  writeJson(path.join(dir, 'project.json'), meta);
  if (clean) fs.mkdirSync(path.join(srcDir(dir), ...clean.split('/')), { recursive: true });
  return folderState(root, entrepriseId, projectId);
}

function filesInFolder(files, folder) {
  if (!folder) return files;
  const prefix = `${folder}/`;
  return files.filter((file) => file.startsWith(prefix)).map((file) => file.slice(prefix.length));
}

function listCodeFiles(root, entrepriseId, projectId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const files = [];
  walk(srcDir(dir), srcDir(dir), files);
  return files.sort();
}

function readCodeFile(root, entrepriseId, projectId, rel) {
  const dir = projectDir(root, entrepriseId, projectId);
  const safe = safeRel(rel);
  const file = path.join(srcDir(dir), ...safe.split('/'));
  if (!inside(srcDir(dir), file) || !fs.existsSync(file)) throw fail(404, 'Fichier introuvable');
  return fs.readFileSync(file, 'utf8');
}

function conversationLlm(conversation) {
  if (!conversation) return null;
  if (conversation.llm && conversation.llm.id) return conversation.llm;
  const turns = conversation.messages || [];
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i].llm && turns[i].llm.id) return turns[i].llm;
  }
  return null;
}

function rememberLlm(conversation, llm) {
  if (!llm || !llm.id) return;
  conversation.llmId = llm.id;
  conversation.llm = {
    id: llm.id,
    name: llm.name || llm.id,
    specialties: Array.isArray(llm.specialties) ? llm.specialties : []
  };
}

function faceName(conversation) {
  return conversation && conversation.agent === chefAgent.ID ? chefAgent.NAME : 'Programmeur';
}

function faceDetail(conversation) {
  return conversation && conversation.agent === chefAgent.ID ? chefAgent.TITLE : 'Agent';
}

function peopleOf(conversation) {
  const name = faceName(conversation);
  const people = [{ name, detail: faceDetail(conversation) }];
  const seen = new Set([name]);
  (conversation.messages || []).forEach((turn) => {
    if (turn.role !== 'user') return;
    const name = String(turn.author && turn.author.name || '').trim();
    if (!name || seen.has(name)) return;
    seen.add(name);
    people.push({ name, detail: 'Humain' });
  });
  return people;
}

function listConversations(root, entrepriseId, projectId) {
  const dir = projectDir(root, entrepriseId, projectId);
  return loadIndex(dir).conversations.map((card) => {
    let conversation = null;
    try {
      conversation = loadConversation(dir, card.id);
    } catch (error) {
      conversation = null;
    }
    const llm = conversation ? conversationLlm(conversation) : null;
    return {
      ...card,
      llmName: card.llmName || (llm && llm.name) || '',
      people: conversation ? peopleOf(conversation) : [{ name: faceName(conversation), detail: 'Agent' }]
    };
  });
}

function setConversationLlm(root, entrepriseId, projectId, conversationId, llm) {
  const dir = projectDir(root, entrepriseId, projectId);
  const conversation = loadConversation(dir, conversationId);
  if (!llm || !llm.id) throw fail(400, 'LLM invalide');
  rememberLlm(conversation, llm);
  conversation.updatedAt = new Date().toISOString();
  saveConversation(dir, conversation, loadIndex(dir));
  return conversation;
}

function readConversation(root, entrepriseId, projectId, conversationId) {
  return loadConversation(projectDir(root, entrepriseId, projectId), conversationId);
}

function touchConversation(dir, conversation, status) {
  if (status) conversation.status = status;
  conversation.updatedAt = new Date().toISOString();
  saveConversation(dir, conversation, loadIndex(dir));
  return conversation;
}

function cleanTitle(title) {
  const name = String(title || '').trim().replace(/\s+/g, ' ');
  if (!name || name.length > 80) throw fail(400, 'Nom refusé');
  return name;
}

function archiveConversation(root, entrepriseId, projectId, conversationId) {
  const dir = projectDir(root, entrepriseId, projectId);
  return touchConversation(dir, loadConversation(dir, conversationId), 'archived');
}

function reopenConversation(root, entrepriseId, projectId, conversationId) {
  const dir = projectDir(root, entrepriseId, projectId);
  return touchConversation(dir, loadConversation(dir, conversationId), 'open');
}

function renameConversation(root, entrepriseId, projectId, conversationId, title) {
  const dir = projectDir(root, entrepriseId, projectId);
  const conversation = loadConversation(dir, conversationId);
  const name = cleanTitle(title);
  conversation.title = name;
  conversation.subject = name;
  conversation.renamed = true;
  return touchConversation(dir, conversation);
}

function deleteConversation(root, entrepriseId, projectId, conversationId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const conversation = loadConversation(dir, conversationId);
  fs.unlinkSync(conversationPath(dir, conversation.id));
  const index = loadIndex(dir);
  index.conversations = index.conversations.filter((item) => item.id !== conversation.id);
  writeJson(indexFile(dir), index);
  return { id: conversation.id };
}

function acceptSplit(root, entrepriseId, projectId, conversationId) {
  const dir = projectDir(root, entrepriseId, projectId);
  const conversation = loadConversation(dir, conversationId);
  const subject = conversation.pendingSplit && conversation.pendingSplit.subject;
  if (!subject) throw fail(400, 'Rien à séparer');
  const next = blankConversation();
  next.title = subject;
  next.subject = subject;
  if (conversation.agent) next.agent = conversation.agent;
  if (conversation.llm) rememberLlm(next, conversation.llm);
  next.messages.push({
    role: 'agent',
    text: `On part sur : ${subject}.`,
    files: [],
    at: next.updatedAt
  });
  conversation.pendingSplit = null;
  conversation.updatedAt = next.updatedAt;
  const index = loadIndex(dir);
  saveConversation(dir, conversation, index);
  saveConversation(dir, next, index);
  return next;
}

async function postMessage(root, entrepriseId, projectId, conversationId, text, generate, llm, onThinking, author, agentOnCreate) {
  const message = String(text || '').trim();
  if (!message) throw fail(400, 'Message vide');
  const dir = projectDir(root, entrepriseId, projectId);
  const index = loadIndex(dir);
  const conversation = conversationId
    ? loadConversation(dir, conversationId)
    : blankConversation();
  if (!conversationId && agentOnCreate) conversation.agent = agentOnCreate;
  const chef = conversation.agent === chefAgent.ID;
  if (conversation.status === 'archived') throw fail(400, 'Conversation archivée');
  if (!conversation.llmId) rememberLlm(conversation, llm);
  const now = new Date().toISOString();
  const who = cleanAuthor(author);
  const userTurn = { role: 'user', text: message, files: [], at: now };
  if (who) userTurn.author = who;
  conversation.messages.push(userTurn);
  const folder = readFolder(dir);
  const scoped = filesInFolder(listCodeFiles(root, entrepriseId, projectId), folder);
  const reason = createReasonStream(onThinking);
  const sentPrompt = chef
    ? chefAgent.promptFor(conversation, message, who)
    : promptFor(conversation, message, scoped, folder, who);
  const result = await generate(sentPrompt, { onChunk: (token) => reason.push(token) });
  if (!result || !result.success) {
    const absent = chef ? 'Chef de projet indisponible' : 'Programmeur indisponible';
    throw fail(502, (result && result.error && result.error.message) || absent);
  }
  const turn = parseTurn(result.raw);
  let written = [];
  if (turn.newSubject && turn.newSubject !== conversation.subject) {
    conversation.pendingSplit = { subject: turn.newSubject };
  } else {
    conversation.pendingSplit = null;
    if (!chef) written = applyFiles(dir, turn.files, folder);
    if (turn.subject) {
      conversation.subject = turn.subject;
      if (!conversation.renamed) conversation.title = turn.subject;
    }
    if (turn.archive) conversation.status = 'archived';
  }
  const reasoning = reason.finish();
  const agentTurn = {
    role: 'agent',
    text: turn.reply,
    files: written,
    prompt: sentPrompt,
    response: String((result && result.raw) || ''),
    at: new Date().toISOString()
  };
  if (turn.next) agentTurn.next = turn.next;
  if (turn.input) agentTurn.input = turn.input;
  if (turn.output) agentTurn.output = turn.output;
  if (reasoning) agentTurn.reasoning = reasoning;
  if (llm && llm.name) {
    agentTurn.llm = {
      id: llm.id,
      name: llm.name,
      specialties: Array.isArray(llm.specialties) ? llm.specialties : []
    };
  }
  conversation.messages.push(agentTurn);
  conversation.updatedAt = new Date().toISOString();
  saveConversation(dir, conversation, index);
  return conversation;
}

module.exports = {
  OPENING_TITLE,
  postMessage,
  createConversation,
  listConversations,
  readConversation,
  conversationLlm,
  setConversationLlm,
  listCodeFiles,
  folderState,
  chooseFolder,
  readCodeFile,
  acceptSplit,
  archiveConversation,
  reopenConversation,
  renameConversation,
  deleteConversation,
  applyFiles,
  parseTurn,
  projectDir,
  srcDir,
  inside
};
