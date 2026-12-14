/**
 * FICHIER : modules/affaire/backend/controllers/pieceController.js
 * RÔLE : Dépôt et téléchargement d'une pièce.
 */

const fs = require('fs');
const addPiece = require('../services/pieces/addPiece');
const readPieceFile = require('../services/pieces/readPieceFile');
const { ok, fail } = require('./respond');

async function add(req, res) {
  try {
    if (!req.file) {
      const error = new Error('Choisissez un fichier.');
      error.status = 400;
      throw error;
    }
    const created = await addPiece(
      req.entrepriseDb,
      req.entrepriseId,
      req.userId,
      req.params.id,
      req.body && req.body.kind,
      req.file,
      req.body && req.body.personneId,
      req.body && req.body.filtre,
      req.body && req.body.partie
    );
    ok(res, created);
  } catch (error) {
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      try { fs.unlinkSync(req.file.path); } catch (unlinkError) { /* temporaire déjà parti */ }
    }
    fail(res, error);
  }
}

async function download(req, res) {
  try {
    const file = await readPieceFile(req.entrepriseDb, req.params.id);
    res.setHeader('Content-Type', file.mimeType);
    res.download(file.path, file.filename);
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { add, download };
