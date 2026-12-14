/**
 * FICHIER : modules/gderpi/backend/middleware/createGderpiPlanUpload.js
 * RÔLE : Upload multer d'un plan article (PDF, DWG, DXF).
 */

const path = require('path');
const multer = require('multer');

const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED_EXT = new Set(['.pdf', '.dwg', '.dxf']);

function createGderpiPlanUpload() {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (ALLOWED_EXT.has(ext)) cb(null, true);
      else cb(new Error('Format non supporté (PDF, DWG ou DXF).'));
    }
  });
}

module.exports = { createGderpiPlanUpload, MAX_BYTES, ALLOWED_EXT };
