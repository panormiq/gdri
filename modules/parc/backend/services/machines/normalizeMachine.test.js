const test = require('node:test');
const assert = require('node:assert/strict');
const normalizeMachine = require('./normalizeMachine');
const normalizeLigne = require('./normalizeLigne');
const applyLignePatch = require('./applyLignePatch');
const appendJournal = require('./appendJournal');

test('machine exige un client et un nom', () => {
  assert.throws(() => normalizeMachine({ nom: 'Presse' }, { requireClient: true }), /Client requis/);
  assert.throws(() => normalizeMachine({ clientId: 'c1' }, { requireClient: true }), /Nom de la machine requis/);
  const fields = normalizeMachine({
    clientId: 'c1',
    nom: ' Presse 12 ',
    marque: 'ACME',
    numeroSerie: '1842',
    lieu: 'Atelier'
  }, { requireClient: true });
  assert.equal(fields.nom, 'Presse 12');
  assert.equal(fields.clientId, 'c1');
  assert.equal(fields.numeroSerie, '1842');
  assert.equal(fields.modeleId, undefined);
});

test('ligne libre sans article', () => {
  const ligne = normalizeLigne({ reference: 'J-10', libelle: 'Joint', quantite: 2 });
  assert.equal(ligne.articleId, null);
  assert.equal(ligne.quantite, 2);
  assert.ok(ligne.ligneId);
});

test('patch de ligne ne retire pas l\'article', () => {
  const next = applyLignePatch(
    { ligneId: 'l1', articleId: 'a1', reference: 'J-10', libelle: 'Joint', quantite: 1, remarque: '' },
    { quantite: 3, libelle: 'Joint torique' }
  );
  assert.equal(next.articleId, 'a1');
  assert.equal(next.quantite, 3);
  assert.equal(next.libelle, 'Joint torique');
});

test('journal plafonné à 80 entrées', () => {
  let journal = [];
  for (let i = 0; i < 90; i += 1) {
    journal = appendJournal(journal, { type: 'add_line', message: 'n' + i });
  }
  assert.equal(journal.length, 80);
  assert.equal(journal[0].message, 'n10');
  assert.equal(journal[79].message, 'n89');
});
