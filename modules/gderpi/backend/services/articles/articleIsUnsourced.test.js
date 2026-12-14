const test = require('node:test');
const assert = require('node:assert/strict');
const articleIsUnsourced = require('./articleIsUnsourced');

test('article sans fournisseur est non sourcé', () => {
  assert.equal(articleIsUnsourced({
    libelle: 'Joint',
    prixHt: 0,
    fournisseursArticle: []
  }), true);
});

test('article avec fournisseur est sourcé', () => {
  assert.equal(articleIsUnsourced({
    fournisseursArticle: [{ fournisseurId: 'f1', actif: true }]
  }), false);
});

test('fournisseur inactif ne compte pas', () => {
  assert.equal(articleIsUnsourced({
    fournisseursArticle: [{ fournisseurId: 'f1', actif: false }]
  }), true);
});
