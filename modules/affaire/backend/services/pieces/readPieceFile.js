/**
 * FICHIER : modules/affaire/backend/services/pieces/readPieceFile.js
 * RÔLE : Retrouve le fichier d'une pièce pour le téléchargement authentifié.
 */

const fs = require('fs');
const { fail } = require('../input');
const { toId } = require('../id');

async function readPieceFile(db, rawId) {
  const id = toId(rawId);
  if (!id) fail('Pièce introuvable.', 404);
  const row = await db.collection('affaire_pieces').findOne({ _id: id });
  if (!row || !row.storagePath || !fs.existsSync(row.storagePath)) fail('Pièce introuvable.', 404);
  return {
    path: row.storagePath,
    filename: row.filename || 'piece',
    mimeType: row.mimeType || 'application/octet-stream'
  };
}

module.exports = readPieceFile;
