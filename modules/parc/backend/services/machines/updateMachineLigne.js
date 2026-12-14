/**
 * FICHIER : modules/parc/backend/services/machines/updateMachineLigne.js
 * RÔLE : Modifie une ligne de pièce sans toucher à son article lié.
 */

const getMachineDoc = require('./getMachineDoc');
const applyLignePatch = require('./applyLignePatch');
const appendJournal = require('./appendJournal');
const persistMachineLines = require('./persistMachineLines');

async function updateMachineLigne(db, entrepriseId, machineId, ligneId, data) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) throw new Error('Machine introuvable');
  const id = String(ligneId || '').trim();
  const lignes = Array.isArray(doc.lignes) ? doc.lignes : [];
  const index = lignes.findIndex((line) => line.ligneId === id);
  if (index < 0) throw new Error('Ligne introuvable');
  const next = applyLignePatch(lignes[index], data);
  lignes[index] = next;
  doc.lignes = lignes;
  doc.journal = appendJournal(doc.journal, {
    type: 'update_line',
    message: 'Pièce modifiée : ' + next.libelle,
    ligneId: id
  });
  return persistMachineLines(db, doc);
}

module.exports = updateMachineLigne;
