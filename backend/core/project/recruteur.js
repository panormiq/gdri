/**
 * Le recruteur dépose une fiche pour un agent absent du pool.
 * La fiche reste dans agents/ du projet. Le pool n'est pas modifié.
 * Fichier : backend/core/project/recruteur.js
 */

const fs = require('fs');
const path = require('path');
const { readProject } = require('./projectStore');
const { list, find } = require('./agentPool');
const MAX_LINES = 8;
const MARK = '---FICHE---';

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function agentId(title) {
  const id = norm(title).replace(/ /g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw fail(400, 'Titre invalide');
  return id;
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

function poolHit(id, title) {
  return find(id, title);
}

function cardOf(id, title, role, does, doesNot, input, output) {
  return { id, title, role, does, doesNot, input, output };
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

function readCard(dir, id) {
  const file = path.join(dir, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function recruit(root, entrepriseId, projectId, request) {
  const body = request && typeof request === 'object' ? request : {};
  const title = oneLine(body.title, 'Titre', 80);
  const id = agentId(title);
  const known = poolHit(id, title);
  if (known) return { created: false, reason: 'déjà au pool', agent: known };

  const dir = projectAgentsDir(root, entrepriseId, projectId);
  const existing = readCard(dir, id);
  if (existing) return { created: false, reason: 'fiche déjà là', agent: existing };

  const card = cardOf(
    id,
    title,
    oneLine(body.role, 'Rôle', 240),
    linesOf(body.does, 'Fait'),
    linesOf(body.doesNot, 'Ne fait pas'),
    oneLine(body.input, 'Entrée', 160),
    oneLine(body.output, 'Sortie', 160)
  );
  card.folder = 'ajoute';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${id}.json`), `${JSON.stringify(card, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, `${id}.md`), markdownOf(card));
  return { created: true, reason: 'fiche déposée', agent: card };
}

function asksDevTeam(text) {
  const key = norm(text);
  const dev = /devel+op+|informat|logiciel/.test(key);
  const all = /tous les agents|toute l equipe|equipe complete|equipe de developpement|agents necessaires/.test(key);
  return dev && all;
}

function recruitTeam() {
  return list().map((agent) => ({ created: false, reason: 'déjà au pool', agent }));
}

function promptFor(text) {
  const names = list().map((agent) => agent.title).join(', ');
  return [
    'Tu es le recruteur. Le chef nomme un agent qui manque.',
    'Tu proposes la première fiche. Tu ne réécris pas une spec déjà écrite : c\'est le rédacteur de spec.',
    'Tu n\'écris pas le travail de l\'agent.',
    'Écris d\'abord deux phrases en français, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"title":"","role":"","does":[""],"doesNot":[""],"input":"","output":""}',
    `Déjà dans le pool : ${names}.`,
    '',
    `Chef : ${text}`
  ].join('\n');
}

function parseCard(raw) {
  const text = String(raw || '').trim();
  const mark = text.indexOf(MARK);
  const source = mark >= 0 ? text.slice(mark + MARK.length) : text;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw fail(502, 'Réponse du recruteur illisible');
  try {
    return JSON.parse(source.slice(start, end + 1));
  } catch (error) {
    throw fail(502, 'Réponse du recruteur illisible');
  }
}

function replyFor(result) {
  const title = result.agent.title;
  if (result.created) return `Fiche déposée : ${title}.`;
  if (result.reason === 'déjà au pool') return `${title} est déjà dans le pool.`;
  return `${title} a déjà une fiche. Le rédacteur de spec la met à jour.`;
}

async function answer(root, entrepriseId, projectId, text, generate) {
  const message = String(text || '').trim();
  if (!message) throw fail(400, 'Message vide');
  if (asksDevTeam(message)) {
    readProject(root, entrepriseId, projectId);
    return {
      reply: 'L\'équipe de développement est dans le pool.',
      created: false,
      reason: 'déjà au pool',
      agents: list()
    };
  }
  const result = await generate(promptFor(message));
  if (!result || !result.success) {
    throw fail(502, (result && result.error && result.error.message) || 'Recruteur indisponible');
  }
  const deposited = recruit(root, entrepriseId, projectId, parseCard(result.raw));
  return { reply: replyFor(deposited), ...deposited };
}

module.exports = { recruit, recruitTeam, asksDevTeam, answer };
