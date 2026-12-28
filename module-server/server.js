/**
 * Serveur de modules GDRI.
 * Catalogue, licences signees, telechargement sous licence.
 * Dev : meme machine que le TEST, port 3002.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });

const fs = require('fs');
const express = require('express');
const archiver = require('archiver');
const { ensureLicenseKeys, PUBLIC_PATH } = require('./lib/keys');
const { listCatalog, moduleDir, NAME_RE } = require('./lib/catalog');
const {
  findInstall,
  isLicenseActive,
  isModuleAllowed,
  createLicenseToken
} = require('./lib/licenses');

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || '127.0.0.1';
const MODULES_SOURCE = path.resolve(process.env.MODULES_SOURCE || path.join(__dirname, '..', '..', 'prog'));
const LICENSE_TTL_HOURS = Number(process.env.LICENSE_TTL_HOURS || 24);

const keys = ensureLicenseKeys();
const app = express();
app.use(express.json());

function readInstallKey(req) {
  return String(req.headers['x-install-key'] || req.body?.installKey || req.query.installKey || '').trim();
}

function requireInstall(req, res) {
  const install = findInstall(readInstallKey(req));
  if (!install) {
    res.status(401).json({ success: false, message: 'Cle d installation invalide.' });
    return null;
  }
  return install;
}

app.get('/api/health', (req, res) => {
  const catalog = listCatalog(MODULES_SOURCE);
  res.json({
    status: 'ok',
    modules: catalog.length,
    source: MODULES_SOURCE
  });
});

app.get('/api/public-key', (req, res) => {
  res.type('text/plain').send(fs.readFileSync(PUBLIC_PATH, 'utf8'));
});

app.post('/api/license/check', (req, res) => {
  const install = requireInstall(req, res);
  if (!install) return;
  const catalogNames = listCatalog(MODULES_SOURCE).map((item) => item.name);
  const signed = createLicenseToken(install, catalogNames, keys.privateKey, LICENSE_TTL_HOURS);
  res.json({
    success: true,
    token: signed.token,
    license: signed.payload
  });
});

app.get('/api/catalog', (req, res) => {
  const install = requireInstall(req, res);
  if (!install) return;
  const catalog = listCatalog(MODULES_SOURCE);
  const names = catalog.map((item) => item.name);
  res.json({
    success: true,
    licenseActive: isLicenseActive(install),
    modules: catalog.map((item) => ({
      ...item,
      licensed: isModuleAllowed(install, item.name, names)
    }))
  });
});

app.get('/api/modules/:name/package', (req, res) => {
  const install = requireInstall(req, res);
  if (!install) return;

  const name = String(req.params.name || '').trim();
  if (!NAME_RE.test(name)) {
    return res.status(400).json({ success: false, message: 'Nom de module invalide.' });
  }

  const catalog = listCatalog(MODULES_SOURCE);
  const names = catalog.map((item) => item.name);
  if (!isModuleAllowed(install, name, names)) {
    return res.status(403).json({ success: false, message: 'Module non autorise par la licence.' });
  }

  const dir = moduleDir(MODULES_SOURCE, name);
  if (!dir) {
    return res.status(404).json({ success: false, message: 'Module introuvable.' });
  }

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="' + name + '.zip"');
  const archive = archiver('zip', { zlib: { level: 9 } });
  archive.on('error', (err) => {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: err.message });
    } else {
      res.end();
    }
  });
  archive.pipe(res);
  archive.directory(dir, name);
  archive.finalize();
});

app.listen(PORT, HOST, () => {
  console.log('Serveur de modules GDRI sur http://' + HOST + ':' + PORT);
  console.log('Source modules : ' + MODULES_SOURCE);
});
