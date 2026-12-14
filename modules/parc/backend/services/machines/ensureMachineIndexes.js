/**
 * FICHIER : modules/parc/backend/services/machines/ensureMachineIndexes.js
 * RÔLE : Crée les index Mongo des machines Parc.
 */

const COLLECTION = 'parc_machines';

async function ensureMachineIndexes(db) {
  const col = db.collection(COLLECTION);
  await col.createIndex({ entrepriseId: 1, machineId: 1 }, { unique: true });
  await col.createIndex({ entrepriseId: 1, clientId: 1 });
}

module.exports = ensureMachineIndexes;
