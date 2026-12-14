/**
 * FICHIER : modules/parc/backend/services/machines/getMachineById.js
 * RÔLE : Retourne une machine avec ses lignes enrichies et son journal.
 */

const getMachineDoc = require('./getMachineDoc');
const toMachineEntry = require('./toMachineEntry');
const enrichMachineLines = require('./enrichMachineLines');
const clientDisplayName = require('./clientDisplayName');

async function getMachineById(db, entrepriseId, machineId) {
  const doc = await getMachineDoc(db, entrepriseId, machineId);
  if (!doc) return null;
  const [lignes, name] = await Promise.all([
    enrichMachineLines(db, entrepriseId, doc.lignes || []),
    clientDisplayName(db, entrepriseId, doc.clientId)
  ]);
  return toMachineEntry(doc, { clientName: name, lignes });
}

module.exports = getMachineById;
