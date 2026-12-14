/**
 * FICHIER : modules/affaire/backend/services/uploadDir.js
 * RÔLE : Dossier disque des pièces d'une affaire (hors accès web direct).
 */

const path = require('path');

const UPLOAD_ROOT = path.join(__dirname, '../uploads');

function dossierDir(entrepriseId, dossierId) {
  return path.join(UPLOAD_ROOT, String(entrepriseId), String(dossierId));
}

module.exports = dossierDir;
module.exports.UPLOAD_ROOT = UPLOAD_ROOT;
