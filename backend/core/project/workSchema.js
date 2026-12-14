/**
 * Schéma de travail du chef. Un type de projet, une démarche.
 * Le modèle est site-web. Le projet peut en modifier les textes.
 * Fichier : backend/core/project/workSchema.js
 */

const fs = require('fs');
const path = require('path');
const { readProject } = require('./projectStore');
const { WORKFLOW_TYPES } = require('./workflowTypes');

const MODEL_DIR = path.join(__dirname, 'workflows');
const MODEL_FILE = path.join(MODEL_DIR, 'site-web.json');
const HIDDEN_FILE = path.join(MODEL_DIR, 'hidden.json');
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TEXT = {
  title: 80,
  manner: 2000,
  from: 80,
  to: 80,
  input: 2000,
  output: 160,
  accept: 40,
  reject: 40,
  label: 80,
  value: 160
};

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function modelFile(id) {
  const name = String(id || 'site-web');
  if (!/^[a-z0-9-]+$/.test(name)) return '';
  return path.join(MODEL_DIR, `${name}.json`);
}

function model(id) {
  const file = modelFile(id || 'site-web');
  if (!file || !fs.existsSync(file)) throw fail(404, 'Ce workflow n\'est pas encore écrit');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function clip(value, max, fallback) {
  const text = String(value == null ? '' : value).trim().slice(0, max);
  return text || fallback;
}

function clipLines(value, fallback) {
  const source = value == null ? (fallback || []) : value;
  const list = Array.isArray(source) ? source : String(source).split('\n');
  return list.map((item) => String(item || '').trim().slice(0, 200)).filter(Boolean).slice(0, 8);
}

function readHidden() {
  if (!fs.existsSync(HIDDEN_FILE)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(HIDDEN_FILE, 'utf8'));
    return Array.isArray(data) ? data.filter((id) => ID_RE.test(id)) : [];
  } catch (error) {
    return [];
  }
}

function writeHidden(ids) {
  const clean = [...new Set(ids.filter((id) => ID_RE.test(id)))];
  if (!clean.length) {
    if (fs.existsSync(HIDDEN_FILE)) fs.unlinkSync(HIDDEN_FILE);
    return;
  }
  fs.writeFileSync(HIDDEN_FILE, `${JSON.stringify(clean, null, 2)}\n`);
}

function fileIds() {
  return fs.readdirSync(MODEL_DIR)
    .filter((name) => name.endsWith('.json') && name !== 'hidden.json')
    .map((name) => name.slice(0, -5))
    .filter((id) => ID_RE.test(id));
}

function locked(id) {
  if (id === 'site-web') return true;
  return WORKFLOW_TYPES.some((type) => type.id === id && type.entry);
}

function projectFile(root, entrepriseId, projectId) {
  readProject(root, entrepriseId, projectId);
  return path.join(root, entrepriseId, projectId, 'workflows', 'site-web.json');
}

function shape(base, body) {
  const incoming = new Map((body && Array.isArray(body.steps) ? body.steps : []).map((step) => [step && step.id, step]));
  const steps = base.steps.map((step) => {
    const edit = incoming.get(step.id) || {};
    const next = {
      id: step.id,
      kind: step.kind,
      title: clip(edit.title, TEXT.title, step.title),
      manner: clip(edit.manner, TEXT.manner, step.manner)
    };
    ['from', 'to', 'input', 'output', 'accept', 'reject'].forEach((key) => {
      if (step[key] == null) return;
      next[key] = clip(edit[key], TEXT[key], step[key]);
    });
    const does = clipLines(edit.does, step.does);
    const doesNot = clipLines(edit.doesNot, step.doesNot);
    if (does.length) next.does = does;
    if (doesNot.length) next.doesNot = doesNot;
    if (Array.isArray(step.needs)) {
      const edits = Array.isArray(edit.needs) ? edit.needs : [];
      next.needs = step.needs.map((need) => {
        const found = edits.find((item) => item && item.id === need.id) || {};
        return {
          id: need.id,
          label: clip(found.label, TEXT.label, need.label),
          value: clip(found.value, TEXT.value, need.value)
        };
      });
    }
    return next;
  });
  const shaped = {
    id: base.id,
    title: base.title,
    agent: base.agent,
    parameter: base.parameter,
    steps
  };
  const blocks = body && Array.isArray(body.blocks) ? clipBlocks(body.blocks) : clipBlocks(base.blocks);
  if (blocks.length) shaped.blocks = blocks;
  return shaped;
}

