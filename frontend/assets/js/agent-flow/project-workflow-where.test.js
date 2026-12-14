/**
 * node frontend/assets/js/agent-flow/project-workflow-where.test.js
 */

const assert = require('assert');
const where = require('./project-workflow-where.js');

const bricks = [{
  id: 'action',
  name: 'Action',
  kind: 'action',
  canvas: { iconEmoji: '⚙' }
}];
const items = where.itemsOf({
  blocks: [{ id: 'bloc-1', brickId: 'action', title: 'Préparer', x: 40, y: 80 }],
  steps: [{ id: 'demande', title: 'La demande' }]
}, bricks);
assert.strictEqual(items[0].emoji, '⚙');
assert.strictEqual(items[0].title, 'Préparer');

const run = where.marked(
  [0, 1, 2].map((n) => ({ id: 'b-' + n })),
  { id: 'b-1', status: 'running' }
);
assert.strictEqual(run[0].mark, 'completed');
assert.strictEqual(run[1].mark, 'running');
assert.strictEqual(run[2].mark, '');

const html = where.html(
  { blocks: [{ id: 'bloc-1', brickId: 'action', title: 'Préparer', x: 40, y: 80 }] },
  { id: 'bloc-1', status: 'running' },
  '/projet?vue=workflow',
  bricks
);
assert.ok(html.includes('agent-run-status is-running'));
assert.ok(html.includes('agent-busy-spin'));
assert.ok(html.includes('Run… 0/1'));
assert.ok(html.includes('class="agent-node kind-action is-run-running"'));
assert.ok(html.includes('agent-node-run-badge'));
assert.ok(html.includes('en cours'));
assert.ok(html.includes('agent-canvas'));
assert.ok(html.includes('⚙'));

console.log('project-workflow-where.test.js ok');
