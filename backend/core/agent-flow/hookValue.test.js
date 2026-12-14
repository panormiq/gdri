const assert = require('assert');
const { hookAgentTemplate } = require('./flowTemplates');
const {
  hookValueMap,
  findVizEntry,
  applyHookValueOverrides,
  readHookValuePath,
  hookPathForViz,
  prepareSubAgentFlow,
  blockParamsOf
} = require('./hookValue');
const { splitPathSegments, normalizeNsPath, readFromNamespaces } = require('./nodeNamespace');

assert.deepEqual(
  splitPathSegments('hook."Choix du hook d\'exécution".value'),
  ['hook', 'Choix du hook d\'exécution', 'value']
);
assert.deepEqual(splitPathSegments('hook.choix_hook.value.liste_hooks.provider'), [
  'hook', 'choix_hook', 'value', 'liste_hooks', 'provider'
]);
assert.equal(
  normalizeNsPath('hook."Choix du hook d\'exécution".value'),
  'hook."Choix du hook d\'exécution".value'
);

const flow = hookAgentTemplate('ent-1');
const map = hookValueMap(flow);
assert.ok(map.choix_hook, 'choix_hook doit exister');
assert.ok(map.hook, 'visualisation apply hook doit exister');
assert.ok(map.choix_hook.value.liste_hooks, 'liste_hooks dans .value de choix_hook');
assert.equal(map.choix_hook.value.liste_hooks.presetId, 'hook');
assert.ok(map.hook.value.flux_parent, 'flux_parent dans .value de hook');
assert.equal(map.hook.value.flux_parent.importName, 'parent');

const byName = findVizEntry(map, 'Choix du hook d’exécution')
  || findVizEntry(map, 'Choix du hook d\'exécution');
assert.ok(byName, 'retrouver la viz par son nom');
assert.equal(byName.slug, 'choix_hook');

const seeded = { hook: map, __ns: { hook: map }, __nsOrder: ['hook'] };
assert.equal(
  readHookValuePath(seeded, 'hook.choix_hook.value.liste_hooks.presetId'),
  'hook'
);
assert.equal(
  readHookValuePath(seeded, 'hook."Choix du hook d\'exécution".value.liste_hooks.provider'),
  'json'
);
assert.ok(readHookValuePath(seeded, 'hook.choix_hook.value').liste_hooks);

const viaNs = readFromNamespaces(seeded, 'hook."Choix du hook d\'exécution".value.liste_hooks.presetId');
assert.equal(viaNs, 'hook');

const clone = JSON.parse(JSON.stringify(flow));
applyHookValueOverrides(clone, {
  choix_hook: {
    value: {
      liste_hooks: { provider: 'csv', modelName: 'Hooks custom' }
    }
  }
});
const after = hookValueMap(clone);
assert.equal(after.choix_hook.value.liste_hooks.provider, 'csv');
assert.equal(after.choix_hook.value.liste_hooks.modelName, 'Hooks custom');

const prepared = prepareSubAgentFlow(flow, {
  hook: { flux_parent: { importName: 'child' } }
});
assert.equal(hookValueMap(prepared).hook.value.flux_parent.importName, 'child');
assert.equal(hookValueMap(flow).hook.value.flux_parent.importName, 'parent', 'l’original ne doit pas bouger');

const composeNode = {
  brickId: 'action',
  slug: 'champs',
  config: {
    variables: [{ key: 'to', label: 'Destinataire', type: 'text' }],
    values: { to: 'a@b.c' }
  }
};
assert.equal(blockParamsOf(composeNode).to, 'a@b.c');

const vizCheck = {
  brickId: 'visualization',
  slug: 'choix',
  config: { surface: 'config', vizWidget: 'checkbox', chosenValues: ['a', 'b'] }
};
assert.equal(blockParamsOf(vizCheck).vizWidget, 'checkbox');
assert.deepEqual(blockParamsOf(vizCheck).chosenValues, ['a', 'b']);

const vizFields = {
  brickId: 'visualization',
  slug: 'form',
  config: { surface: 'panel', values: { actif: true, mode: 'tab' } }
};
assert.equal(blockParamsOf(vizFields).actif, true);
assert.equal(blockParamsOf(vizFields).mode, 'tab');

const path = hookPathForViz({ name: 'Choix du hook d\'exécution', slug: 'choix_hook' });
assert.equal(path, 'hook."Choix du hook d\'exécution".value');

console.log('hookValue.test.js ok');
