const test = require('node:test');
const assert = require('node:assert/strict');
const { prixVenteFromMarge, normalizeMargePct } = require('./prixVenteFromMarge');
const normalizeArticle = require('./normalizeArticle');

test('30 % sur 10 € donne 13 €', () => {
  assert.equal(prixVenteFromMarge(10, 30), 13);
});

test('marge vide ou prix fournisseur absent', () => {
  assert.equal(normalizeMargePct(''), null);
  assert.equal(prixVenteFromMarge(10, ''), null);
  assert.equal(prixVenteFromMarge(0, 30), null);
  assert.equal(prixVenteFromMarge(10, -150), null);
});

test('une marge négative baisse le prix', () => {
  assert.equal(prixVenteFromMarge(10, -10), 9);
});

test('un prix saisi recalcule la marge et reste inchangé', () => {
  const { margePctFromPrix } = require('./prixVenteFromMarge');
  assert.equal(margePctFromPrix(10, 13), 30);
  assert.equal(margePctFromPrix(10, 8), -20);
  const article = normalizeArticle({
    prixHt: 13.5,
    margePct: 30,
    prixCalculeDepuis: 'prix',
    fournisseursArticle: [{ fournisseurId: 'f1', principal: true, prixAchatHt: 10, actif: true }]
  });
  assert.equal(article.prixHt, 13.5);
  assert.equal(article.margePct, 35);
});

test('la marge recalcule le prix catalogue', () => {
  const article = normalizeArticle({
    libelle: 'Vis',
    prixHt: 1,
    margePct: 30,
    fournisseursArticle: [{ fournisseurId: 'f1', principal: true, prixAchatHt: 10, actif: true }]
  });
  assert.equal(article.margePct, 30);
  assert.equal(article.prixHt, 13);
});

test('sans marge le prix saisi est conservé', () => {
  const article = normalizeArticle({
    prixHt: 15,
    fournisseursArticle: [{ fournisseurId: 'f1', principal: true, prixAchatHt: 10, actif: true }]
  });
  assert.equal(article.margePct, null);
  assert.equal(article.prixHt, 15);
});

test('prix sur devis ignore la marge', () => {
  const article = normalizeArticle({
    prixHt: 99,
    prixSurDevis: true,
    margePct: 30,
    fournisseursArticle: [{ fournisseurId: 'f1', principal: true, prixAchatHt: 10, actif: true }]
  });
  assert.equal(article.prixHt, 0);
  assert.equal(article.margePct, 30);
});
