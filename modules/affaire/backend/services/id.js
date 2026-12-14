/**
 * FICHIER : modules/affaire/backend/services/id.js
 * RÔLE : ObjectId Mongo strict (refuse une chaîne quelconque de 12 caractères).
 */

const { ObjectId } = require('mongodb');

function toId(value) {
  const raw = String(value || '');
  if (!ObjectId.isValid(raw)) return null;
  try {
    const id = new ObjectId(raw);
    if (String(id) !== raw) return null;
    return id;
  } catch (error) {
    return null;
  }
}

module.exports = { toId };
