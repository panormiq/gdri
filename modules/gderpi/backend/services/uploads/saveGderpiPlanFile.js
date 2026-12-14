/**
 * FICHIER : modules/gderpi/backend/services/uploads/saveGderpiPlanFile.js
 * RÔLE : Enregistre un plan article (PDF, DWG, DXF) sur disque.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const buildGderpiImageMediaPath = require('./buildGderpiImageMediaPath');

const SCOPE = 'article-plan';
const ALLOWED_EXT = new Set(['.pdf', '.dwg', '.dxf']);

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.dwg': 'application/acad',
  '.dxf': 'application/dxf'
};

function writeUploadedFile(file, targetPath) {
  if (file.buffer && Buffer.isBuffer(file.buffer)) {
    fs.writeFileSync(targetPath, file.buffer);
    return;
  }
  if (file.path && fs.existsSync(file.path)) {
    fs.copyFileSync(file.path, targetPath);
    try { fs.unlinkSync(file.path); } catch (_) { /* ignore */ }
    return;
  }
  throw new Error('Fichier upload invalide ou introuvable');
}

function saveGderpiPlanFile(entrepriseId, file) {
  if (!file) throw new Error('Fichier upload invalide');
  const ent = String(entrepriseId || '').trim();
  if (!ent) throw new Error('Entreprise non identifiée');

  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    throw new Error('Format non supporté (PDF, DWG ou DXF).');
  }

  const filename = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const uploadRoot = path.join(__dirname, '../../uploads');
  const targetDir = path.join(uploadRoot, ent, SCOPE);
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, filename);
  writeUploadedFile(file, targetPath);

  const mime = String(file.mimetype || '').toLowerCase();
  return {
    filename,
    scope: SCOPE,
    mediaPath: buildGderpiImageMediaPath(ent, SCOPE, filename),
    absolutePath: targetPath,
    mimeType: mime && mime !== 'application/octet-stream' ? mime : MIME_BY_EXT[ext],
    originalName: String(file.originalname || filename).trim(),
    sizeBytes: Number(file.size) || (file.buffer ? file.buffer.length : 0),
    format: ext.slice(1)
  };
}

module.exports = { saveGderpiPlanFile, SCOPE };
