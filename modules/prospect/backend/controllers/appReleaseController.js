/**
 * FICHIER : modules/prospect/backend/controllers/appReleaseController.js
 * RÔLE : Annonce la version publiée et envoie l'APK à l'app déjà installée.
 */

const fs = require('fs');
const { readRelease, publicRelease } = require('../services/appRelease');

function fail(res, error, fallback) {
  res.status(error.status || 500).json({
    success: false,
    message: error.message || fallback
  });
}

function version(req, res) {
  try {
    res.json({ success: true, data: publicRelease(readRelease()) });
  } catch (error) {
    fail(res, error, 'Version indisponible.');
  }
}

function apk(req, res) {
  try {
    const release = readRelease();
    if (!release.ready) {
      res.status(404).json({ success: false, message: 'Fichier absent.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    const label = String(release.versionName || release.versionCode || '').replace(/[^0-9A-Za-z._-]/g, '');
    const apkName = label ? `relation-${label}.apk` : 'relation.apk';
    res.setHeader('Content-Disposition', `attachment; filename="${apkName}"`);
    res.setHeader('Content-Length', String(fs.statSync(release.apk).size));
    fs.createReadStream(release.apk).pipe(res);
  } catch (error) {
    if (!res.headersSent) fail(res, error, 'Fichier indisponible.');
  }
}

module.exports = { version, apk };
