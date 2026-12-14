const assert = require('assert');
const {
  normalizeSatelliteParentId,
  wouldCycle,
  resolveSatelliteParentId,
  mergeCollectionFields,
  joinSatelliteElements
} = require('./satelliteParent');

assert.equal(normalizeSatelliteParentId(''), '');
assert.equal(normalizeSatelliteParentId('null'), '');
assert.equal(normalizeSatelliteParentId('abc'), 'abc');

const { collectionIdOf } = require('./satelliteParent');
assert.equal(collectionIdOf({ _id: { $oid: '6a9fcda3a39520273846f057' } }), '6a9fcda3a39520273846f057');
assert.equal(collectionIdOf({ _id: 'abc' }), 'abc');

const cols = [
  { _id: 'a', satelliteParentId: '' },
  { _id: 'b', satelliteParentId: 'a' },
  { _id: 'c', satelliteParentId: 'b' }
];

assert.equal(wouldCycle('a', 'b', cols), true);
assert.equal(wouldCycle('c', 'a', cols), false);
assert.equal(wouldCycle('', 'a', cols), false);

assert.equal(resolveSatelliteParentId('', { collections: cols }), '');
assert.equal(resolveSatelliteParentId('a', { selfId: 'c', collections: cols }), 'a');

let threw = false;
try {
  resolveSatelliteParentId('a', { selfId: 'a', collections: cols });
} catch (err) {
  threw = /elle-même/.test(err.message);
}
assert.ok(threw);

threw = false;
try {
  resolveSatelliteParentId('b', { selfId: 'a', collections: cols });
} catch (err) {
  threw = /cyclique/.test(err.message);
}
assert.ok(threw);

const parentFields = [
  { name: 'name', label: 'Nom' },
  { name: 'priority', label: 'Priorité' }
];
const satFields = [
  { name: 'mail', table: true },
  { name: 'name', label: 'Nom satellite' }
];
const mergedFields = mergeCollectionFields(parentFields, satFields);
assert.deepEqual(mergedFields.map((f) => f.name), ['name', 'priority', 'mail']);

const joined = joinSatelliteElements(
  [{ _id: 'p1', values: { name: 'Demande devis', priority: 'haute' } }],
  [{ _id: 's1', parentElementId: 'p1', values: { mail: ['a@b.c'], name: 'écrase' } }],
  parentFields,
  satFields
);
assert.equal(joined.length, 1);
assert.equal(joined[0].name, 'Demande devis');
assert.equal(joined[0].priority, 'haute');
assert.deepEqual(joined[0].mail, ['a@b.c']);
assert.equal(joined[0].parentElementId, 'p1');
assert.equal(joined[0].satelliteElementId, 's1');

const withoutSat = joinSatelliteElements(
  [{ _id: 'p1', values: { name: 'Demande devis' } }],
  [],
  parentFields,
  satFields
);
assert.equal(withoutSat[0].name, 'Demande devis');
assert.equal(withoutSat[0].mail, undefined);

console.log('satelliteParent.test.js ok');
