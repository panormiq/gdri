/**
 * FICHIER : modules/parc/backend/services/machines/persistMachineLines.js
 * RÔLE : Enregistre lignes et journal, puis renvoie la machine formatée.
 */

const getMachineById = require('./getMachineById');

const COLLECTION = 'parc_machines';

async function persistMachineLines(db, doc) {
  const now = new Date();
  await db.collection(COLLECTION).updateOne(
    { entrepriseId: String(doc.entrepriseId), machineId: doc.machineId },
    { $set: { lignes: doc.lignes, journal: doc.journal, updatedAt: now } }
  );
  return getMachineById(db, doc.entrepriseId, doc.machineId);
}

module.exports = persistMachineLines;
