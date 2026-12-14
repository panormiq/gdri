/**
 * FICHIER : modules/gderpi/backend/services/articles/sortArticlesByFournisseur.js
 * RÔLE : Trie les articles par nom de fournisseur principal (A→Z).
 *
 * ENTRÉES : articles avec fournisseurPrincipalLabel
 * SORTIES : nouvelle liste triée (sans fournisseur en dernier)
 *
 * DÉPEND DE : —
 * NE PAS : Mongo
 *
 * APPELÉ PAR : listArticles.js
 */

function sortArticlesByFournisseur(entries) {
  const list = Array.isArray(entries) ? entries : [];
  return list.slice().sort((a, b) => {
    const la = String((a && a.fournisseurPrincipalLabel) || '').trim();
    const lb = String((b && b.fournisseurPrincipalLabel) || '').trim();
    if (!la && lb) return 1;
    if (la && !lb) return -1;
    const byName = la.localeCompare(lb, 'fr', { sensitivity: 'base' });
    if (byName) return byName;
    const byLabel = String((a && a.libelle) || '').localeCompare(String((b && b.libelle) || ''), 'fr', { sensitivity: 'base' });
    if (byLabel) return byLabel;
    return String((a && a.reference) || '').localeCompare(String((b && b.reference) || ''), 'fr', { sensitivity: 'base' });
  });
}

module.exports = sortArticlesByFournisseur;
