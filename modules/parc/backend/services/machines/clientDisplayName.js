/**
 * FICHIER : modules/parc/backend/services/machines/clientDisplayName.js
 * RÔLE : Nom affichable d'un client GDERPI. Parc ne recopie pas le client.
 */

const toClientSummaryEntry = require('../../../../gderpi/backend/services/clients/toClientSummaryEntry');

const COLLECTION = 'gderpi_clients';

async function clientDisplayName(db, entrepriseId, clientId) {
  const id = String(clientId || '').trim();
  if (!id) return '';
  const doc = await db.collection(COLLECTION).findOne({
    entrepriseId: String(entrepriseId),
    clientId: id
  });
  const entry = toClientSummaryEntry(doc);
  return entry?.displayName || '';
}

module.exports = clientDisplayName;
