const test = require('node:test');
const assert = require('node:assert/strict');
const articleFournisseurLabel = require('./articleFournisseurLabel');
const sortArticlesByFournisseur = require('./sortArticlesByFournisseur');
const attachArticleFournisseurLabels = require('./attachArticleFournisseurLabels');

const names = {
  fournisseurs: { f1: 'Zingueur', f2: 'Acme' },
  boutiques: { b1: 'Atelier' }
};

test('libellé du fournisseur principal', () => {
  assert.equal(articleFournisseurLabel({
    fournisseursArticle: [
      { fournisseurId: 'f1', principal: false, actif: true },
      { fournisseurId: 'f2', principal: true, actif: true }
    ]
  }, names), 'Acme');
});

test('boutique interne préfixée', () => {
  assert.equal(articleFournisseurLabel({
    fournisseursArticle: [{ sourceType: 'boutique', boutiqueId: 'b1', principal: true, actif: true }]
  }, names), 'Boutique : Atelier');
});

test('fournisseur inactif ignoré', () => {
  assert.equal(articleFournisseurLabel({
    fournisseursArticle: [{ fournisseurId: 'f1', principal: true, actif: false }]
  }, names), '');
});

test('repli sur le fournisseur legacy sans liste', () => {
  assert.equal(articleFournisseurLabel({ fournisseurId: 'f2' }, names), 'Acme');
});

test('tri A→Z, sans fournisseur en dernier', () => {
  const sorted = sortArticlesByFournisseur([
    { libelle: 'Vis', fournisseurPrincipalLabel: 'Zingueur' },
    { libelle: 'Joint', fournisseurPrincipalLabel: '' },
    { libelle: 'Boulon', fournisseurPrincipalLabel: 'Acme' },
    { libelle: 'Écrou', fournisseurPrincipalLabel: 'acme' }
  ]);
  assert.deepEqual(sorted.map((a) => a.libelle), ['Boulon', 'Écrou', 'Vis', 'Joint']);
});

function mockDb(collections) {
  return {
    collection(name) {
      const docs = collections[name] || [];
      return {
        find(query) {
          const filtered = docs.filter((doc) => {
            if (query.entrepriseId && doc.entrepriseId !== query.entrepriseId) return false;
            if (query.fournisseurId && query.fournisseurId.$in && !query.fournisseurId.$in.includes(doc.fournisseurId)) return false;
            if (query.boutiqueId && query.boutiqueId.$in && !query.boutiqueId.$in.includes(doc.boutiqueId)) return false;
            return true;
          });
          return { toArray: async () => filtered };
        }
      };
    }
  };
}

test('rattache le nom du fournisseur depuis la base', async () => {
  const db = mockDb({
    gderpi_fournisseurs: [
      { entrepriseId: 'e1', fournisseurId: 'f2', raisonSociale: 'Acme' }
    ],
    gderpi_boutiques: []
  });
  const labeled = await attachArticleFournisseurLabels(db, 'e1', [{
    libelle: 'Boulon',
    fournisseursArticle: [{ fournisseurId: 'f2', principal: true, actif: true }]
  }]);
  assert.equal(labeled[0].fournisseurPrincipalLabel, 'Acme');
});
