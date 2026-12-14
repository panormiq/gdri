/**
 * node backend/core/project/evaRun.test.js
 */

const assert = require('assert');
const { attach } = require('./evaRun');

const question = attach({ exit: 'chat', project: null, created: false, steps: [] });
assert.strictEqual(question.case, 'chat');
assert.strictEqual(question.workspace.cas, 'chat');
assert.deepStrictEqual(question.workspace.vues, ['chat']);
assert.strictEqual(question.workspace.projet, undefined);
assert.deepStrictEqual(question.run.steps.map((step) => step.id), [
  'message', 'analyse', 'cas', 'parametres'
]);
assert.strictEqual(question.run.steps[1].title, 'Analyse');

const inside = attach(
  { exit: 'chat', project: { id: 'p1', name: 'Tetris' }, created: false, steps: [] },
  { emplacement: 'C:/proj/p1' }
);
assert.strictEqual(inside.workspace.cas, 'projet');
assert.deepStrictEqual(inside.workspace.vues, ['chat', 'projet']);
assert.strictEqual(inside.workspace.projet.nom, 'Tetris');
assert.strictEqual(inside.workspace.projet.rattache, true);
assert.strictEqual(inside.workspace.projet.emplacement, 'C:/proj/p1');

const image = attach({ exit: 'image', project: null, created: false, steps: [] });
assert.strictEqual(image.case, 'chat');
assert.strictEqual(image.workspace.cas, 'chat');
assert.deepStrictEqual(image.workspace.vues, ['chat']);
assert.strictEqual(image.workspace.title, 'chat');
assert.ok(!image.run.steps.some((step) => step.id === 'agent'));

const video = attach({ exit: 'video', project: null, created: false, steps: [] });
assert.strictEqual(video.workspace.cas, 'chat');

const code = attach({ exit: 'code', project: null, created: false, steps: [] });
assert.strictEqual(code.agent, 'Programmeur');
assert.strictEqual(code.workspace.agent, 'Programmeur');
assert.strictEqual(code.workspace.cas, 'chat');

const fresh = attach(
  { exit: 'projet', created: true, project: { id: 'p1', name: 'Tetris' }, steps: [] },
  { workflow: 'Création de programme', emplacement: 'C:/proj/p1' }
);
assert.strictEqual(fresh.workspace.cas, 'projet');
assert.deepStrictEqual(fresh.workspace.vues, ['chat', 'projet']);
assert.strictEqual(fresh.workspace.projet.nom, 'Tetris');
assert.strictEqual(fresh.workspace.projet.type, 'Création de programme');
assert.strictEqual(fresh.workspace.projet.rattache, false);
assert.strictEqual(fresh.workspace.projet.emplacement, 'C:/proj/p1');

const unknown = attach(
  { exit: 'projet', created: true, project: { id: 'p2', name: 'Maison' }, steps: [] },
  { workflow: 'Construction de maison' }
);
assert.strictEqual(unknown.workspace.projet.type, 'Construction de maison');
assert.strictEqual(unknown.workspace.projet.rattache, false);

const kept = attach(
  { exit: 'projet', created: false, project: { id: 'p1', name: 'Tetris' }, steps: [] }
);
assert.strictEqual(kept.workspace.projet.rattache, true);
assert.strictEqual(kept.workspace.projet.type, '');

console.log('evaRun.test.js ok');
