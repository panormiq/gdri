const assert = require('assert');
const { parseCommand, phoneDigits, samePhone } = require('./appel-commands');

assert.equal(parseCommand('dans le dossier Maison bleue').type, 'select');
assert.equal(parseCommand('dans le dossier Maison bleue').target, 'dossier');
assert.equal(parseCommand('dans le dossier Maison bleue').query, 'maison bleue');

assert.equal(parseCommand('pour le client Martin').target, 'client');
assert.equal(parseCommand('pour le client Martin rajoute il rappelle mardi').type, 'select-note');
assert.equal(parseCommand('pour le client Martin rajoute il rappelle mardi').text, 'il rappelle mardi');

assert.equal(parseCommand('numéro 06 12 34 56 78').type, 'phone');
assert.equal(parseCommand('numéro 06 12 34 56 78').digits, '0612345678');
assert.equal(phoneDigits('+33 6 12 34 56 78'), '0612345678');
assert.equal(samePhone('06 12 34 56 78', '+33612345678'), true);

assert.equal(parseCommand('texto reçu je confirme').sens, 'recu');
assert.equal(parseCommand('envoie un texto on se rappelle').sens, 'pret');
assert.equal(parseCommand('envoie un texto on se rappelle').text, 'on se rappelle');

assert.equal(parseCommand('enregistre').type, 'commit');
assert.equal(parseCommand("c'est tout").type, 'commit');
assert.equal(parseCommand('le premier').index, 0);
assert.equal(parseCommand('numéro 2').index, 1);
assert.equal(parseCommand('crée le dossier Atelier').type, 'create');
assert.equal(parseCommand('note le rendez-vous est jeudi').type, 'note');
assert.equal(parseCommand('il était pressé').type, 'talk');

console.log('appel-commands OK');
