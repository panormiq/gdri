/**
 * Le rédacteur de spec met à jour une fiche. Il ne crée pas un agent inconnu.
 * Fichier : backend/core/project/specAgent.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject } = require('./projectStore');
const { list } = require('./agentPool');
const { board, revise } = require('./specAgent');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-spec-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Atelier');
const catalog = fs.readFileSync(path.join(__dirname, 'agents.json'), 'utf8');

const poolFile = fs.readFileSync(path.join(__dirname, 'agents', 'architecture', 'architecte.json'), 'utf8');
const first = board(root, entreprise, project.id);
assert.strictEqual(first.agents.length, list().length);
assert.strictEqual(first.agents.find((agent) => agent.id === 'chef-de-projet').origin, 'pool');
assert.strictEqual(first.agents.find((agent) => agent.id === 'architecte').origin, 'pool');
assert.strictEqual(first.agents.find((agent) => agent.id === 'designer').folder, 'front/ux');
assert.deepStrictEqual(first.flow.map((step) => step.id), [
  'redacteur-cahier',
  'architecte',
  'designer',
  'css',
  'codeur-frontend',
  'modelisateur-de-donnees',
  'codeur-backend',
  'integrateur',
  'securite',
  'mise-en-ligne',
  'mainteneur',
  'programmeur',
  'relecteur',
  'testeur',
  'concepteur-workflow',
  'redacteur-bloc',
  'bibliothecaire'
]);

const dir = path.join(root, entreprise, project.id, 'agents');

async function spoken() {
  const updated = await revise(root, entreprise, project.id, {
    id: 'architecte',
    text: 'La sortie nomme aussi les pages.'
  }, async () => ({
    success: true,
    raw: `Je précise la sortie.\n---SPEC---\n${JSON.stringify({
      title: 'Autre titre',
      role: 'Pose les pages et les routes.',
      does: ['Nomme les pages'],
      doesNot: ['N\'écrit pas le code'],
      input: 'docs/cahier.md',
      output: 'architecture/architecture.md'
    })}`
  }));
  assert.strictEqual(updated.reply, 'Spec mise à jour : Architecte.');
  assert.strictEqual(updated.agent.title, 'Architecte');
  assert.strictEqual(updated.agent.role, 'Pose les pages et les routes.');
  const card = JSON.parse(fs.readFileSync(path.join(dir, 'architecte.json'), 'utf8'));
  assert.strictEqual(card.title, 'Architecte');
  assert.ok(fs.readFileSync(path.join(dir, 'architecte.md'), 'utf8').includes('Nomme les pages'));

  const overlay = await revise(root, entreprise, project.id, {
    id: 'codeur-frontend',
    text: 'Écris son contrat.'
  }, async () => ({
    success: true,
    raw: `Contrat posé.\n---SPEC---\n${JSON.stringify({
      role: 'Écrit les fonctions visibles.',
      does: ['Écrit le JavaScript des pages'],
      doesNot: ['N\'écrit pas l\'API'],
      input: 'A0/architecture/architecture.md',
      output: 'src/app.js'
    })}`
  }));
  assert.strictEqual(overlay.agent.origin, 'projet');
  assert.strictEqual(overlay.agent.folder, 'front/js');
  assert.strictEqual(overlay.agent.input, 'A0/architecture/architecture.md');
  assert.ok(fs.existsSync(path.join(dir, 'codeur-frontend.json')));
  assert.strictEqual(fs.readFileSync(path.join(__dirname, 'agents.json'), 'utf8'), catalog);
  assert.strictEqual(fs.readFileSync(path.join(__dirname, 'agents', 'architecture', 'architecte.json'), 'utf8'), poolFile);
  assert.strictEqual(fs.existsSync(path.join(root, entreprise, project.id, 'A0', 'equipe')), false);
  assert.ok(overlay.flow.some((step) => step.id === 'codeur-frontend'));

  let called = false;
  await assert.rejects(
    () => revise(root, entreprise, project.id, { id: 'fantome', text: 'Crée-le.' }, async () => {
      called = true;
      return { success: false };
    }),
    /Agent inconnu/
  );
  assert.strictEqual(called, false);
  assert.strictEqual(fs.existsSync(path.join(dir, 'fantome.json')), false);

  await assert.rejects(
    () => revise(root, entreprise, project.id, { id: 'architecte', text: '   ' }, async () => ({ success: false })),
    /Demande requise/
  );

  await assert.rejects(
    () => revise(root, entreprise, project.id, { id: 'architecte', text: 'Change le rôle.' }, async () => ({
      success: true,
      raw: 'pas de json'
    })),
    /illisible/
  );

  console.log('specAgent.test.js ok');
}

spoken().catch((error) => {
  console.error(error);
  process.exit(1);
});
