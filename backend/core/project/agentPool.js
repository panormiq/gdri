/**
 * Pool d'agents préprogrammés. Le classement est le dossier.
 * Un projet affine une copie dans agents/, à côté de A0.
 * Fichier : backend/core/project/agentPool.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'agents');

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
      return;
    }
    if (!entry.name.endsWith('.json')) return;
    const card = JSON.parse(fs.readFileSync(full, 'utf8'));
    const folder = path.relative(ROOT, path.dirname(full)).split(path.sep).join('/');
    out.push({ ...card, folder });
  });
}

function list() {
  const out = [];
  walk(ROOT, out);
  return out
    .sort((a, b) => (a.order || 0) - (b.order || 0) || a.title.localeCompare(b.title, 'fr'))
    .map((card) => {
      const next = { ...card };
      delete next.order;
      return next;
    });
}

function find(id, title) {
  const wantedTitle = norm(title || id);
  const wantedId = String(id || '');
  return list().find((agent) => (
    agent.id === wantedId
    || norm(agent.title) === wantedTitle
    || norm(agent.id) === wantedTitle
  )) || null;
}

module.exports = { ROOT, list, find };
