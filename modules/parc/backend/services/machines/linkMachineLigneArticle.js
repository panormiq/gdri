/**
 * FICHIER : modules/parc/backend/services/machines/linkMachineLigneArticle.js
 * RÔLE : Relie une ligne à un article GDERPI existant.
 */

const path = require('path');
const getMachineDoc = require('./getMachineDoc');
const appendJournal = require('./appendJournal');
const persistMachineLines = require('./persistMachineLines');
const getArticleById = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/articles/getArticleById'
));

async function linkMachineLigneArticle(db, entrepriseId, machineId, ligneId, articleId) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) throw new Error('Machine introuvable');
  const id = String(ligneId || '').trim();
  const targetId = String(articleId || '').trim();
  if (!targetId) throw new Error('Article requis');
  const article = await getArticleById(db, entrepriseId, targetId);
  if (!article) throw new Error('Article introuvable');
  const lignes = Array.isArray(doc.lignes) ? doc.lignes : [];
  const index = lignes.findIndex((line) => line.ligneId === id);
  if (index < 0) throw new Error('Ligne introuvable');
  const line = { ...lignes[index], articleId: article.articleId };
  if (!line.reference) line.reference = article.reference || '';
  if (!line.libelle) line.libelle = article.libelle || '';
  lignes[index] = line;
  doc.lignes = lignes;
  doc.journal = appendJournal(doc.journal, {
    type: 'link_article',
    message: 'Pièce liée à l\'article ' + (article.reference || article.libelle),
    ligneId: id
  });
  return persistMachineLines(db, doc);
}

module.exports = linkMachineLigneArticle;
