/**
 * FICHIER : modules/affaire/backend/services/input.js
 * RÔLE : Texte borné et erreur métier avec statut HTTP.
 */

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status || 400;
  throw error;
}

module.exports = { text, fail };
