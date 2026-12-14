/**
 * FICHIER : apps/relation-edge/contact-map.test.js
 * RÔLE : Vérifie le formatage du contact avant saisie Li-Loo.
 */
const assert = require('assert');
const map = require('./contact-map');

const contact = map.normalize({
  civilite: 'M.',
  nom: 'DUPONT',
  prenom: 'Ada',
  email: 'ada@exemple.fr',
  telephone: '+33 6 12 34 56 78',
  dateNaissance: '1984-03-12',
  adresse: '8 rue Paul Bert',
  codePostal: '75011',
  ville: 'Paris'
});

assert.strictEqual(contact.titre, 'Monsieur');
assert.strictEqual(contact.nomUsage, 'DUPONT');
assert.strictEqual(contact.telephone, '0612345678');
assert.strictEqual(contact.dateNaissance, '12/03/1984');
assert.strictEqual(contact.pays, 'France');
assert.strictEqual(map.phoneNational('06.12.34.56.78'), '0612345678');
assert.strictEqual(map.phoneNational('612345678'), '0612345678');
assert.strictEqual(map.dateFr('2/3/1984'), '02/03/1984');
assert.strictEqual(map.hasStep2(map.normalize({ nom: 'Martin', prenom: 'Luc' })), false);
assert.strictEqual(map.hasIdentity(map.normalize({})), false);
assert.strictEqual(map.labelOf(contact), 'Ada DUPONT');

console.log('contact-map ok');
