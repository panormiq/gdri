const assert = require('assert');
const {
  isVizOpPort,
  vizOpPortsOf,
  vizOpWired,
  vizOpTargets,
  vizOpFireTargets,
  itemFromVizOp,
  triggerEventOutput,
  vizEventContractFields,
  stampVizTriggerWithWrite,
  listVizButtons,
  parseVizButtonTarget,
  buttonTriggerTargetOf
} = require('./vizOps');

assert.equal(isVizOpPort('save'), true);
assert.equal(isVizOpPort('main'), false);
assert.deepEqual(vizOpPortsOf({
  brickId: 'visualization',
  config: { visualizationId: 'collection-card' }
}).map((p) => p.id), ['create', 'save', 'delete']);
assert.deepEqual(vizOpPortsOf({
  brickId: 'visualization',
  config: { visualizationId: 'page-layout' }
}), []);
assert.ok(vizOpPortsOf({
  brickId: 'visualization',
  config: { visualizationId: 'collection-form' }
}).some((p) => p.id === 'create'));

const wired = {
  brickId: 'visualization',
  config: { visualizationId: 'collection-items' },
  nextPortIds: { save: ['node-out'], delete: ['node-del'] }
};
assert.deepEqual(vizOpWired(wired), { create: false, save: true, delete: true });
assert.deepEqual(vizOpTargets(wired, 'save'), ['node-out']);
assert.deepEqual(vizOpTargets(wired, 'create'), []);

const bag = itemFromVizOp({ name: 'Alpha', note: 'x' }, '', 'save');
assert.equal(bag.__vizOp, 'save');
assert.equal(bag.item.name, 'Alpha');
assert.equal(bag.values.note, 'x');

const createBag = itemFromVizOp({ name: 'rezqr', id: 'should-ignore' }, '', 'create');
assert.equal(createBag.__vizOp, 'create');
assert.equal(createBag.id, undefined);
assert.equal(createBag.values.name, 'rezqr');

const fired = triggerEventOutput(itemFromVizOp({
  name: 'commercial',
  definition: 'Demande commerciale',
  priority: 'medium',
  mail: 'a@b.c'
}, 'id-1', 'create'), 'create');
assert.equal(fired.__vizOp, 'create');
assert.equal(fired.values.name, 'commercial');
assert.equal(fired.items[0].priority, 'medium');
assert.equal(triggerEventOutput({}, '').type, 'trigger-event');
assert.equal(triggerEventOutput({}, '').items, undefined);

const liste = {
  id: 'node-crud',
  brickId: 'visualization',
  name: 'Liste CRUD',
  slug: 'liste',
  config: { visualizationId: 'collection-card' },
  nextPortIds: { create: ['node-form'] }
};
const form = {
  id: 'node-form',
  brickId: 'visualization',
  name: 'Formulaire créer',
  slug: 'formulaire',
  config: { visualizationId: 'collection-form' }
};
const trig = {
  id: 'node-btn',
  brickId: 'trigger',
  kind: 'trigger',
  name: 'Sauver fiche',
  config: { mode: 'button', buttonTarget: 'node-crud:save' },
  nextIds: ['node-action']
};
const flow = { canvas: { nodes: [liste, form, trig] } };

const buttons = listVizButtons(flow);
assert.ok(buttons.some((b) => b.id === 'node-crud:create' && b.title.indexOf('Créer') >= 0));
assert.ok(buttons.some((b) => b.id === 'node-crud:save'));
assert.ok(buttons.some((b) => b.id === 'node-form:delete'));
assert.deepEqual(parseVizButtonTarget('node-crud:save'), { nodeId: 'node-crud', op: 'save' });
assert.deepEqual(buttonTriggerTargetOf(trig), { nodeId: 'node-crud', op: 'save' });

assert.deepEqual(
  vizOpWired(liste, flow),
  { create: true, save: true, delete: false },
  'Créer lance le port formulaire ; Sauver atteint par le déclencheur bouton'
);
assert.deepEqual(vizOpFireTargets(flow, liste, 'create'), ['node-form']);
assert.deepEqual(vizOpFireTargets(flow, liste, 'save'), []);
assert.deepEqual(vizOpFireTargets(flow, liste, 'save', { itemId: 'row-1' }), ['node-action']);

