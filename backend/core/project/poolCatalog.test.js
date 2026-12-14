/**
 * node backend/core/project/poolCatalog.test.js
 */

const assert = require('assert');
const { list } = require('./agentPool');
const { catalog } = require('./poolCatalog');

const agents = catalog();
assert.strictEqual(agents[0].id, 'evdakina');
assert.strictEqual(agents[0].title, 'Evdakina');
assert.strictEqual(agents.length, list().length + 1);
assert.deepStrictEqual(agents.map((agent) => agent.id), ['evdakina']);

console.log('poolCatalog.test.js ok');
