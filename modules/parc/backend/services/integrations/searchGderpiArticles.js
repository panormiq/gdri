/**
 * FICHIER : modules/parc/backend/services/integrations/searchGderpiArticles.js
 * RÔLE : Liste les articles GDERPI, filtrable par texte, pour les pièces.
 */

const path = require('path');
const listArticles = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/articles/listArticles'
));

async function searchGderpiArticles(db, entrepriseId, search) {
  const q = String(search || '').trim();
  const entries = await listArticles(db, entrepriseId, { search: q, actifOnly: true });
  entries.sort((a, b) => String(a.libelle || '').localeCompare(String(b.libelle || ''), 'fr', {
    sensitivity: 'base'
  }));
  return entries.slice(0, 100).map((article) => ({
    articleId: article.articleId,
    reference: article.reference || '',
    libelle: article.libelle || '',
    prixHt: article.prixHt || 0,
    unsourced: article.unsourced === true
  }));
}

module.exports = searchGderpiArticles;
