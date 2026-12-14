/**
 * FICHIER : modules/gderpi/backend/services/articles/articleFournisseurLabel.js
 * RÔLE : Nom affiché du fournisseur principal d'un article.
 *
 * ENTRÉES : article normalisé, { fournisseurs, boutiques } (id → nom)
 * SORTIES : string (vide si aucun fournisseur nommé)
 *
 * DÉPEND DE : —
 * NE PAS : Mongo
 *
 * APPELÉ PAR : attachArticleFournisseurLabels.js
 */

function activeFournisseurEntry(article) {
  const list = Array.isArray(article && article.fournisseursArticle) ? article.fournisseursArticle : [];
  const active = list.filter((entry) => entry && entry.actif !== false);
  return active.find((entry) => entry.principal) || active[0] || null;
}

function boutiqueLabel(boutiques, boutiqueId) {
  const name = String((boutiques && boutiques[String(boutiqueId)]) || '').trim();
  return name ? 'Boutique : ' + name : '';
}

function articleFournisseurLabel(article, names) {
  const fournisseurs = names && names.fournisseurs ? names.fournisseurs : {};
  const boutiques = names && names.boutiques ? names.boutiques : {};
  const list = Array.isArray(article && article.fournisseursArticle) ? article.fournisseursArticle : [];
  const principal = activeFournisseurEntry(article);
  if (principal) {
    if (principal.sourceType === 'boutique' && principal.boutiqueId) {
      return boutiqueLabel(boutiques, principal.boutiqueId);
    }
    if (principal.fournisseurId) {
      return String(fournisseurs[String(principal.fournisseurId)] || '').trim();
    }
  }
  if (list.length) return '';
  if (article && article.boutiqueFournisseurId) {
    return boutiqueLabel(boutiques, article.boutiqueFournisseurId);
  }
  if (article && article.fournisseurId) {
    return String(fournisseurs[String(article.fournisseurId)] || '').trim();
  }
  return '';
}

module.exports = articleFournisseurLabel;
