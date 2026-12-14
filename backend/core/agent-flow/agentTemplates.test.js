/**
 * node backend/core/agent-flow/agentTemplates.test.js
 */

const assert = require('assert');
const { catalog, syncPatch } = require('./agentTemplates');

const items = catalog();
const eva = items.find((item) => item.slug === 'prompt-evdakina');
const intention = items.find((item) => item.slug === 'prompt-intention');
assert.ok(eva);
assert.equal(eva.section, 'agents');
assert.equal(eva.name, 'Analyse Evdakina');
assert.ok(eva.content.includes('{{#schemas}}'));
assert.ok(intention);
assert.equal(intention.section, 'agents');
assert.ok(intention.content.includes('intention'));
assert.ok(items.every((item) => item.kind === 'prompt' && item.section === 'agents'));
assert.equal(syncPatch(eva, { slug: 'prompt-evdakina', content: 'Mon analyse, plus la détection.' }), null);

console.log('agentTemplates.test.js ok');
