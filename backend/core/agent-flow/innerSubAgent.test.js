const assert = require('assert');
const {
  wrapSelection,
  innerNodesOf,
  innerEntryNodeIds,
  innerExitIds,
  outerIncomingToEnvelope,
  collectChainIds,
  continueInnerChain,
  buildSyntheticSubFlow,
  extractPublishedCanvas,
  proxyTriggerNodes,
  isInnerNode,
  isLocalInsertable
} = require('./innerSubAgent');
const { canvasTriggerNodes, findStartTriggerNodes, normalizeLaunchMode } = require('./triggerMatch');

function node(id, extra) {
  return Object.assign({
    id,
    brickId: 'action',
    kind: 'action',
    name: id,
    x: 100,
    y: 100,
    nextIds: [],
    nextFalseIds: [],
    nextPortIds: {}
  }, extra || {});
}

function trigger(id, extra) {
  return node(id, Object.assign({
    brickId: 'trigger',
    kind: 'trigger',
    config: { mode: 'button' }
  }, extra || {}));
}

let seq = 0;
function createId() {
  seq += 1;
  return 'wrap-' + seq;
}

seq = 0;
const through = [
  node('a', { nextIds: ['b'], x: 0, y: 0 }),
  node('b', { nextIds: ['c'], x: 200, y: 0 }),
  node('c', { nextIds: ['d'], x: 400, y: 0 }),
  node('d', { x: 600, y: 0 })
];
const wrappedThrough = wrapSelection(through, ['b', 'c'], createId, { name: 'Bloc interne' });
assert.equal(wrappedThrough.ok, true);
assert.equal(wrappedThrough.kind, 'through');
assert.equal(wrappedThrough.insertable.name, 'Bloc interne');
assert.equal(wrappedThrough.insertable.config.insertable, true);
assert.equal(wrappedThrough.insertable.config.innerKind, 'through');
assert.equal(through.find((n) => n.id === 'a').nextIds[0], wrappedThrough.insertable.id);
assert.deepEqual(wrappedThrough.insertable.nextIds, ['d']);
assert.equal(through.find((n) => n.id === 'b').innerOf, wrappedThrough.insertable.id);
assert.equal(through.find((n) => n.id === 'c').innerOf, wrappedThrough.insertable.id);
assert.deepEqual(through.find((n) => n.id === 'b').nextIds, ['c']);
assert.deepEqual(through.find((n) => n.id === 'c').nextIds, [wrappedThrough.insertable.id]);
assert.equal(innerNodesOf(wrappedThrough.nodes, wrappedThrough.insertable.id).length, 2);
assert.deepEqual(innerEntryNodeIds(innerNodesOf(wrappedThrough.nodes, wrappedThrough.insertable.id)), ['b']);

seq = 0;
const chain = [
  trigger('t', { nextIds: ['x'], x: 0, y: 0 }),
  node('x', { nextIds: ['y'], x: 0, y: 120 }),
  node('y', { x: 0, y: 240 })
];
assert.deepEqual(collectChainIds(chain, 't'), ['t', 'x', 'y']);
const wrappedChain = wrapSelection(chain, collectChainIds(chain, 't'), createId);
assert.equal(wrappedChain.ok, true);
assert.equal(wrappedChain.kind, 'trigger');
assert.equal(chain.find((n) => n.id === 't').innerOf, wrappedChain.insertable.id);
assert.deepEqual(wrappedChain.insertable.nextIds, []);

seq = 0;
const withIncoming = [
  node('z', { nextIds: ['t2'], x: 0, y: 0 }),
  trigger('t2', { nextIds: ['x2'], x: 0, y: 80 }),
  node('x2', { x: 0, y: 160 })
];
const wrappedIncoming = wrapSelection(withIncoming, ['t2', 'x2'], createId);
assert.equal(wrappedIncoming.ok, true);
assert.deepEqual(withIncoming.find((n) => n.id === 'z').nextIds, []);

