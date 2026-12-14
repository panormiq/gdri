const assert = require('assert');
const { hooksOfFlow, visibleHooks, ensureFlowHooks, normalizeHook, defaultHangSurface } = require('./hookList');

const parent = {
  _id: 'p1',
  name: 'Parent',
  hooks: [{ surface: 'tab', label: 'Onglet parent', kind: 'page', scope: 'editor' }]
};

const child = {
  _id: 'c1',
  name: 'Enfant',
  canvas: {
    nodes: [
      { id: 'z', brickId: 'visualization', name: 'Accroche', config: { surface: 'configuration', label: 'Config enfant' } }
    ]
  }
};

const own = {
  _id: 'a1',
  name: 'Agent',
  app: { hooks: [{ surface: 'modal', label: 'Modal agent' }] }
};

assert.equal(normalizeHook({ surface: 'tab' }).owner, 'self');
assert.equal(hooksOfFlow(own)[0].surface, 'modal');

const derived = hooksOfFlow(child);
assert.ok(derived.some((h) => h.surface === 'configuration'));

const visible = visibleHooks(own, { parent, children: [child] });
assert.ok(visible.some((h) => h.owner === 'self' && h.surface === 'modal'));
assert.ok(visible.some((h) => h.owner === 'parent' && h.surface === 'tab' && h.flowName === 'Parent'));
assert.ok(visible.some((h) => h.owner === 'child' && h.surface === 'configuration' && h.flowId === 'c1'));

const ensured = ensureFlowHooks({ name: 'X', canvas: { nodes: [] } });
assert.ok(Array.isArray(ensured.hooks) && ensured.hooks.length);
assert.deepEqual(ensured.app.hooks, ensured.hooks);

const pageFlow = {
  canvas: {
    nodes: [
      { id: 'p', brickId: 'visualization', name: 'Page', config: { visualizationId: 'page-layout', surface: '' } }
    ]
  }
};
const pageHooks = hooksOfFlow(pageFlow);
assert.ok(pageHooks.some((h) => h.surface === 'data'), 'page-layout crée le hook data');

assert.equal(defaultHangSurface([]), 'app');
assert.equal(defaultHangSurface([{ surface: 'app', scope: 'app' }]), 'app');
assert.equal(defaultHangSurface([{ surface: 'data', scope: 'app' }]), 'data');
assert.equal(defaultHangSurface([
  { surface: 'data', scope: 'app' },
  { surface: 'nav', scope: 'app' }
]), '');

console.log('hookList.test.js ok');
