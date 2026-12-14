/**
 * Le schéma site web du chef se lit depuis le modèle, puis depuis le projet.
 * Fichier : backend/core/project/workSchema.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject } = require('./projectStore');
const {
  read,
  save,
  readGlobal,
  saveGlobal,
  listGlobal,
  createGlobal,
  deleteGlobal,
  draftGlobal,
  addStep,
  removeStep,
  addNeed,
  removeNeed
} = require('./workSchema');
const { applyWorkflow, board } = require('./specAgent');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-work-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Atelier');
const modelFile = path.join(__dirname, 'workflows', 'site-web.json');
const modelText = fs.readFileSync(modelFile, 'utf8');

const first = read(root, entreprise, project.id);
assert.strictEqual(first.source, 'modele');
assert.strictEqual(first.workflow.agent, 'chef-de-projet');
assert.deepStrictEqual(first.workflow.steps.map((step) => step.id), ['demande', 'ouvrir', 'retour', 'porte']);
const gate = first.workflow.steps.find((step) => step.id === 'porte');
assert.strictEqual(gate.needs.length, 2);

const saved = save(root, entreprise, project.id, {
  steps: [
    { id: 'ouvrir', title: 'Confier le cahier', manner: 'Le chef nomme le but.', does: ['Écrit le but'], doesNot: ['Ne choisit pas la techno'] },
    { id: 'porte', needs: [{ id: 'commande', label: 'Ordre de travail', value: 'le fichier à déposer' }] },
    { id: 'inconnu', title: 'Hors schéma' }
  ]
});
assert.strictEqual(saved.source, 'projet');
assert.strictEqual(saved.workflow.steps.find((step) => step.id === 'ouvrir').title, 'Confier le cahier');
assert.strictEqual(saved.workflow.steps.find((step) => step.id === 'porte').needs[1].label, 'Ordre de travail');
assert.strictEqual(saved.workflow.steps.find((step) => step.id === 'demande').title, 'La demande');
assert.strictEqual(saved.workflow.steps.some((step) => step.id === 'inconnu'), false);

const withBlocks = save(root, entreprise, project.id, {
  steps: saved.workflow.steps,
  blocks: [
    { id: 'bloc-1', brickId: 'action', x: 40, y: 80, title: 'Préparer' },
    { id: 'mauvais id', brickId: 'action', x: 10, y: 10 },
    { id: 'bloc-2', brickId: 'hors-famille!', x: 10, y: 10 }
  ]
});
assert.strictEqual(withBlocks.workflow.blocks.length, 1);
assert.strictEqual(withBlocks.workflow.blocks[0].title, 'Préparer');
assert.strictEqual(withBlocks.workflow.blocks[0].brickId, 'action');
const kept = save(root, entreprise, project.id, { steps: withBlocks.workflow.steps });
assert.strictEqual(kept.workflow.blocks[0].id, 'bloc-1');
const linked = save(root, entreprise, project.id, {
  steps: kept.workflow.steps,
  blocks: [
    { id: 'bloc-1', brickId: 'condition', x: 20, y: 30, nextIds: ['bloc-2'], nextFalseIds: ['bloc-1', 'absent'] },
    { id: 'bloc-2', brickId: 'action', x: 240, y: 30, nextIds: ['bloc-2'] }
  ]
});
assert.deepStrictEqual(linked.workflow.blocks[0].nextIds, ['bloc-2']);
assert.strictEqual(linked.workflow.blocks[0].nextFalseIds, undefined);
assert.strictEqual(linked.workflow.blocks[1].nextIds, undefined);

const again = read(root, entreprise, project.id);
assert.strictEqual(again.source, 'projet');
assert.strictEqual(again.workflow.steps.find((step) => step.id === 'ouvrir').manner, 'Le chef nomme le but.');
assert.strictEqual(fs.readFileSync(modelFile, 'utf8'), modelText);

try {
  const global = readGlobal('site-web');
  assert.strictEqual(global.source, 'global');
  assert.strictEqual(global.workflow.steps[0].id, 'demande');
  const edited = saveGlobal('site-web', {
    steps: [{ id: 'demande', title: 'Demande globale' }]
  });
  assert.strictEqual(edited.workflow.steps[0].title, 'Demande globale');
  assert.strictEqual(readGlobal('site-web').workflow.steps[0].title, 'Demande globale');
  assert.throws(() => readGlobal('creation-image'), (error) => error.status === 404);
const assistant = readGlobal('assistant');
assert.strictEqual(assistant.workflow.title, 'Evdakina');
assert.deepStrictEqual(assistant.workflow.steps.map((step) => step.id), ['message', 'tri', 'programme', 'retour']);
assert.strictEqual(assistant.workflow.steps[1].accept, 'Programme');
assert.strictEqual(assistant.workflow.steps[1].reject, 'Chat');
} finally {
  fs.writeFileSync(modelFile, modelText);
}
assert.strictEqual(fs.readFileSync(modelFile, 'utf8'), modelText);

const poolBefore = fs.readFileSync(path.join(__dirname, 'agents', 'pilotage', 'redacteur-cahier.json'), 'utf8');
const applied = applyWorkflow(root, entreprise, project.id, saved.workflow);
assert.deepStrictEqual(applied.specs.map((item) => item.id), ['chef-de-projet', 'redacteur-cahier', 'architecte']);
const after = board(root, entreprise, project.id);
const cahier = after.agents.find((agent) => agent.id === 'redacteur-cahier');
assert.strictEqual(cahier.origin, 'projet');
assert.strictEqual(cahier.input, 'la demande');
assert.strictEqual(cahier.output, 'docs/cahier.md');
assert.ok(cahier.does.includes('Le chef nomme le but.'));
assert.ok(cahier.does.includes('Écrit le but'));
assert.ok(cahier.doesNot.includes('Ne choisit pas la techno'));
const architecte = after.agents.find((agent) => agent.id === 'architecte');
assert.ok(architecte.input.includes('le fichier à déposer'));
assert.strictEqual(architecte.output, 'architecture/architecture.md');
assert.strictEqual(fs.readFileSync(path.join(__dirname, 'agents', 'pilotage', 'redacteur-cahier.json'), 'utf8'), poolBefore);

const hiddenFile = path.join(__dirname, 'workflows', 'hidden.json');
const hiddenBefore = fs.existsSync(hiddenFile) ? fs.readFileSync(hiddenFile, 'utf8') : null;
let createdId = '';
try {
  const listed = listGlobal();
  assert.ok(listed.some((item) => item.id === 'assistant' && item.title === 'Evdakina' && item.status === 'actif' && item.locked));
  assert.ok(listed.some((item) => item.id === 'creation-image' && item.status === 'todo' && !item.locked));
  assert.throws(() => deleteGlobal('site-web'), (error) => error.status === 400);
  const made = createGlobal('Essai contrat');
  createdId = made.workflow.id;
  assert.strictEqual(made.workflow.steps[0].kind, 'start');
  const added = addStep(createdId, 'handoff');
  const savedContract = saveGlobal(createdId, {
    steps: [{
      id: added.stepId,
      title: 'Passer le cahier',
      from: 'Chef',
      to: 'Rédacteur',
      input: 'la demande',
      output: 'docs/cahier.md',
      does: ['Écrit le but'],
      doesNot: ['N\'écrit pas le code']
    }]
  });
  const handoff = savedContract.workflow.steps.find((step) => step.id === added.stepId);
  assert.strictEqual(handoff.kind, 'handoff');
  assert.deepStrictEqual(handoff.does, ['Écrit le but']);
  assert.deepStrictEqual(handoff.doesNot, ['N\'écrit pas le code']);
  const withList = saveGlobal(createdId, {
    steps: [{
      id: added.stepId,
      input: 'le message\nla liste des projets {objet collection.liste_projet}'
    }]
  });
  const cas = withList.workflow.steps.find((step) => step.id === added.stepId);
  assert.strictEqual(cas.input, 'le message\nla liste des projets {objet collection.liste_projet}');
  const gate = addStep(createdId, 'gate');
  const withNeed = addNeed(createdId, gate.stepId);
  assert.strictEqual(withNeed.workflow.steps.find((step) => step.id === gate.stepId).needs.length, 2);
  const droppedNeed = removeNeed(createdId, gate.stepId, 'entree-2');
  assert.strictEqual(droppedNeed.workflow.steps.find((step) => step.id === gate.stepId).needs.length, 1);
  const dropped = removeStep(createdId, added.stepId);
  assert.strictEqual(dropped.workflow.steps.some((step) => step.id === added.stepId), false);
  assert.throws(() => removeStep(createdId, 'demande'), (error) => error.status === 400);
  deleteGlobal(createdId);
  createdId = '';
  const drafted = draftGlobal('creation-image');
  assert.strictEqual(drafted.workflow.title, 'Création d\'image');
  assert.strictEqual(drafted.workflow.steps[0].kind, 'start');
  deleteGlobal('creation-image');
  assert.strictEqual(listGlobal().some((item) => item.id === 'creation-image'), false);
} finally {
  if (createdId) {
    const file = path.join(__dirname, 'workflows', `${createdId}.json`);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  const imageFile = path.join(__dirname, 'workflows', 'creation-image.json');
  if (fs.existsSync(imageFile)) fs.unlinkSync(imageFile);
  if (hiddenBefore == null) {
    if (fs.existsSync(hiddenFile)) fs.unlinkSync(hiddenFile);
  } else {
    fs.writeFileSync(hiddenFile, hiddenBefore);
  }
}

console.log('workSchema.test.js ok');
