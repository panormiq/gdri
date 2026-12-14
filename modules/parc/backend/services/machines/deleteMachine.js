/**
 * FICHIER : modules/parc/backend/services/machines/deleteMachine.js
 * RÔLE : Supprime une machine et sa liste de pièces.
 */

const getMachineDoc = require('./getMachineDoc');

const COLLECTION = 'parc_machines';

async function deleteMachine(db, entrepriseId, machineId) {
  const existing = await getMachineDoc(db, entrepriseId, machineId);
  if (!existing) return false;
  const result = await db.collection(COLLECTION).deleteOne({
    entrepriseId: String(entrepriseId),
    machineId: existing.machineId
  });
  return result.deletedCount === 1;
}

module.exports = deleteMachine;
