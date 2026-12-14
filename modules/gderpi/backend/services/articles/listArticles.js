/**
 * FICHIER : modules/gderpi/backend/services/articles/listArticles.js
 * RÔLE : Liste les articles avec filtres nodeId, type et recherche texte.
 *
 * ENTRÉES : db, entrepriseId, { nodeId, type, search, actifOnly, sourcing, sort, withFournisseur, fournisseur }
 * SORTIES : Article[]
 *
 * DÉPEND DE : ensureArticleIndexes.js, toArticleEntry.js, attachArticleFournisseurLabels.js, sortArticlesByFournisseur.js, articleHasFournisseur.js
 * NE PAS : création/modification
 *
 * APPELÉ PAR : articlesController
 */

const ensureArticleIndexes = require('./ensureArticleIndexes');
const toArticleEntry = require('./toArticleEntry');
const attachArticleFournisseurLabels = require('./attachArticleFournisseurLabels');
const sortArticlesByFournisseur = require('./sortArticlesByFournisseur');
const articleHasFournisseur = require('./articleHasFournisseur');

const COLLECTION = 'gderpi_articles';

async function listArticles(db, entrepriseId, { nodeId = '', type = '', search = '', actifOnly = false, sourcing = '', sort = '', withFournisseur = false, fournisseur = '' } = {}) {
  await ensureArticleIndexes(db);
  const col = db.collection(COLLECTION);
  const query = { entrepriseId: String(entrepriseId) };
  if (nodeId) query.nodeId = String(nodeId).trim();
  if (type) {
    const t = String(type).trim().toLowerCase();
    if (t === 'service' || t === 'developpement' || t === 'produit') query.type = t;
  }
  if (actifOnly) query.actif = { $ne: false };
  const q = String(search || '').trim().toLowerCase();
  const docs = await col.find(query).sort({ updatedAt: -1 }).toArray();
  let entries = docs.map((d) => toArticleEntry(d)).filter(Boolean);
  if (String(sourcing || '').trim().toLowerCase() === 'unsourced') {
    entries = entries.filter((article) => article.unsourced === true);
  }
  const fournisseurKey = String(fournisseur || '').trim();
  if (fournisseurKey) {
    entries = entries.filter((article) => articleHasFournisseur(article, fournisseurKey));
  }
  const sortMode = String(sort || '').trim().toLowerCase();
  if (withFournisseur === true || sortMode === 'fournisseur') {
    entries = await attachArticleFournisseurLabels(db, entrepriseId, entries);
  }
  if (q) {
    entries = entries.filter((a) => {
      const hay = [a.libelle, a.reference, a.referenceFournisseur, a.description, a.commentaire, a.unite, a.fournisseurPrincipalLabel]
        .concat((a.refsClient || []).map((r) => [r.reference, r.clientId].join(' ')))
        .concat((a.fournisseursArticle || []).map((f) => [
          f.referenceFournisseur,
          f.conditions,
          f.fournisseurId,
          f.boutiqueId,
          f.sourceType
        ].join(' ')))
        .join(' ').toLowerCase();
      return hay.includes(q);
    });
  }
  if (sortMode === 'fournisseur') {
    entries = sortArticlesByFournisseur(entries);
  }
  return entries;
}

module.exports = listArticles;
