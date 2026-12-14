/**
 * FICHIER : modules/parc/backend/services/machines/addMachineLigne.js
 * RÔLE : Ajoute une pièce libre à la liste de la machine.
 */

const getMachineDoc = require('./getMachineDoc');
const normalizeLigne = require('./normalizeLigne');
const appendJournal = require('./appendJournal');
const persistMachineLines = require('./persistMachineLines');

async function addMachineLigne(db, entrepriseId, machineId, data) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) throw new Error('Machine introuvable');
  const ligne = normalizeLigne(data);
  doc.lignes = Array.isArray(doc.lignes) ? doc.lignes : [];
  doc.lignes.push(ligne);
  doc.journal = appendJournal(doc.journal, {
    type: 'add_line',
    message: (ligne.articleId ? 'Pièce ajoutée depuis GDERPI : ' : 'Pièce ajoutée : ') + ligne.libelle,
    ligneId: ligne.ligneId
  });
  return persistMachineLines(db, doc);
}

module.exports = addMachineLigne;
