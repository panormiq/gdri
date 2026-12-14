/**
 * FICHIER : modules/parc/backend/services/machines/createArticleForLigne.js
 * RÔLE : Crée un article GDERPI sans prix ni fournisseur, puis le lie à la ligne.
 */

const path = require('path');
const getMachineDoc = require('./getMachineDoc');
const appendJournal = require('./appendJournal');
const persistMachineLines = require('./persistMachineLines');
const createArticle = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/articles/createArticle'
));

async function createArticleForLigne(db, entrepriseId, machineId, ligneId) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) throw new Error('Machine introuvable');
  const id = String(ligneId || '').trim();
  const lignes = Array.isArray(doc.lignes) ? doc.lignes : [];
  const index = lignes.findIndex((line) => line.ligneId === id);
  if (index < 0) throw new Error('Ligne introuvable');
  const line = lignes[index];
  if (line.articleId) throw new Error('Cette ligne a déjà un article');
  const libelle = String(line.libelle || line.reference || '').trim();
  if (!libelle) throw new Error('Libellé requis');
  const article = await createArticle(db, entrepriseId, {
    type: 'produit',
    reference: line.reference || '',
    libelle,
    unite: 'piece',
    prixHt: 0,
    prixSurDevis: false,
    fournisseursArticle: [],
    gestionStock: false,
    actif: true
  });
  lignes[index] = {
    ...line,
    articleId: article.articleId,
    reference: line.reference || article.reference || '',
    libelle: line.libelle || article.libelle
  };
  doc.lignes = lignes;
  doc.journal = appendJournal(doc.journal, {
    type: 'create_article',
    message: 'Article GDERPI créé sans fournisseur : ' + libelle,
    ligneId: id
  });
  return persistMachineLines(db, doc);
}

module.exports = createArticleForLigne;
