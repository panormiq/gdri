const assert = require('assert');
const { superficieOf, dateOf, actionsOf, photosOf, vendeurOf } = require('./ficheBien');

assert.strictEqual(superficieOf(''), null);
assert.strictEqual(superficieOf('84'), 84);
assert.strictEqual(superficieOf('84,5'), 84.5);
assert.strictEqual(superficieOf('abc'), null);
assert.strictEqual(dateOf('2026-11-20'), '2026-11-20');
assert.strictEqual(dateOf('20/11/2026'), null);
assert.strictEqual(dateOf(''), '');

const now = new Date('2026-11-20T12:00:00');
const maison = { bien: 'maison', contacts: [{ prenom: 'Ada', nom: 'Martin', email: 'ada@ex.fr', principal: true }] };

let actions = actionsOf(maison, [], now);
assert.deepStrictEqual(actions.items.map(function (item) { return item.code; }), ['accepter-avis', 'demander-dpe']);
assert.strictEqual(actions.vendeur.email, 'ada@ex.fr');
assert.strictEqual(actions.dpeValide, false);

actions = actionsOf(Object.assign({}, maison, { avisValeur: 'accepte' }), [], now);
assert.strictEqual(actions.items[0].code, 'mandat');

actions = actionsOf(
  Object.assign({}, maison, { avisValeur: 'accepte', mandatAt: '2026-11-20T10:00:00.000Z' }),
  [{ kind: 'dpe', filename: 'dpe.pdf' }],
  now
);
assert.deepStrictEqual(actions.items, []);
assert.strictEqual(actions.dpeValide, true);

actions = actionsOf(
  Object.assign({}, maison, { avisValeur: 'accepte', mandatAt: '2026-11-01' }),
  [{ kind: 'dpe' }],
  now
);
assert.strictEqual(actions.dpeValide, true);
assert.ok(!actions.items.some(function (item) { return item.code === 'demander-dpe'; }));

actions = actionsOf({ bien: 'terrain', avisValeur: 'accepte', mandatAt: '2026-11-01' }, [], now);
assert.strictEqual(actions.dpeRequis, false);
assert.deepStrictEqual(actions.items, []);

const photos = photosOf([
  { id: 'a', kind: 'photos-annonce', uploadedAt: '2026-01-02' },
  { id: 'b', kind: 'photos-principale', uploadedAt: '2026-01-01' },
  { id: 'c', kind: 'dpe', mimeType: 'image/jpeg' }
]);
assert.deepStrictEqual(photos.map(function (item) { return item.id; }), ['b', 'a']);

const seller = vendeurOf([
  { prenom: 'Paul', nom: 'Martin', principal: true, email: 'paul@ex.fr' },
  { prenom: 'Léa', nom: 'Martin', fonction: 'Vendeur', email: 'lea@ex.fr' }
]);
assert.strictEqual(seller.email, 'lea@ex.fr');

console.log('ficheBien.test.js ok');
