/**
 * Lecture des fichiers de src/ pour l'afficheur : code, image ou page.
 * Fichier : backend/core/project/codeFile.js
 */

const fs = require('fs');
const path = require('path');
const { projectDir, srcDir, inside } = require('./codeAgent');

const MAX_BYTES = 12 * 1024 * 1024;

const TEXT_EXT = new Set(['.html', '.htm', '.css', '.js', '.json', '.md', '.txt', '.svg']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp']);
const PAGE_EXT = new Set(['.html', '.htm', '.pdf']);
const READ_EXT = new Set([...TEXT_EXT, ...IMAGE_EXT, ...PAGE_EXT]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.pdf': 'application/pdf'
};

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function safeRead(value) {
  const rel = String(value || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = rel.split('/');
  if (!rel || path.posix.isAbsolute(rel) || parts.some((part) => !part || part === '.' || part === '..')) {
    throw fail(400, 'Chemin refusé');
  }
  const ext = path.posix.extname(rel).toLowerCase();
  if (!READ_EXT.has(ext)) throw fail(400, 'Extension refusée');
  return rel;
}

function describe(rel) {
  const ext = path.posix.extname(rel).toLowerCase();
  let kind = 'code';
  if (PAGE_EXT.has(ext)) kind = 'page';
  else if (IMAGE_EXT.has(ext)) kind = 'image';
  return {
    kind,
    text: TEXT_EXT.has(ext),
    type: MIME[ext] || 'application/octet-stream'
  };
}

function openCodeFile(root, entrepriseId, projectId, rel) {
  const safe = safeRead(rel);
  const base = srcDir(projectDir(root, entrepriseId, projectId));
  const file = path.resolve(base, ...safe.split('/'));
  if (!inside(base, file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw fail(404, 'Fichier introuvable');
  }
  if (fs.statSync(file).size > MAX_BYTES) throw fail(413, 'Fichier trop grand');
  return { path: safe, file, ...describe(safe) };
}

function readText(root, entrepriseId, projectId, rel) {
  const opened = openCodeFile(root, entrepriseId, projectId, rel);
  if (!opened.text) throw fail(400, 'Ce fichier s\'affiche en aperçu');
  return fs.readFileSync(opened.file, 'utf8');
}

module.exports = {
  openCodeFile,
  readText,
  describe
};