const refuseInner = wrapSelection(wrappedThrough.nodes, ['b'], createId);
assert.equal(refuseInner.ok, false);

const refuseEnvelope = wrapSelection(
  [node('z'), wrappedThrough.insertable],
  [wrappedThrough.insertable.id],
  createId
);
assert.equal(refuseEnvelope.ok, false);

const parent = { _id: 'flow-1', entrepriseId: 'ent', name: 'Parent', hooks: [] };
const synthetic = buildSyntheticSubFlow(
  parent,
  wrappedThrough.insertable,
  innerNodesOf(wrappedThrough.nodes, wrappedThrough.insertable.id)
);
assert.equal(synthetic._id, 'flow-1');
assert.equal(synthetic.canvas.nodes.length, 2);
assert.ok(!synthetic.canvas.nodes.some((n) => n.innerOf));
assert.equal(synthetic.canvas.nodes[0].id, 'b');

const extracted = extractPublishedCanvas(wrappedThrough.nodes, wrappedThrough.insertable.id);
assert.equal(extracted.innerIds.length, 2);
assert.ok(!extracted.canvas.nodes.some((n) => n.innerOf));

assert.equal(isLocalInsertable(wrappedThrough.insertable), true);
assert.equal(isLocalInsertable({
  brickId: 'action',
  config: { insertable: true, subFlowId: 'abc' }
}), false);

seq = 0;
const proxyFlow = {
  canvas: {
    nodes: wrappedChain.nodes
  }
};
const triggers = canvasTriggerNodes(proxyFlow);
assert.equal(triggers.length, 1);
assert.equal(triggers[0].id, wrappedChain.insertable.id);
assert.equal(triggers[0].kind, 'trigger');
assert.equal(triggers[0].config.mode, 'button');
assert.ok(!triggers.some((t) => t.id === 't'));

const starts = findStartTriggerNodes(proxyFlow, { triggerMode: 'button' });
assert.equal(starts.length, 1);
assert.equal(starts[0].id, wrappedChain.insertable.id);

const mixed = {
  canvas: {
    nodes: [
      trigger('outer', { nextIds: ['other'] }),
      node('other'),
      wrappedChain.insertable,
      chain.find((n) => n.id === 't'),
      chain.find((n) => n.id === 'x'),
      chain.find((n) => n.id === 'y')
    ]
  }
};
const mixedStarts = findStartTriggerNodes(mixed, { triggerMode: 'button' });
assert.equal(mixedStarts[0].id, 'outer');
assert.ok(canvasTriggerNodes(mixed).some((t) => t.id === wrappedChain.insertable.id));
assert.ok(!canvasTriggerNodes(mixed).some((t) => t.id === 't'));

assert.equal(typeof normalizeLaunchMode === 'function' ? normalizeLaunchMode('subagent') : 'subagent', 'subagent');

const proxies = proxyTriggerNodes(wrappedChain.nodes);
assert.equal(proxies.length, 1);
assert.equal(proxies[0]._insertableId, wrappedChain.insertable.id);

assert.equal(isInnerNode({ innerOf: 'wrap-1' }), true);
assert.equal(isInnerNode({ id: 'a' }), false);

const spatial = [
  node('a', { nextIds: ['b'] }),
  node('b', { nextIds: ['c'], innerOf: 'env' }),
  node('c', { nextIds: ['d'], innerOf: 'env' }),
  node('d'),
  node('env', { config: { insertable: true } })
];
assert.deepEqual(innerExitIds(spatial, 'env'), ['d']);
assert.equal(outerIncomingToEnvelope(spatial, 'env')[0].id, 'a');

const byId = {};
spatial.forEach((n) => { byId[n.id] = n; });
assert.equal(continueInnerChain(byId.b, byId, { a: true }), false);
assert.equal(continueInnerChain(byId.c, byId, { b: true }), true);

console.log('innerSubAgent.test.js ok');
