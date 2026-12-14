const assert = require('assert');
const { proprietairesOf } = require('./proprietaires');

const legacy = proprietairesOf({ mandantNom: 'Martin', mandantTelephone: '06 12 34 56 78' });
assert.strictEqual(legacy.length, 1);
assert.strictEqual(legacy[0].id, 'legacy-mandant');
assert.strictEqual(legacy[0].nom, 'Martin');
assert.strictEqual(legacy[0].principal, true);
assert.strictEqual(legacy[0].fonction, 'Propriétaire');

const owners = proprietairesOf({
  contacts: [
    { id: 'a', prenom: 'Ada', nom: 'Martin' },
    { id: 'b', prenom: 'Paul', nom: 'Martin', principal: true }
  ]
});
assert.strictEqual(owners[0].principal, false);
assert.strictEqual(owners[1].principal, true);
assert.strictEqual(owners[0].fonction, 'Propriétaire');

const shaped = require('./proprietaires').contactsFromRaw([
  { prenom: 'Ada', nom: 'Martin', fonction: 'Usufruitière', principal: true, email: 'a@b.c' },
  { prenom: 'Paul', nom: 'Martin', service: 'Famille' }
]);
assert.strictEqual(shaped[0].fonction, 'Usufruitière');
assert.strictEqual(shaped[0].principal, true);
assert.strictEqual(shaped[1].principal, false);
assert.strictEqual(shaped[1].service, 'Famille');
assert.strictEqual(shaped[1].fonction, 'Propriétaire');

console.log('proprietaires.test.js ok');
