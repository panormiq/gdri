/**
 * FICHIER : modules/parc/backend/services/machines/createMachine.js
 * RÔLE : Crée une machine physique rattachée à un client GDERPI.
 */

const crypto = require('crypto');
const ensureMachineIndexes = require('./ensureMachineIndexes');
const normalizeMachine = require('./normalizeMachine');
const appendJournal = require('./appendJournal');
const getMachineById = require('./getMachineById');

const COLLECTION = 'parc_machines';

async function createMachine(db, entrepriseId, data) {
  await ensureMachineIndexes(db);
  const fields = normalizeMachine(data, { requireClient: true });
  const now = new Date();
  const machineId = crypto.randomUUID();
  const doc = {
    entrepriseId: String(entrepriseId),
    machineId,
    clientId: fields.clientId,
    nom: fields.nom,
    marque: fields.marque,
    numeroSerie: fields.numeroSerie,
    lieu: fields.lieu,
    notes: fields.notes,
    modeleId: null,
    lignes: [],
    journal: appendJournal([], {
      at: now,
      type: 'create',
      message: 'Machine « ' + fields.nom + ' » créée'
    }),
    createdAt: now,
    updatedAt: now
  };
  await db.collection(COLLECTION).insertOne(doc);
  return getMachineById(db, entrepriseId, machineId);
}

module.exports = createMachine;
