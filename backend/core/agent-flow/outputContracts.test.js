const assert = require('assert');
const {
  loadOutputContracts,
  normalizeProvider,
  listOutputFunctions,
  getOutputFunction,
  inferOutputFunctionId,
  fieldsForOutputFunction,
  applyOutputFunction,
  outputFunctionsFromMaps,
  attachOutputFunctions,
  resolveOutputFunctionId,
  applyResolvedOutputFunction
} = require('./outputContracts');

const catalog = loadOutputContracts();
assert.ok(catalog.providers);
Object.keys(catalog.providers).forEach((id) => {
  const fns = listOutputFunctions(id);
  assert.ok(fns.length >= 1, `${id} a au moins une fonction`);
  fns.forEach((fn) => {
    assert.ok(fn.id, `${id}: fonction sans id`);
    assert.ok(fn.label, `${fn.id}: label vide`);
  });
});

assert.equal(normalizeProvider('webhook'), 'http');
assert.equal(normalizeProvider('flux'), 'flow');
assert.equal(normalizeProvider('self'), 'parametre');
assert.equal(listOutputFunctions('webhook').length, listOutputFunctions('http').length);

assert.equal(inferOutputFunctionId('mail', {}), 'mail.send');
assert.equal(inferOutputFunctionId('collection', { writeMode: 'insert' }), 'collection.insert');
assert.equal(inferOutputFunctionId('collection', { writeMode: 'delete' }), 'collection.delete');
assert.equal(inferOutputFunctionId('collection', { writeMode: 'remove' }), 'collection.delete');
assert.equal(inferOutputFunctionId('facebook', { action: 'publish' }), 'facebook.publish');
assert.equal(inferOutputFunctionId('facebook', {}), 'facebook.reply');

const del = getOutputFunction('collection', 'collection.delete');
assert.deepEqual(
  fieldsForOutputFunction(del, { modelFields: [{ key: 'name', label: 'Nom' }] }).map((f) => f.key),
  ['matchField', 'matchValue']
);
const ins = getOutputFunction('collection', 'collection.insert');
assert.deepEqual(
  fieldsForOutputFunction(ins, { modelFields: [{ key: 'name', label: 'Nom', required: true }] }).map((f) => f.key),
  ['name']
);
const upd = getOutputFunction('collection', 'collection.update');
assert.deepEqual(
  fieldsForOutputFunction(upd, { modelFields: [{ key: 'name', label: 'Nom' }] }).map((f) => f.key),
  ['name', 'matchField', 'matchValue']
);

const send = getOutputFunction('mail', 'mail.send');
assert.ok(fieldsForOutputFunction(send).some((f) => f.key === 'to' && f.required));

const applied = applyOutputFunction({ provider: 'collection' }, del);
assert.equal(applied.writeMode, 'delete');
assert.equal(applied.functionId, 'collection.delete');

const maps = outputFunctionsFromMaps({
  outputMaps: {
    out1: { functionId: 'collection.insert' },
    out2: { values: {} }
  }
});
assert.deepEqual(maps, { out1: 'collection.insert' });

const stamped = attachOutputFunctions({ type: 'compose-result' }, {
  outputMaps: { 'node-out': { functionId: 'mail.send' } }
});
assert.equal(stamped.__outputFunction, 'mail.send');
assert.equal(stamped.__outputFunctions['node-out'], 'mail.send');

const fromCtx = resolveOutputFunctionId({
  provider: 'collection',
  config: { writeMode: 'insert' },
  outputId: 'node-out',
  context: { previous: { __outputFunctions: { 'node-out': 'collection.delete' } } }
});
assert.equal(fromCtx, 'collection.delete');

const fromNs = resolveOutputFunctionId({
  provider: 'collection',
  config: { writeMode: 'delete' },
  outputId: 'node-out',
  context: {
    previous: {
      __nsOrder: ['creer'],
      __ns: {
        creer: { __outputFunctions: { 'node-out': 'collection.insert' } }
      }
    }
  }
});
assert.equal(fromNs, 'collection.insert');

const fromIncoming = resolveOutputFunctionId({
  provider: 'collection',
  config: { writeMode: 'insert' },
  incomingFunctionIds: ['collection.update']
});
assert.equal(fromIncoming, 'collection.update');

const resolved = applyResolvedOutputFunction(
  { provider: 'facebook', action: 'reply' },
  { previous: { __outputFunction: 'facebook.publish' } },
  { provider: 'facebook', outputId: 'fb' }
);
assert.equal(resolved.action, 'publish');
assert.equal(resolved.functionId, 'facebook.publish');

console.log('outputContracts.test.js ok');
