/**
 * FICHIER : modules/gderpi/backend/services/articles/articleHasFournisseur.js
 * RÔLE : Indique si un article est lié au fournisseur choisi.
 *
 * ENTRÉES : article, clé `frs:<id>` ou `btq:<id>` (id nu = fournisseur)
 * SORTIES : boolean
 *
 * DÉPEND DE : —
 * NE PAS : Mongo
 *
 * APPELÉ PAR : listArticles.js
 */

function articleHasFournisseur(article, fournisseurKey) {
  const key = String(fournisseurKey || '').trim();
  if (!key) return true;
  const sep = key.indexOf(':');
  const kind = sep >= 0 ? key.slice(0, sep) : 'frs';
  const id = sep >= 0 ? key.slice(sep + 1).trim() : key;
  if (!id) return true;

  const list = Array.isArray(article && article.fournisseursArticle) ? article.fournisseursArticle : [];
  const active = list.filter((entry) => entry && entry.actif !== false);

  if (kind === 'btq') {
    if (active.some((entry) => entry.sourceType === 'boutique' && String(entry.boutiqueId) === id)) return true;
    return !active.length && String((article && article.boutiqueFournisseurId) || '') === id;
  }

  if (active.some((entry) => entry.sourceType !== 'boutique' && String(entry.fournisseurId) === id)) return true;
  return !active.length && String((article && article.fournisseurId) || '') === id;
}

module.exports = articleHasFournisseur;
