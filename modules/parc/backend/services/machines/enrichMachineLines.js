/**
 * FICHIER : modules/parc/backend/services/machines/enrichMachineLines.js
 * RÔLE : Ajoute sur chaque ligne le résumé de l'article GDERPI lié.
 *
 * ENTRÉES : db, entrepriseId, lignes
 * SORTIES : lignes enrichies
 *
 * DÉPEND DE : getArticleById.js
 * NE PAS : écrire les articles
 *
 * APPELÉ PAR : getMachineById.js
 */

const path = require('path');
const getArticleById = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/articles/getArticleById'
));

async function enrichMachineLines(db, entrepriseId, lignes) {
  const list = Array.isArray(lignes) ? lignes : [];
  const ids = [...new Set(list.map((line) => String(line?.articleId || '').trim()).filter(Boolean))];
  const articles = {};
  await Promise.all(ids.map(async (id) => {
    try {
      articles[id] = await getArticleById(db, entrepriseId, id);
    } catch (error) {
      articles[id] = null;
    }
  }));
  return list.map((line) => {
    const article = line?.articleId ? articles[line.articleId] : null;
    return {
      ...line,
      article: article ? {
        articleId: article.articleId,
        reference: article.reference || '',
        libelle: article.libelle || '',
        prixHt: article.prixHt || 0,
        unsourced: article.unsourced === true
      } : null
    };
  });
}

module.exports = enrichMachineLines;
