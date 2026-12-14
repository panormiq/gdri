/**
 * FICHIER : modules/parc/backend/services/machines/normalizeMachine.js
 * RÔLE : Normalise l'identité d'une machine physique. Le modèle reste vide.
 *
 * ENTRÉES : raw, { requireClient }
 * SORTIES : champs identité
 *
 * DÉPEND DE : —
 * NE PAS : lignes, journal, persistance
 *
 * APPELÉ PAR : createMachine.js, updateMachine.js
 */

function normalizeMachine(raw, options = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const nom = String(source.nom || '').trim();
  const clientId = String(source.clientId || '').trim();
  if (options.requireClient && !clientId) throw new Error('Client requis');
  if (!nom) throw new Error('Nom de la machine requis');
  const fields = {
    nom,
    marque: String(source.marque || '').trim(),
    numeroSerie: String(source.numeroSerie || '').trim(),
    lieu: String(source.lieu || '').trim(),
    notes: String(source.notes || '').trim()
  };
  if (options.requireClient || Object.prototype.hasOwnProperty.call(source, 'clientId')) {
    fields.clientId = clientId;
  }
  return fields;
}

module.exports = normalizeMachine;
