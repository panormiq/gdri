/**
 * FICHIER : modules/voice/backend/services/paths.js
 * RÔLE : Dossiers audio du module, hors accès HTTP direct.
 */

const fs = require('fs');
const path = require('path');

const DATA_ROOT = path.resolve(__dirname, '../../data');

function entrepriseDir(entrepriseId) {
  const safe = String(entrepriseId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safe) throw new Error('Entreprise invalide');
  return path.join(DATA_ROOT, safe);
}

function audioDir(entrepriseId, bucket) {
  const name = bucket === 'speakers' ? 'speakers' : 'notes';
  const dir = path.join(entrepriseDir(entrepriseId), name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function resolveStored(entrepriseId, relativePath) {
  const root = entrepriseDir(entrepriseId);
  const abs = path.resolve(root, String(relativePath || ''));
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error('Chemin audio refusé');
  }
  return abs;
}

module.exports = { DATA_ROOT, audioDir, resolveStored, entrepriseDir };