const createTrig = {
  id: 'node-create',
  brickId: 'trigger',
  kind: 'trigger',
  config: { mode: 'button', buttonTarget: 'node-crud:create' },
  nextIds: ['node-create-action']
};
const createFlow = { canvas: { nodes: [liste, form, createTrig] } };
assert.deepEqual(
  vizOpWired(liste, createFlow),
  { create: true, save: false, delete: false },
  'port Créer = formulaire ; Sauver existant exige le déclencheur Modifier'
);
assert.deepEqual(vizOpFireTargets(createFlow, liste, 'create'), ['node-form']);
assert.deepEqual(
  vizOpFireTargets(createFlow, liste, 'create', { values: { name: 'rezqr' } }),
  ['node-create-action'],
  'formulaire Créer envoie les valeurs dans la chaîne insert'
);
assert.deepEqual(vizOpFireTargets(createFlow, liste, 'save'), ['node-create-action']);
assert.deepEqual(vizOpFireTargets(createFlow, liste, 'save', { itemId: 'row-1' }), []);

const saveTrig = {
  id: 'node-save',
  brickId: 'trigger',
  kind: 'trigger',
  config: { mode: 'button', buttonTarget: 'node-crud:save' },
  nextIds: ['node-save-action']
};
const bothFlow = { canvas: { nodes: [liste, form, createTrig, saveTrig] } };
assert.deepEqual(vizOpFireTargets(bothFlow, liste, 'save'), ['node-create-action']);
assert.deepEqual(vizOpFireTargets(bothFlow, liste, 'save', { itemId: 'row-1' }), ['node-save-action']);

const listeSavePort = {
  ...liste,
  nextPortIds: { create: ['node-form'], save: ['node-save-action'] }
};
const portFlow = { canvas: { nodes: [listeSavePort, form, createTrig, saveTrig] } };
assert.deepEqual(
  vizOpFireTargets(portFlow, listeSavePort, 'save', { values: { name: 'rezqr' } }),
  ['node-create-action'],
  'Sauver sans id ne lance pas le port Modifier'
);
assert.deepEqual(
  vizOpFireTargets(portFlow, listeSavePort, 'create', { values: { name: 'rezqr' } }),
  ['node-create-action']
);
assert.deepEqual(
  vizOpFireTargets(portFlow, listeSavePort, 'save', { itemId: 'row-1' }),
  ['node-save-action']
);

const eventFields = vizEventContractFields('save', [{ key: 'name', label: 'Nom' }, { key: 'id' }]);
assert.ok(eventFields.some((f) => f.key === 'item'));
assert.ok(eventFields.some((f) => f.key === 'values'));
assert.ok(eventFields.some((f) => f.key === 'name'));
assert.equal(eventFields.filter((f) => f.key === 'id').length, 1);
assert.equal(eventFields.find((f) => f.key === '__vizOp').example, 'save');

const stamped = stampVizTriggerWithWrite([
  { stepId: 'btn', output: { type: 'trigger-event', __vizOp: 'delete', id: 'row-1' } },
  {
    stepId: 'out',
    output: {
      type: 'output-result',
      provider: 'collection',
      success: true,
      writeMode: 'delete',
      elementId: 'row-1',
      deleted: true,
      body: 'supprimé'
    }
  }
]);
assert.equal(stamped[0].output.writeMode, 'delete');
assert.equal(stamped[0].output.elementId, 'row-1');
assert.equal(stamped[0].output.deleted, true);
assert.equal(stamped[0].output.body, 'supprimé');

const mixed = stampVizTriggerWithWrite([
  { stepId: 'del-btn', output: { type: 'trigger-event', __vizOp: 'delete', id: 'old' } },
  { stepId: 'create-btn', output: { type: 'trigger-event', __vizOp: 'create' } },
  {
    stepId: 'creer',
    brickId: 'action',
    output: { type: 'data-message', writeMode: 'merge', zones: { name: 'x' } }
  },
  {
    stepId: 'out',
    output: {
      type: 'output-result',
      provider: 'collection',
      success: true,
      writeMode: 'insert',
      elementId: 'new-1',
      values: { name: 'x' }
    }
  }
]);
assert.equal(mixed[0].output.writeMode, undefined);
assert.equal(mixed[1].output.writeMode, 'insert');
assert.equal(mixed[1].output.elementId, 'new-1');
assert.equal(mixed[2].output.writeMode, 'insert');
assert.equal(mixed[2].output.elementId, 'new-1');

const afterDelete = stampVizTriggerWithWrite(mixed.concat([
  { stepId: 'del-btn-2', output: { type: 'trigger-event', __vizOp: 'delete', id: 'new-1' } },
  {
    stepId: 'del-out',
    output: {
      type: 'output-result',
      provider: 'collection',
      success: true,
      writeMode: 'delete',
      elementId: 'new-1',
      deleted: true
    }
  }
]));
assert.equal(afterDelete[2].output.writeMode, 'insert');
assert.equal(afterDelete[4].output.writeMode, 'delete');
assert.equal(afterDelete[4].output.deleted, true);

console.log('vizOps.test.js ok');
