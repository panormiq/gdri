/**
 * node frontend/assets/js/agent-flow/eva-run.test.js
 */

const assert = require('assert');
const { html, src } = require('./eva-run.js');

const editor = 'http://localhost/gdri/frontend/pages/entity-agent-editor.php?space=user';
const address = src(editor, { run: { flowId: 'flow-eva', runId: 'run-eva' } });
assert.ok(address.includes('flowId=flow-eva'));
assert.ok(address.includes('runId=run-eva'));
assert.ok(address.includes('embed=1'));
assert.ok(address.includes('pane=canvas'));

const known = src(editor, { run: { steps: [] } }, 'flow-eva');
assert.ok(known.includes('flowId=flow-eva'));
assert.ok(!known.includes('runId='));

const view = html({ run: { steps: [] } }, editor, 'flow-eva');
assert.ok(view.includes('<iframe'));
assert.ok(view.includes('pane=canvas'));
assert.ok(view.includes('flowId=flow-eva'));

const empty = html({ run: { steps: [{ title: 'Analyse' }] } }, editor);
assert.ok(empty.includes('eva-run-empty'));
assert.ok(!empty.includes('<iframe'));

console.log('eva-run.test.js ok');
