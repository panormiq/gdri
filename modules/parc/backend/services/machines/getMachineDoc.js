/**
 * FICHIER : modules/parc/backend/services/machines/getMachineDoc.js
 * RÔLE : Charge le document Mongo d'une machine.
 *
 * ENTRÉES : db, entrepriseId, machineId
 * SORTIES : document ou null
 *
 * DÉPEND DE : —
 * NE PAS : formatage API
 *
 * APPELÉ PAR : services machines
 */

const COLLECTION = 'parc_machines';

async function getMachineDoc(db, entrepriseId, machineId) {
  const id = String(machineId || '').trim();
  if (!id) return null;
  return db.collection(COLLECTION).findOne({
    entrepriseId: String(entrepriseId),
    machineId: id
  });
}

module.exports = getMachineDoc;
