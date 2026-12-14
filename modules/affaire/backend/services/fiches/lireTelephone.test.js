const assert = require('assert');
const { lireTexte } = require('./lireTelephone');

const sms = lireTexte('Sophie Martin sophie.martin@mail.fr 06 12 34 56 78 je souhaite visiter samedi');
assert.strictEqual(sms.prenom, 'Sophie');
assert.strictEqual(sms.nom, 'Martin');
assert.strictEqual(sms.email, 'sophie.martin@mail.fr');
assert.strictEqual(sms.telephone, '06 12 34 56 78');

const mailOnly = lireTexte('rappel, joindre paul.durand@cabinet.fr');
assert.strictEqual(mailOnly.email, 'paul.durand@cabinet.fr');
assert.strictEqual(mailOnly.telephone, '');

const plus = lireTexte('Appelez le +33 6 98 76 54 32');
assert.strictEqual(plus.telephone, '06 98 76 54 32');

console.log('lireTelephone.test.js ok');
