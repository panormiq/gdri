const assert = require('assert');
const { envoiPublic, piecesForPublic, piecesForBien, parseSms, phoneDigits } = require('./metier');

assert.strictEqual(envoiPublic('visiteur'), 'acheteur');
assert.strictEqual(envoiPublic('notaire'), 'notaire');
assert.strictEqual(envoiPublic('investisseur'), 'investisseur');

const maison = piecesForBien('maison').map(function (item) { return item.code; });
const appart = piecesForBien('appartement').map(function (item) { return item.code; });
const terrain = piecesForBien('terrain').map(function (item) { return item.code; });
assert.ok(maison.indexOf('dpe') >= 0 && maison.indexOf('eaux-usees') >= 0);
assert.ok(maison.indexOf('copropriete') < 0 && maison.indexOf('cadastre') < 0);
assert.ok(appart.indexOf('copropriete') >= 0 && appart.indexOf('charges') >= 0);
assert.ok(appart.indexOf('eaux-usees') < 0 && appart.indexOf('dpe') >= 0);
assert.ok(terrain.indexOf('cadastre') >= 0 && terrain.indexOf('urbanisme') >= 0);
assert.ok(terrain.indexOf('dpe') < 0 && terrain.indexOf('eaux-usees') >= 0);

const pieces = [
  { filename: 'salon.jpg', publics: ['technique', 'acheteur', 'investisseur'] },
  { filename: 'acte.pdf', publics: ['technique', 'notaire'] },
  { filename: 'cni-mandant.pdf', publics: ['technique'] },
  { filename: 'bon.pdf', publics: ['technique', 'visiteur'] }
];
assert.deepStrictEqual(piecesForPublic(pieces, 'acheteur').map(function (p) { return p.filename; }), ['salon.jpg']);
assert.deepStrictEqual(piecesForPublic(pieces, 'notaire').map(function (p) { return p.filename; }), ['acte.pdf']);
assert.strictEqual(piecesForPublic(pieces, 'technique').length, 4);
assert.deepStrictEqual(piecesForPublic(pieces, 'visiteur').map(function (p) { return p.filename; }), ['bon.pdf']);

const sms = parseSms('Sophie Martin sophie.martin@mail.fr je souhaite visiter samedi');
assert.strictEqual(sms.prenom, 'Sophie');
assert.strictEqual(sms.nom, 'Martin');
assert.strictEqual(sms.email, 'sophie.martin@mail.fr');
assert.strictEqual(sms.message, 'je souhaite visiter samedi');

const called = parseSms("bonjour je m'appelle Paul Durand");
assert.strictEqual(called.prenom, 'Paul');
assert.strictEqual(called.nom, 'Durand');

const hello = parseSms('Bonjour je rappelle pour la maison');
assert.strictEqual(hello.prenom, '');
assert.strictEqual(hello.nom, '');

assert.strictEqual(phoneDigits('06 12 34 56 78'), '0612345678');

console.log('metier.test.js ok');
