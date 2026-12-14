/**
 * Le lobby lit le cas dans le résultat du flux, pas dans une liste du code.
 * La bulle vient d'une visualisation. Le texte d'analyse ne s'affiche pas seul.
 * node backend/core/project/evdakinaTurn.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { resultOf } = require('./evdakinaTurn');
const { post } = require('./lobbyChat');

const flow = {
  _id: 'flow-eva',
  canvas: {
    nodes: [
      { id: 'node-schemas', slug: 'schemas', name: 'Schémas' },
      { id: 'node-analyse', slug: 'analyse', name: 'Analyse' },
      { id: 'node-cas', slug: 'cas', name: 'Cas' },
      { id: 'node-parametres', slug: 'parametres', name: 'Paramètres' }
    ]
  }
};

function runWith(answer, rows) {
  return {
    _id: 'run-eva',
    steps: [
      { stepId: 'node-schemas', output: { items: rows } },
      { stepId: 'node-analyse', output: { response: answer, prompt: 'Lis {{#schemas}}' } },
      { stepId: 'node-cas', output: {} },
      { stepId: 'node-parametres', output: { response: 'vues' } }
    ]
  };
}

const rows = [
  { nom: 'chat', vues: 'chat' },
  { nom: 'projet', vues: 'chat, projet' },
  { nom: 'image', vues: 'chat, image' }
];

const projet = resultOf(flow, runWith('projet\nraison: une app', rows), { id: 'p1', name: 'Tetris' });
assert.strictEqual(projet.exit, 'projet');
assert.deepStrictEqual(projet.workspace.vues, ['chat', 'projet']);
assert.strictEqual(projet.workspace.projet.nom, 'Tetris');
assert.strictEqual(projet.workspace.projet.rattache, true);
assert.strictEqual(projet.created, false);
assert.deepStrictEqual(projet.steps, []);
assert.strictEqual(projet.run.steps[1].title, 'Analyse');
assert.strictEqual(projet.run.flowId, 'flow-eva');
assert.strictEqual(projet.run.runId, 'run-eva');
assert.ok(projet.run.steps[0].response.some((line) => line.includes('nom: chat')));
assert.ok(projet.run.steps[0].response.some((line) => line.includes('vues: chat, projet')));
assert.ok(projet.run.steps[1].flux.some((line) => line.includes('Lis {{#schemas}}')));
assert.ok(projet.run.steps[1].response.some((line) => line.includes('projet')));

const image = resultOf(flow, runWith('image\nraison: un dessin', rows), null);
assert.strictEqual(image.exit, 'image');
assert.deepStrictEqual(image.workspace.vues, ['chat', 'image']);
assert.strictEqual(image.project, null);
assert.deepStrictEqual(image.steps, []);

const withView = {
  _id: 'flow-eva',
  canvas: {
    nodes: flow.canvas.nodes.concat([
      { id: 'node-vue', slug: 'vue', name: 'Vue', brickId: 'visualization' }
    ])
  }
};
const shown = resultOf(withView, {
  _id: 'run-vue',
  steps: runWith('chat\nraison: une question', rows).steps.concat([
    { stepId: 'node-vue', output: { type: 'visualization', html: '<p>Bonjour</p>' } }
  ])
}, null);
assert.strictEqual(shown.steps.length, 1);
assert.strictEqual(shown.steps[0].from, 'Vue');
assert.strictEqual(shown.steps[0].text, 'Bonjour');
assert.ok(!shown.steps[0].text.includes('raison'));

const chrome = resultOf(withView, {
  _id: 'run-chrome',
  steps: runWith('{"affichage":"Bonjour"}', rows).steps.concat([
    {
      stepId: 'node-vue',
      output: {
        type: 'visualization',
        affichage: 'Bonjour',
        html: '<article><p>projet</p><p>projet</p><p>test test</p><div>Bonjour</div></article>'
      }
    }
  ])
}, null);
assert.strictEqual(chrome.steps[0].text, 'Bonjour');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-eva-turn-'));
async function stored() {
  const saved = await post(root, 'ent-test', 'Bonjour', { name: 'Toi' }, '', null, async () => image);
  assert.strictEqual(saved.exit, 'image');
  const eva = saved.conversation.messages.find((item) => item.role === 'agent' && item.who !== 'assistant');
  assert.strictEqual(eva, undefined);
  assert.deepStrictEqual(saved.conversation.workspace.vues, ['chat', 'image']);
  assert.strictEqual(saved.conversation.run.steps[0].title, 'Schémas');
}

stored().then(() => {
  console.log('evdakinaTurn.test.js ok');
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
