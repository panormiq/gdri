/**
 * FICHIER : modules/gderpi/backend/services/articles/articleIsUnsourced.js
 * RÔLE : Vrai si l'article n'a aucun fournisseur ni boutique source.
 *
 * ENTRÉES : article normalisé
 * SORTIES : boolean
 *
 * DÉPEND DE : —
 * NE PAS : persistance
 *
 * APPELÉ PAR : toArticleEntry.js, listArticles.js
 */

function articleIsUnsourced(article) {
  if (!article || typeof article !== 'object') return true;
  const list = Array.isArray(article.fournisseursArticle) ? article.fournisseursArticle : [];
  const sourced = list.some((entry) => {
    if (!entry || entry.actif === false) return false;
    return Boolean(String(entry.fournisseurId || '').trim() || String(entry.boutiqueId || '').trim());
  });
  if (sourced) return false;
  if (String(article.fournisseurId || '').trim()) return false;
  if (String(article.boutiqueFournisseurId || '').trim()) return false;
  return true;
}

module.exports = articleIsUnsourced;
