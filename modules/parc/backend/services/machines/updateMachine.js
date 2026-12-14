/**
 * FICHIER : modules/parc/backend/services/machines/updateMachine.js
 * RÔLE : Met à jour l'identité d'une machine. Ne touche pas aux lignes.
 */

const getMachineDoc = require('./getMachineDoc');
const normalizeMachine = require('./normalizeMachine');
const getMachineById = require('./getMachineById');

const COLLECTION = 'parc_machines';

async function updateMachine(db, entrepriseId, machineId, data) {
  const existing = await getMachineDoc(db, entrepriseId, machineId);
  if (!existing) throw new Error('Machine introuvable');
  const fields = normalizeMachine({ ...existing, ...(data || {}) });
  const set = {
    nom: fields.nom,
    marque: fields.marque,
    numeroSerie: fields.numeroSerie,
    lieu: fields.lieu,
    notes: fields.notes,
    updatedAt: new Date()
  };
  if (fields.clientId) set.clientId = fields.clientId;
  await db.collection(COLLECTION).updateOne(
    { entrepriseId: String(entrepriseId), machineId: existing.machineId },
    { $set: set }
  );
  return getMachineById(db, entrepriseId, existing.machineId);
}

module.exports = updateMachine;