function clipBlocks(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const blocks = [];
  list.forEach((block) => {
    if (!block || blocks.length >= 60) return;
    const id = String(block.id || '').trim().slice(0, 40);
    const brickId = String(block.brickId || '').trim().slice(0, 40);
    if (!ID_RE.test(id) || !ID_RE.test(brickId) || seen.has(id)) return;
    seen.add(id);
    const item = {
      id,
      brickId,
      x: place(block.x, 80),
      y: place(block.y, 80)
    };
    const title = clip(block.title, TEXT.title, '');
    if (title) item.title = title;
    blocks.push(item);
  });
  const known = new Set(blocks.map((item) => item.id));
  const raw = new Map();
  list.forEach((block) => {
    if (block && block.id) raw.set(String(block.id).trim(), block);
  });
  blocks.forEach((item) => {
    const source = raw.get(item.id) || {};
    const nextIds = linkIds(source.nextIds, item.id, known);
    const nextFalseIds = item.brickId === 'condition'
      ? linkIds(source.nextFalseIds, item.id, known)
      : [];
    if (nextIds.length) item.nextIds = nextIds;
    if (nextFalseIds.length) item.nextFalseIds = nextFalseIds;
  });
  return blocks;
}

function linkIds(value, selfId, known) {
  const list = Array.isArray(value) ? value : [];
  const ids = [];
  list.forEach((raw) => {
    const id = String(raw || '').trim().slice(0, 40);
    if (!ID_RE.test(id) || id === selfId || !known.has(id) || ids.includes(id) || ids.length >= 8) return;
    ids.push(id);
  });
  return ids;
}

function place(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(4000, Math.round(number)));
}

function normalize(body) {
  return shape(model(), body);
}

function read(root, entrepriseId, projectId) {
  const file = projectFile(root, entrepriseId, projectId);
  if (!fs.existsSync(file)) return { workflow: model(), source: 'modele' };
  try {
    return { workflow: normalize(JSON.parse(fs.readFileSync(file, 'utf8'))), source: 'projet' };
  } catch (error) {
    throw fail(500, 'Schéma illisible');
  }
}

