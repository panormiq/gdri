const assert = require('assert');
const { sortCollectionRows } = require('./collectionOrder');

const rows = [
  { _id: 'c', createdAt: '2026-09-15T12:00:00.000Z', name: 'nouveau' },
  { _id: 'a', createdAt: '2026-01-01T00:00:00.000Z', name: 'ancien' },
  { _id: 'b', createdAt: '2026-06-01T00:00:00.000Z', name: 'milieu' }
];
assert.deepEqual(sortCollectionRows(rows).map((r) => r.name), ['ancien', 'milieu', 'nouveau']);
assert.equal(rows[0].name, 'nouveau', 'ne pas muter la source');

console.log('collectionOrder.test.js ok');
