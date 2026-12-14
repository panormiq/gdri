/**
 * FICHIER : modules/prospect/backend/services/appRelease.js
 * RÔLE : Lit la version publiée de l'app Relation et le fichier APK à installer.
 */

const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '../../../../apps/relation-tel/dist');

function readRelease(dir) {
  const root = dir || DIST;
  const versionFile = path.join(root, 'version.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
  } catch (error) {
    const missing = new Error('Aucune version publiée.');
    missing.status = 404;
    throw missing;
  }
  const versionCode = Number(raw.versionCode);
  if (!Number.isInteger(versionCode) || versionCode < 1) {
    const invalid = new Error('Version publiée invalide.');
    invalid.status = 500;
    throw invalid;
  }
  const apk = path.join(root, 'relation.apk');
  return {
    versionCode: versionCode,
    versionName: String(raw.versionName || versionCode).slice(0, 40),
    notes: String(raw.notes || '').trim().slice(0, 500),
    ready: fs.existsSync(apk) && fs.statSync(apk).isFile(),
    apk: apk
  };
}

function publicRelease(release) {
  return {
    versionCode: release.versionCode,
    versionName: release.versionName,
    notes: release.notes,
    ready: release.ready === true
  };
}

module.exports = { readRelease, publicRelease, DIST };
