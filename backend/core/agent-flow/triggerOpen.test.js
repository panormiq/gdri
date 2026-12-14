const assert = require('assert');
const {
  isOpenMode,
  normalizeOpenScope,
  triggerMatchesOpen,
  openScopeOf,
  openTargetOf
} = require('./triggerOpen');
const { triggerModeOf, findStartTriggerNodes, normalizeLaunchMode } = require('./triggerMatch');

assert.equal(isOpenMode('open'), true);
assert.equal(isOpenMode('load'), true);
assert.equal(isOpenMode('button'), false);
assert.equal(normalizeOpenScope('zone'), 'hook');
assert.equal(normalizeOpenScope(''), 'app');
assert.equal(openScopeOf({ openScope: 'page' }), 'page');
assert.equal(openTargetOf({ openTarget: 'data' }), 'data');

const appTrig = { id: 't-app', brickId: 'trigger', config: { mode: 'open', openScope: 'app' } };
const pageTrig = { id: 't-page', brickId: 'trigger', config: { mode: 'open', openScope: 'page', openTarget: 'accueil' } };
const hookTrig = { id: 't-hook', brickId: 'trigger', config: { mode: 'open', openScope: 'hook', openTarget: 'data' } };
const anyPage = { id: 't-any-page', brickId: 'trigger', config: { mode: 'open', openScope: 'page' } };
const button = { id: 't-btn', brickId: 'trigger', config: { mode: 'button' } };

assert.equal(triggerMatchesOpen(appTrig, { openScope: 'app' }), true);
assert.equal(triggerMatchesOpen(appTrig, { openScope: 'page' }), false);
assert.equal(triggerMatchesOpen(pageTrig, { openScope: 'page', openTarget: 'accueil' }), true);
assert.equal(triggerMatchesOpen(pageTrig, { openScope: 'page', openTarget: 'autre' }), false);
assert.equal(triggerMatchesOpen(anyPage, { openScope: 'page', openTarget: 'accueil' }), true);
assert.equal(triggerMatchesOpen(hookTrig, { openScope: 'hook', openTarget: 'data' }), true);
assert.equal(triggerMatchesOpen(button, { openScope: 'app' }), false);

assert.equal(triggerModeOf(appTrig), 'open');
assert.equal(normalizeLaunchMode('open'), 'open');
assert.equal(normalizeLaunchMode('load'), 'open');

const flow = {
  canvas: { nodes: [button, appTrig, pageTrig, hookTrig] }
};
const appHits = findStartTriggerNodes(flow, { triggerMode: 'open', openScope: 'app' });
assert.equal(appHits.length, 1);
assert.equal(appHits[0].id, 't-app');

const pageHits = findStartTriggerNodes(flow, { triggerMode: 'open', openScope: 'page', openTarget: 'accueil' });
assert.equal(pageHits.length, 1);
assert.equal(pageHits[0].id, 't-page');

const hookHits = findStartTriggerNodes(flow, { triggerMode: 'open', openScope: 'hook', hook: 'data' });
assert.equal(hookHits.length, 1);
assert.equal(hookHits[0].id, 't-hook');

const play = findStartTriggerNodes(flow, { triggerMode: 'button' });
assert.equal(play[0].id, 't-btn');

const vizBound = {
  id: 't-viz',
  brickId: 'trigger',
  config: { mode: 'button', buttonTarget: 'node-crud:save' }
};
const boundOnly = { canvas: { nodes: [vizBound, appTrig] } };
assert.equal(findStartTriggerNodes(boundOnly, { triggerMode: 'button' }).length, 0);
const mixed = { canvas: { nodes: [vizBound, button] } };
assert.equal(findStartTriggerNodes(mixed, { triggerMode: 'button' })[0].id, 't-btn');

const onlyOpen = { canvas: { nodes: [appTrig] } };
assert.equal(findStartTriggerNodes(onlyOpen, { triggerMode: 'button' }).length, 0);
assert.equal(findStartTriggerNodes(onlyOpen, { triggerMode: 'open', openScope: 'app' })[0].id, 't-app');

console.log('triggerOpen.test.js ok');
