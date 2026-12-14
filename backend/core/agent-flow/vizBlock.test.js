const assert = require('assert');
const { isLegacyVizConfig, runProjectViz, displayTypeOf } = require('./vizBlock');

assert.equal(isLegacyVizConfig({ visualizationId: 'page-layout' }), true);
assert.equal(isLegacyVizConfig({ visualizationId: '', vizMode: 'projet' }), false);
assert.equal(displayTypeOf({}), 'parametrique');
assert.equal(displayTypeOf({ displayType: 'projet' }), 'projet');
assert.equal(displayTypeOf({ displayType: 'parametrique' }), 'parametrique');
assert.equal(displayTypeOf({ displayType: 'crud' }), 'crud');

const project = runProjectViz({
  vizMode: 'projet',
  displayType: 'chat',
  page: 'travail',
  method: 'ouvrir'
}, {
  message: { text: 'bonjour' }
});
assert.equal(project.vizMode, 'projet');
assert.equal(project.project, 'projet');
assert.equal(project.value.vizMode, 'projet');
assert.ok(project.html.includes('data-project="projet"'));

const named = runProjectViz({ vizMode: 'projet', project: 'Atelier', displayType: 'chat' }, {
  message: { text: 'bonjour' }
});
assert.equal(named.vizMode, 'projet');
assert.equal(named.project, 'projet');
assert.equal(named.displayType, 'chat');
assert.equal(named.label, 'projet');
assert.ok(named.html.includes('data-project="projet"'));
assert.equal(project.displayType, 'chat');
assert.equal(project.chat, 'bonjour');
assert.equal(project.page, 'travail');
assert.equal(project.method, 'ouvrir');
assert.ok(project.html.includes('data-viz-mode="projet"'));
assert.ok(project.html.includes('bonjour'));

const popup = runProjectViz({
  vizMode: 'agent',
  popupTitle: 'Valider',
  popupTemplate: 'Confirmation',
  vars: [{ key: 'note', label: 'Note' }],
  varValues: { note: 'ok' }
}, { message: { text: 'ligne' } });
assert.equal(popup.vizMode, 'agent');
assert.equal(popup.surface, 'modal');
assert.equal(popup.project, 'projet');
assert.ok(popup.html.includes('data-project="projet"'));
assert.equal(popup.label, 'Valider');
assert.ok(popup.html.includes('Confirmation'));
assert.ok(popup.html.includes('ok'));
assert.equal(popup.chat, 'ligne');

const bound = runProjectViz({ vizMode: 'projet', displayType: 'image', chat: 'text' }, {
  previous: { text: 'photo' },
  message: { text: 'autre' }
});
assert.equal(bound.displayType, 'parametrique');
const wired = runProjectViz({ vizMode: 'projet', project: 'projet', displayType: 'parametrique' }, {}, {
  reflexion: 'une app',
  affichage: 'Pas encore développé.'
});
assert.equal(wired.reflexion, 'une app');
assert.equal(wired.affichage, 'Pas encore développé.');
assert.ok(wired.html.includes('data-viz-stream'));
assert.ok(wired.html.includes('data-viz-affichage'));

const opened = runProjectViz({ vizMode: 'projet', project: 'projet', displayType: 'parametrique' }, {}, {
  vue: 'chat',
  affichage: 'Bonjour'
});
assert.equal(opened.vue, 'chat');
assert.equal(opened.displayType, 'chat');
assert.equal(opened.affichageId, '');
assert.ok(opened.html.includes('data-viz-vue="chat"'));

const updated = runProjectViz({ vizMode: 'projet', project: 'projet', displayType: 'projet' }, {}, {
  affichageId: 'aff-12',
  affichage: 'Suite du texte',
  reflexion: 'on précise'
});
assert.equal(updated.affichageId, 'aff-12');
assert.equal(updated.displayType, 'projet');
assert.equal(updated.affichage, 'Suite du texte');
assert.ok(updated.html.includes('data-viz-affichage-id="aff-12"'));
assert.equal(bound.chat, 'photo');

const schema = require('./bricks/visualization/flow-node.json').operations['visualization.run'].configSchema.properties;
assert.deepStrictEqual(schema.project.enum, ['projet']);
assert.deepStrictEqual(schema.displayType.enum, ['parametrique', 'chat', 'projet', 'crud']);
assert.equal(schema.displayType.default, 'parametrique');
assert.equal(schema.displayType.title, 'Vue de l’app');
assert.deepStrictEqual(
  require('./bricks/visualization/flow-node.json').inputContract.fields.map((field) => field.key),
  ['vue', 'affichageId', 'affichage', 'reflexion']
);
assert.equal(require('./vizBlock').projectOf({ project: 'erp' }).id, 'projet');

console.log('vizBlock.test.js ok');
