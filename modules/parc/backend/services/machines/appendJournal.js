/**
 * FICHIER : modules/parc/backend/services/machines/appendJournal.js
 * RÔLE : Ajoute une entrée au journal de la machine, plafonné à 80.
 *
 * ENTRÉES : journal[], entrée
 * SORTIES : journal[]
 *
 * DÉPEND DE : —
 * NE PAS : persistance
 *
 * APPELÉ PAR : services machines qui modifient la liste
 */

const MAX_JOURNAL = 80;

function appendJournal(journal, entry) {
  const list = Array.isArray(journal) ? journal.slice() : [];
  const source = entry && typeof entry === 'object' ? entry : {};
  list.push({
    at: source.at instanceof Date ? source.at : new Date(),
    type: String(source.type || 'note'),
    message: String(source.message || '').trim(),
    ligneId: source.ligneId ? String(source.ligneId) : null
  });
  if (list.length > MAX_JOURNAL) return list.slice(list.length - MAX_JOURNAL);
  return list;
}

module.exports = appendJournal;
