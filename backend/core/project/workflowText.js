/**
 * Workflow en texte. Le markdown et le schéma sont la même chose.
 * Une étape est un champ. {etape id} ouvre un sous-workflow.
 * Fichier : backend/core/project/workflowText.js
 */

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'text-workflows');
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEADS = {
  etapes: 'etapes',
  étapes: 'etapes',
  entree: 'entree',
  entrée: 'entree',
  sortie: 'sortie',
  condition: 'condition',
  ou: 'ou',
  où: 'ou'
};
const ORDER = [
  ['etapes', 'Étapes'],
  ['entree', 'Entrée'],
  ['sortie', 'Sortie'],
  ['condition', 'Condition'],
  ['ou', 'Où']
];

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normHead(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function emptyDoc(title) {
  return {
    title: String(title || '').trim(),
    steps: [],
    entree: [],
    sortie: [],
    condition: [],
    ou: []
  };
}

function parseStep(line) {
  const text = String(line || '').trim();
  if (!text) return null;
  const match = text.match(/^(.*?)\s*:\s*\{etape\s+([a-z0-9-]+)\}\s*$/i);
  if (match) {
    const label = match[1].trim();
    const ref = match[2].toLowerCase();
    if (!label || !ID_RE.test(ref)) return null;
    return { label, ref };
  }
  return { label: text, ref: '' };
}

function parse(markdown) {
  const doc = emptyDoc('');
  let section = '';
  String(markdown || '').replace(/\r\n/g, '\n').split('\n').forEach((line) => {
    const heading = line.match(/^#\s+(.+)$/);
    if (heading && !line.startsWith('##')) {
      if (!doc.title) doc.title = heading[1].trim();
      section = '';
      return;
    }
    const part = line.match(/^##\s+(.+)$/);
    if (part) {
      section = HEADS[normHead(part[1])] || '';
      return;
    }
    if (!section || !line.trim()) return;
    if (section === 'etapes') {
      const step = parseStep(line);
      if (step) doc.steps.push(step);
      return;
    }
    doc[section].push(line.trim());
  });
  return doc;
}

function print(doc) {
  const src = doc && typeof doc === 'object' ? doc : emptyDoc('');
  const lines = [`# ${String(src.title || '').trim() || 'Workflow'}`, ''];
  ORDER.forEach(([key, title]) => {
    const rows = key === 'etapes'
      ? (src.steps || []).map((step) => (
        step.ref ? `${step.label} : {etape ${step.ref}}` : step.label
      )).filter(Boolean)
      : (src[key] || []).map((line) => String(line || '').trim()).filter(Boolean);
    if (!rows.length) return;
    lines.push(`## ${title}`);
    rows.forEach((row) => lines.push(row));
    lines.push('');
  });
  return `${lines.join('\n').trim()}\n`;
}

function fileOf(id) {
  const name = String(id || '');
  if (!ID_RE.test(name)) return '';
  return path.join(DIR, `${name}.md`);
}

function list() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.slice(0, -3))
    .filter((id) => ID_RE.test(id))
    .sort()
    .map((id) => {
      const doc = parse(fs.readFileSync(path.join(DIR, `${id}.md`), 'utf8'));
      return { id, title: doc.title || id };
    });
}

function read(id) {
  const file = fileOf(id);
  if (!file || !fs.existsSync(file)) throw fail(404, 'Workflow texte introuvable');
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return { id, text, doc: parse(text) };
}

function save(id, body) {
  const file = fileOf(id);
  if (!file) throw fail(400, 'Workflow texte invalide');
  const doc = body && body.doc ? body.doc : parse(body && body.text);
  if (!doc.title) throw fail(400, 'Titre requis');
  const text = print(doc);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file, text);
  return { id, text, doc: parse(text) };
}

function slug(title) {
  const base = normHead(title).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return base || 'etape';
}

function create(title) {
  const name = String(title || '').trim();
  if (!name || name.length > 80) throw fail(400, 'Nom requis');
  const taken = new Set(list().map((item) => item.id));
  let id = slug(name);
  let n = 2;
  while (taken.has(id)) {
    id = `${slug(name).slice(0, 36)}-${n}`;
    n += 1;
  }
  return save(id, { doc: emptyDoc(name) });
}

module.exports = {
  parse,
  print,
  list,
  read,
  save,
  create
};
