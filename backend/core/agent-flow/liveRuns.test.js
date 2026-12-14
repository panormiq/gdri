const assert = require('assert');
const liveRuns = require('./liveRuns');

liveRuns.resetForTests();

const run = {
  _id: 'r1',
  flowId: 'f1',
  flowName: 'Agent mail',
  entrepriseId: 'e1',
  triggerMode: 'manual',
  startedAt: new Date('2026-09-09T10:00:00Z')
};

liveRuns.register(run);
assert.equal(liveRuns.list().length, 1);
assert.equal(liveRuns.list({ entrepriseId: 'e1' })[0].flowName, 'Agent mail');
assert.equal(liveRuns.list({ entrepriseId: 'other' }).length, 0);
assert.equal(liveRuns.isFlowLive('f1'), true);
assert.equal(liveRuns.isCancelled('r1'), false);

assert.equal(liveRuns.requestCancel('r1'), true);
assert.equal(liveRuns.isCancelled('r1'), true);
assert.equal(liveRuns.list().length, 0);
assert.equal(liveRuns.list({ includeCancelled: true }).length, 1);
assert.equal(liveRuns.isFlowLive('f1'), true);

liveRuns.bindGenerate('r1', { nodeId: 'node-analyse', name: 'Analyse', sent: 'Lis ce message' }, {});
liveRuns.appendIaStream('r1', 'je compare les cas', 'thinking');
liveRuns.appendIaStream('r1', 'demande', 'text');
const live = liveRuns.iaStreamOf('r1');
assert.equal(live.live, true);
assert.equal(live.name, 'Analyse');
assert.equal(live.sent, 'Lis ce message');
assert.equal(live.thinking, 'je compare les cas');
assert.equal(live.text, 'demande');
assert.equal(liveRuns.list({ includeCancelled: true })[0].ia, undefined);

liveRuns.unregister('r1');
assert.equal(liveRuns.isFlowLive('f1'), false);
assert.equal(liveRuns.iaStreamOf('r1').thinking, 'je compare les cas');
assert.equal(liveRuns.iaStreamOf('r1').live, false);
assert.equal(liveRuns.list({ includeCancelled: true }).length, 0);
assert.equal(liveRuns.requestCancel('missing'), false);

liveRuns.resetForTests();
console.log('liveRuns.test.js ok');
