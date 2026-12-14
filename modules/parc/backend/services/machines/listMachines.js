/**
 * FICHIER : modules/parc/backend/services/machines/listMachines.js
 * RÔLE : Liste les machines d'une entreprise, filtrables par client et texte.
 */

const ensureMachineIndexes = require('./ensureMachineIndexes');
const toMachineEntry = require('./toMachineEntry');
const clientDisplayNames = require('./clientDisplayNames');

const COLLECTION = 'parc_machines';

async function listMachines(db, entrepriseId, { clientId = '', search = '' } = {}) {
  await ensureMachineIndexes(db);
  const query = { entrepriseId: String(entrepriseId) };
  const client = String(clientId || '').trim();
  if (client) query.clientId = client;
  const docs = await db.collection(COLLECTION).find(query).sort({ updatedAt: -1 }).toArray();
  const names = await clientDisplayNames(db, entrepriseId, docs.map((doc) => doc.clientId));
  const q = String(search || '').trim().toLowerCase();
  let entries = docs.map((doc) => toMachineEntry(doc, {
    summary: true,
    clientName: names[doc.clientId] || ''
  })).filter(Boolean);
  if (q) {
    entries = entries.filter((machine) => {
      const hay = [machine.nom, machine.marque, machine.numeroSerie, machine.lieu, machine.clientName]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }
  return entries;
}

module.exports = listMachines;
