/**
 * FICHIER : modules/affaire/backend/controllers/respond.js
 * RÔLE : Réponses JSON du module Affaire.
 */

function ok(res, data) {
  res.json({ success: true, data: data });
}

function fail(res, error) {
  const status = error && error.status >= 400 && error.status < 600 ? error.status : 500;
  if (status >= 500) console.error('Affaire:', error);
  res.status(status).json({ success: false, message: (error && error.message) || 'Erreur' });
}

module.exports = { ok, fail };