function save(root, entrepriseId, projectId, body) {
  const incoming = body || {};
  const file = projectFile(root, entrepriseId, projectId);
  let previous = {};
  if (fs.existsSync(file)) {
    try {
      previous = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (error) {
      previous = {};
    }
  }
  const workflow = shape(model(), Object.assign({}, incoming, {
    blocks: Array.isArray(incoming.blocks) ? incoming.blocks : previous.blocks
  }));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(workflow, null, 2)}\n`);
  return { workflow, source: 'projet' };
}

function readGlobal(id) {
  return { workflow: model(id), source: 'global' };
}

function saveGlobal(id, body) {
  const file = modelFile(id);
  const workflow = shape(model(id), body);
  fs.writeFileSync(file, `${JSON.stringify(workflow, null, 2)}\n`);
  return { workflow, source: 'global' };
}

function listGlobal() {
  const hidden = new Set(readHidden());
  const files = new Set(fileIds());
  const listed = [];
  const seen = new Set();
  WORKFLOW_TYPES.forEach((type) => {
    if (hidden.has(type.id)) return;
    seen.add(type.id);
    listed.push({
      id: type.id,
      title: type.title,
      status: files.has(type.id) ? 'actif' : 'todo',
      locked: locked(type.id)
    });
  });
  files.forEach((id) => {
    if (seen.has(id)) return;
    let title = id;
    try {
      title = JSON.parse(fs.readFileSync(modelFile(id), 'utf8')).title || id;
    } catch (error) {
      title = id;
    }
    listed.push({ id, title, status: 'actif', locked: false });
  });
  return listed;
}

function slugId(title) {
  const base = String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'workflow';
}

function freshId(title) {
  const base = slugId(title);
  const taken = new Set([...fileIds(), ...listGlobal().map((item) => item.id)]);
  if (!taken.has(base)) return base;
  let n = 2;
  let id = `${base.slice(0, 36)}-${n}`;
  while (taken.has(id) || !ID_RE.test(id)) {
    n += 1;
    id = `${base.slice(0, 36)}-${n}`;
  }
  return id;
}

function blank(id, title) {
  return {
    id,
    title,
    agent: 'chef-de-projet',
    parameter: 'type',
    steps: [{
      id: 'demande',
      kind: 'start',
      title: 'La demande',
      manner: 'Elle arrive au chef. Il ouvre le travail.'
    }]
  };
}

function createGlobal(title) {
  const name = String(title || '').trim();
  if (!name || name.length > 80) throw fail(400, 'Nom requis');
  const id = freshId(name);
  writeHidden(readHidden().filter((item) => item !== id));
  const workflow = blank(id, name.slice(0, TEXT.title));
  fs.writeFileSync(modelFile(id), `${JSON.stringify(workflow, null, 2)}\n`);
  return { workflow, source: 'global' };
}

function deleteGlobal(id) {
  const file = modelFile(id);
  if (!file) throw fail(400, 'Workflow invalide');
  if (locked(id)) throw fail(400, 'Ce workflow reste en place');
  const exists = fs.existsSync(file);
  const known = WORKFLOW_TYPES.some((type) => type.id === id);
  if (!exists && !known) throw fail(404, 'Workflow introuvable');
  if (exists) fs.unlinkSync(file);
  if (known) {
    const hidden = readHidden();
    if (!hidden.includes(id)) writeHidden(hidden.concat(id));
  }
  return { id };
}

function draftGlobal(id) {
  const file = modelFile(id);
  if (!file) throw fail(400, 'Workflow invalide');
  if (fs.existsSync(file)) return readGlobal(id);
  const known = WORKFLOW_TYPES.find((type) => type.id === id);
  if (!known) throw fail(404, 'Workflow introuvable');
  writeHidden(readHidden().filter((item) => item !== id));
  const workflow = blank(id, known.title);
  fs.writeFileSync(file, `${JSON.stringify(workflow, null, 2)}\n`);
  return { workflow, source: 'global' };
}

function nextStepId(steps, kind) {
  const ids = new Set(steps.map((step) => step.id));
  let n = steps.length + 1;
  let id = `${kind}-${n}`;
  while (ids.has(id)) {
    n += 1;
    id = `${kind}-${n}`;
  }
  return id;
}

function blankStep(kind, steps) {
  const id = nextStepId(steps, kind);
  if (kind === 'choice') {
    return {
      id, kind, title: 'Décision', from: '', to: '', input: '', output: '',
      accept: 'Accepter', reject: 'Renvoyer', manner: ''
    };
  }
  if (kind === 'gate') {
    return {
      id, kind, title: 'Porte', to: '', output: '', manner: '',
      needs: [{ id: 'entree-1', label: 'Entrée', value: '' }]
    };
  }
  return { id, kind: 'handoff', title: 'Contrat', from: '', to: '', input: '', output: '', manner: '' };
}

function addStep(id, kind) {
  const source = model(id);
  const name = kind === 'choice' || kind === 'gate' ? kind : 'handoff';
  const step = blankStep(name, source.steps || []);
  source.steps = (source.steps || []).concat(step);
  fs.writeFileSync(modelFile(id), `${JSON.stringify(source, null, 2)}\n`);
  return { workflow: shape(source, { steps: source.steps }), source: 'global', stepId: step.id };
}

function removeStep(id, stepId) {
  const source = model(id);
  const step = (source.steps || []).find((item) => item.id === stepId);
  if (!step) throw fail(404, 'Étape introuvable');
  if (step.kind === 'start') throw fail(400, 'Le départ reste');
  source.steps = source.steps.filter((item) => item.id !== stepId);
  fs.writeFileSync(modelFile(id), `${JSON.stringify(source, null, 2)}\n`);
  return { workflow: shape(source, { steps: source.steps }), source: 'global' };
}

function addNeed(id, stepId) {
  const source = model(id);
  const step = (source.steps || []).find((item) => item.id === stepId);
  if (!step || step.kind !== 'gate') throw fail(400, 'Porte introuvable');
  step.needs = Array.isArray(step.needs) ? step.needs : [];
  if (step.needs.length >= 6) throw fail(400, 'Six entrées au plus');
  const ids = new Set(step.needs.map((need) => need.id));
  let n = step.needs.length + 1;
  let needId = `entree-${n}`;
  while (ids.has(needId)) {
    n += 1;
    needId = `entree-${n}`;
  }
  step.needs.push({ id: needId, label: 'Entrée', value: '' });
  fs.writeFileSync(modelFile(id), `${JSON.stringify(source, null, 2)}\n`);
  return { workflow: shape(source, { steps: source.steps }), source: 'global' };
}

function cleanStep(raw, index, used) {
  if (!raw || typeof raw !== 'object') throw fail(400, 'Étape invalide');
  const kind = raw.kind === 'start' || raw.kind === 'handoff' || raw.kind === 'choice' || raw.kind === 'gate'
    ? raw.kind
    : '';
  if (!kind) throw fail(400, 'Étape invalide');
  let id = String(raw.id || '').trim();
  if (!ID_RE.test(id) || used.has(id)) {
    id = kind === 'start' ? 'demande' : `${kind}-${index + 1}`;
    let n = index + 2;
    while (used.has(id)) {
      id = `${kind}-${n}`;
      n += 1;
    }
  }
  if (!ID_RE.test(id)) throw fail(400, 'Étape invalide');
  used.add(id);
  const step = {
    id,
    kind,
    title: clip(raw.title, TEXT.title, kind === 'start' ? 'La demande' : 'Étape'),
    manner: clip(raw.manner, TEXT.manner, '')
  };
  if (kind === 'handoff' || kind === 'choice') {
    step.from = clip(raw.from, TEXT.from, '');
    step.to = clip(raw.to, TEXT.to, '');
    step.input = clip(raw.input, TEXT.input, '');
    step.output = clip(raw.output, TEXT.output, '');
  }
  if (kind === 'choice') {
    step.accept = clip(raw.accept, TEXT.accept, 'Accepter');
    step.reject = clip(raw.reject, TEXT.reject, 'Renvoyer');
  }
  if (kind === 'gate') {
    step.to = clip(raw.to, TEXT.to, '');
    step.output = clip(raw.output, TEXT.output, '');
    const incoming = Array.isArray(raw.needs) && raw.needs.length ? raw.needs.slice(0, 6) : [{ label: 'Entrée', value: '' }];
    const seen = new Set();
    step.needs = incoming.map((need, n) => {
      let needId = String(need && need.id || '').trim();
      if (!ID_RE.test(needId) || seen.has(needId)) needId = `entree-${n + 1}`;
      if (seen.has(needId)) throw fail(400, 'Étape invalide');
      seen.add(needId);
      return {
        id: needId,
        label: clip(need && need.label, TEXT.label, 'Entrée'),
        value: clip(need && need.value, TEXT.value, '')
      };
    });
  }
  if (kind !== 'start') {
    const does = clipLines(raw.does, []);
    const doesNot = clipLines(raw.doesNot, []);
    if (does.length) step.does = does;
    if (doesNot.length) step.doesNot = doesNot;
  }
  return step;
}

function replaceSteps(id, steps) {
  const source = model(id);
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > 12) throw fail(400, 'Graphe invalide');
  const used = new Set();
  const clean = steps.map((step, index) => cleanStep(step, index, used));
  const starts = clean.filter((step) => step.kind === 'start');
  if (starts.length !== 1) throw fail(400, 'Le graphe garde un départ');
  const startAt = clean.findIndex((step) => step.kind === 'start');
  if (startAt > 0) clean.unshift(clean.splice(startAt, 1)[0]);
  source.steps = clean;
  fs.writeFileSync(modelFile(id), `${JSON.stringify(source, null, 2)}\n`);
  return { workflow: shape(source, { steps: clean }), source: 'global' };
}

function removeNeed(id, stepId, needId) {
  const source = model(id);
  const step = (source.steps || []).find((item) => item.id === stepId);
  if (!step || !Array.isArray(step.needs)) throw fail(404, 'Entrée introuvable');
  if (step.needs.length < 2) throw fail(400, 'Une porte garde une entrée');
  if (!step.needs.some((need) => need.id === needId)) throw fail(404, 'Entrée introuvable');
  step.needs = step.needs.filter((need) => need.id !== needId);
  fs.writeFileSync(modelFile(id), `${JSON.stringify(source, null, 2)}\n`);
  return { workflow: shape(source, { steps: source.steps }), source: 'global' };
}

module.exports = {
  read,
  save,
  normalize,
  readGlobal,
  saveGlobal,
  listGlobal,
  createGlobal,
  deleteGlobal,
  draftGlobal,
  addStep,
  removeStep,
  addNeed,
  removeNeed,
  replaceSteps
};
