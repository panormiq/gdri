/**
 * FICHIER : modules/parc/backend/services/machines/toMachineEntry.js
 * RÔLE : Formate une machine pour l'API.
 *
 * ENTRÉES : doc Mongo, extras { clientName, lignes, summary }
 * SORTIES : machine API ou null
 *
 * DÉPEND DE : —
 * NE PAS : requêtes Mongo
 *
 * APPELÉ PAR : listMachines.js, getMachineById.js
 */

function iso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

function toLigne(line) {
  if (!line) return null;
  return {
    ligneId: line.ligneId,
    articleId: line.articleId || null,
    reference: line.reference || '',
    libelle: line.libelle || '',
    quantite: Number(line.quantite) || 0,
    remarque: line.remarque || '',
    article: line.article || null
  };
}

function toMachineEntry(doc, extras = {}) {
  if (!doc) return null;
  const lignes = Array.isArray(extras.lignes)
    ? extras.lignes
    : (Array.isArray(doc.lignes) ? doc.lignes : []);
  const summary = extras.summary === true;
  const journal = Array.isArray(doc.journal) ? doc.journal : [];
  return {
    machineId: doc.machineId,
    clientId: doc.clientId || '',
    clientName: extras.clientName || '',
    nom: doc.nom || '',
    marque: doc.marque || '',
    numeroSerie: doc.numeroSerie || '',
    lieu: doc.lieu || '',
    notes: doc.notes || '',
    modeleId: doc.modeleId || null,
    ligneCount: lignes.length,
    lignes: summary ? undefined : lignes.map(toLigne).filter(Boolean),
    journal: summary ? undefined : journal.slice(-40).reverse().map((entry) => ({
      at: iso(entry.at),
      type: entry.type || 'note',
      message: entry.message || '',
      ligneId: entry.ligneId || null
    })),
    createdAt: iso(doc.createdAt),
    updatedAt: iso(doc.updatedAt)
  };
}

module.exports = toMachineEntry;
