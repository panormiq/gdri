const assert = require('assert');
const { isLivePaletteShortcut, paletteRowFlowId } = require('./atelierPresets');

assert.equal(paletteRowFlowId(null), '');
assert.equal(paletteRowFlowId({ flowId: 'abc' }), 'abc');
assert.equal(paletteRowFlowId({ values: { flowId: 'nested' } }), 'nested');

const live = new Set(['flow-1']);
assert.equal(isLivePaletteShortcut({ name: 'Hook', templateId: 'agent-hook' }, live), false);
assert.equal(isLivePaletteShortcut({ name: 'Hook', flowId: 'flow-1' }, live), true);
assert.equal(isLivePaletteShortcut({ name: 'Hook', flowId: 'gone' }, live), false);
assert.equal(isLivePaletteShortcut({ values: { flowId: 'flow-1' } }, ['flow-1']), true);

const { getAtelierPreset, nameTypeFields } = require('./atelierPresets');
const design = getAtelierPreset('design-page-web');
assert.ok(design.fields.some((f) => f.key === 'secondary' && f.group === 'palette'));
assert.ok(design.fields.some((f) => f.key === 'fontFamily' && f.group === 'type'));
assert.ok(design.fields.some((f) => f.key === 'buttonRadius' && f.group === 'buttons'));
assert.ok(design.fields.some((f) => f.key === 'fieldRadius' && f.group === 'fields'));
const named = nameTypeFields(design.fields);
assert.ok(named.some((f) => f.name === 'headingFont' && f.group === 'type'));

console.log('atelierPresets.palette.test.js ok');
