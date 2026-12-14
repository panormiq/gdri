/**
 * FICHIER : modules/parc/backend/services/machines/clientDisplayNames.js
 * RÔLE : Noms affichables de plusieurs clients GDERPI, indexés par clientId.
 */

const toClientSummaryEntry = require('../../../../gderpi/backend/services/clients/toClientSummaryEntry');

const COLLECTION = 'gderpi_clients';

async function clientDisplayNames(db, entrepriseId, clientIds) {
  const ids = [...new Set((clientIds || []).map((id) => String(id || '').trim()).filter(Boolean))];
  const names = {};
  if (!ids.length) return names;
  const docs = await db.collection(COLLECTION).find({
    entrepriseId: String(entrepriseId),
    clientId: { $in: ids }
  }).toArray();
  docs.forEach((doc) => {
    const entry = toClientSummaryEntry(doc);
    if (entry?.clientId) names[entry.clientId] = entry.displayName || '';
  });
  return names;
}

module.exports = clientDisplayNames;
