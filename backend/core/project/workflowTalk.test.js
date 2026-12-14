/**
 * Le concepteur répond dans le dialogue et remplace le graphe s'il en renvoie un.
 * Fichier : backend/core/project/workflowTalk.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createGlobal, deleteGlobal, readGlobal } = require('./workSchema');
const { open, post } = require('./workflowTalk');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-talk-'));
const entreprise = 'ent-test';
const made = createGlobal('Dialogue essai');
const id = made.workflow.id;
const MARK = '---GRAPHE---';

function reply(body) {
  return async () => ({
    success: true,
    raw: `Je regarde le graphe.\n${MARK}\n${JSON.stringify(body)}`
  });
}

async function run() {
  const empty = open(root, entreprise, id);
  assert.strictEqual(empty.agent.title, 'Concepteur de workflow');
  assert.deepStrictEqual(empty.messages, []);

  const changed = await post(root, entreprise, id, 'Ajoute le contrat du cahier.', reply({
    reply: 'J\'ajoute le contrat du cahier.',
    steps: [
      { id: 'demande', kind: 'start', title: 'La demande', manner: 'Elle arrive.' },
      {
        id: 'cahier',
        kind: 'handoff',
        title: 'Écrire le cahier',
        from: 'Chef',
        to: 'Rédacteur',
        input: 'la demande',
        output: 'docs/cahier.md',
        manner: 'Il écrit.',
        does: ['Écrit le but'],
        doesNot: ['N\'écrit pas le code']
      }
    ]
  }));
  assert.strictEqual(changed.reply, 'J\'ajoute le contrat du cahier.');
  assert.strictEqual(changed.messages.length, 2);
  const handoff = readGlobal(id).workflow.steps.find((step) => step.id === 'cahier');
  assert.strictEqual(handoff.kind, 'handoff');
  assert.strictEqual(handoff.output, 'docs/cahier.md');
  assert.deepStrictEqual(handoff.does, ['Écrit le but']);

  const kept = await post(root, entreprise, id, 'Laisse le graphe.', reply({
    reply: 'Le graphe tient.'
  }));
  assert.strictEqual(kept.workflow.steps.length, 2);
  assert.strictEqual(open(root, entreprise, id).messages.length, 4);

  await assert.rejects(
    () => post(root, entreprise, id, 'Casse.', reply({ reply: '' })),
    /illisible/
  );
  await assert.rejects(
    () => post(root, entreprise, id, 'Deux départs.', reply({
      reply: 'Je pose deux départs.',
      steps: [
        { kind: 'start', title: 'Un' },
        { kind: 'start', title: 'Deux' }
      ]
    })),
    /départ/
  );
  assert.strictEqual(readGlobal(id).workflow.steps.length, 2);
  await assert.rejects(() => post(root, entreprise, id, '   ', reply({ reply: 'Non.' })), /Demande requise/);

  console.log('workflowTalk.test.js ok');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  try { deleteGlobal(id); } catch (error) { /* déjà retiré */ }
  const file = path.join(__dirname, 'workflows', `${id}.json`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
});
