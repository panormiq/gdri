const assert = require('assert');
const { assembleEchanges } = require('./echangesBien');

const dossier = {
  contacts: [{ prenom: 'Ada', nom: 'Martin', telephone: '06 12 34 56 78' }]
};
const personnes = [{
  id: 'p1',
  profil: 'visiteur',
  prenom: 'Luc',
  nom: 'Bernard',
  telephone: '07 00 00 00 01',
  texte: 'Bonjour, je veux visiter.',
  createdAt: '2026-11-20T10:00:00.000Z'
}];
const envois = [{
  id: 'e1',
  personneId: 'p1',
  publicLabel: 'Client classique',
  pieces: [{ filename: 'dpe.pdf' }],
  createdAt: '2026-11-20T11:00:00.000Z'
}];
const rows = assembleEchanges({
  dossier: dossier,
  personnes: personnes,
  envois: envois,
  appels: [
    { id: 'a1', at: '2026-11-19T09:00:00.000Z', direction: 'entrant', telephone: '+33 6 12 34 56 78', prenom: 'Ada', nom: 'Martin' },
    { id: 'a2', at: '2026-11-19T08:00:00.000Z', direction: 'sortant', telephone: '01 99 99 99 99', prenom: 'Autre', nom: 'Personne' }
  ],
  textos: [
    { id: 't1', at: '2026-11-20T09:30:00.000Z', telephone: '07 00 00 00 01', texte: 'Je passe à 14 h', prenom: 'Luc', nom: 'Bernard' }
  ]
});

assert.strictEqual(rows.length, 4);
assert.strictEqual(rows[0].kind, 'envoi');
assert.strictEqual(rows[0].qui, 'Luc Bernard');
assert.strictEqual(rows[0].detail, 'dpe.pdf');
assert.strictEqual(rows[1].kind, 'fiche');
assert.strictEqual(rows[1].titre, 'Fiche Visiteur');
assert.strictEqual(rows[2].kind, 'texto');
assert.strictEqual(rows[3].kind, 'appel');
assert.strictEqual(rows[3].titre, 'Appel entrant');
assert.strictEqual(rows.some(function (row) { return row.id === 'appel:a2'; }), false);

const alone = assembleEchanges({ dossier: { contacts: [] }, personnes: [], envois: [], appels: [{ id: 'x', telephone: '06 12 34 56 78', at: '2026-11-01T00:00:00.000Z' }], textos: [] });
assert.strictEqual(alone.length, 0);

console.log('echangesBien.test.js ok');
