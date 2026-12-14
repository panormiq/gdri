const assert = require('assert');
const { adresseOf, adresseLigne } = require('./adresseBien');

const full = adresseOf({
  adresse: {
    adresse: '12 rue des Lilas',
    complement: 'Bât. B',
    codePostal: '44000',
    ville: 'Nantes',
    pays: 'France'
  }
});
assert.strictEqual(adresseLigne(full), '12 rue des Lilas, Bât. B, 44000 Nantes, France');
assert.strictEqual(adresseLigne(adresseOf({ adresse: '8 place du Marché' })), '8 place du Marché, France');
assert.strictEqual(adresseLigne(adresseOf({})), '');

console.log('adresseBien.test.js ok');
