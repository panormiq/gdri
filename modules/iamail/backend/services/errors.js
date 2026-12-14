/**
 * FICHIER : modules/iamail/backend/services/errors.js
 * RÔLE : Identifiants Mongo et erreurs HTTP du module IaMail.
 */

const { ObjectId } = require('mongodb');

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function oid(id) {
  const value = String(id || '').trim();
  if (!ObjectId.isValid(value)) throw fail(400, 'Identifiant invalide');
  return new ObjectId(value);
}

function pub(doc) {
  if (!doc) return null;
  const out = { ...doc, id: String(doc._id) };
  delete out._id;
  return out;
}

module.exports = { fail, oid, pub };
