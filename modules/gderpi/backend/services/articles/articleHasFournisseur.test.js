const test = require('node:test');
const assert = require('node:assert/strict');
const articleHasFournisseur = require('./articleHasFournisseur');

const article = {
  fournisseursArticle: [
    { fournisseurId: 'f1', principal: true, actif: true },
    { sourceType: 'boutique', boutiqueId: 'b1', actif: true },
    { fournisseurId: 'f9', actif: false }
  ]
};

test('clé vide accepte tout article', () => {
  assert.equal(articleHasFournisseur(article, ''), true);
});

test('retient un fournisseur secondaire', () => {
  assert.equal(articleHasFournisseur({
    fournisseursArticle: [
      { fournisseurId: 'f1', principal: true, actif: true },
      { fournisseurId: 'f2', principal: false, actif: true }
    ]
  }, 'frs:f2'), true);
});

test('ignore un fournisseur inactif', () => {
  assert.equal(articleHasFournisseur(article, 'frs:f9'), false);
});

test('retient une boutique interne', () => {
  assert.equal(articleHasFournisseur(article, 'btq:b1'), true);
});

test('repli legacy sans liste', () => {
  assert.equal(articleHasFournisseur({ fournisseurId: 'f2' }, 'f2'), true);
});
