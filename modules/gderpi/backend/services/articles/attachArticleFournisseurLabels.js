/**
 * FICHIER : modules/gderpi/backend/services/articles/attachArticleFournisseurLabels.js
 * RÔLE : Ajoute fournisseurPrincipalLabel à chaque article de la liste.
 *
 * ENTRÉES : db, entrepriseId, Article[]
 * SORTIES : Article[] avec fournisseurPrincipalLabel
 *
 * DÉPEND DE : articleFournisseurLabel.js, displayNameFournisseur.js
 * NE PAS : tri, filtres
 *
 * APPELÉ PAR : listArticles.js
 */

const displayNameFournisseur = require('../fournisseurs/displayNameFournisseur');
const articleFournisseurLabel = require('./articleFournisseurLabel');

function addId(set, value) {
  const id = String(value || '').trim();
  if (id) set.add(id);
}

function collectSupplierIds(entries) {
  const fournisseurIds = new Set();
  const boutiqueIds = new Set();
  (Array.isArray(entries) ? entries : []).forEach((article) => {
    const list = Array.isArray(article.fournisseursArticle) ? article.fournisseursArticle : [];
    list.forEach((entry) => {
      if (!entry || entry.actif === false) return;
      if (entry.sourceType === 'boutique') addId(boutiqueIds, entry.boutiqueId);
      else addId(fournisseurIds, entry.fournisseurId);
    });
    addId(fournisseurIds, article.fournisseurId);
    addId(boutiqueIds, article.boutiqueFournisseurId);
  });
  return {
    fournisseurIds: [...fournisseurIds],
    boutiqueIds: [...boutiqueIds]
  };
}

async function attachArticleFournisseurLabels(db, entrepriseId, entries) {
  const list = Array.isArray(entries) ? entries : [];
  if (!list.length) return list;
  const { fournisseurIds, boutiqueIds } = collectSupplierIds(list);
  const eid = String(entrepriseId);
  const fournisseurs = {};
  const boutiques = {};

  if (fournisseurIds.length) {
    const docs = await db.collection('gderpi_fournisseurs').find({
      entrepriseId: eid,
      fournisseurId: { $in: fournisseurIds }
    }).toArray();
    docs.forEach((doc) => {
      const id = String(doc.fournisseurId || doc.id || '').trim();
      if (id) fournisseurs[id] = displayNameFournisseur(doc);
    });
  }

  if (boutiqueIds.length) {
    const docs = await db.collection('gderpi_boutiques').find({
      entrepriseId: eid,
      boutiqueId: { $in: boutiqueIds }
    }).toArray();
    docs.forEach((doc) => {
      const id = String(doc.boutiqueId || doc.id || '').trim();
      const name = String(doc.nom || doc.raisonSociale || '').trim();
      if (id && name) boutiques[id] = name;
    });
  }

  return list.map((article) => ({
    ...article,
    fournisseurPrincipalLabel: articleFournisseurLabel(article, { fournisseurs, boutiques })
  }));
}

module.exports = attachArticleFournisseurLabels;
