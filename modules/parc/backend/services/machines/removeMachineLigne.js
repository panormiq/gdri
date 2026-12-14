/**
 * FICHIER : modules/parc/backend/services/machines/removeMachineLigne.js
 * RÔLE : Retire une pièce de la liste de la machine.
 */

const getMachineDoc = require('./getMachineDoc');
const appendJournal = require('./appendJournal');
const persistMachineLines = require('./persistMachineLines');

async function removeMachineLigne(db, entrepriseId, machineId, ligneId) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) throw new Error('Machine introuvable');
  const id = String(ligneId || '').trim();
  const lignes = Array.isArray(doc.lignes) ? doc.lignes : [];
  const current = lignes.find((line) => line.ligneId === id);
  if (!current) throw new Error('Ligne introuvable');
  doc.lignes = lignes.filter((line) => line.ligneId !== id);
  doc.journal = appendJournal(doc.journal, {
    type: 'remove_line',
    message: 'Pièce retirée : ' + (current.libelle || current.reference || id),
    ligneId: id
  });
  return persistMachineLines(db, doc);
}

module.exports = removeMachineLigne;
