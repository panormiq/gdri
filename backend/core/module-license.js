/**
 * Controle des licences modules aupres du serveur de modules.
 * Si GDRI_MODULE_SERVER_URL n'est pas defini, le controle est ignore.
 */

const fs = require('fs');
const path = require('path');
const { verify } = require('crypto');
const moduleRegistry = require('./module-registry');

const INTEGRATED_MODULES = new Set(['ia', 'mail', 'prompt']);
const CACHE_PATH = path.join(__dirname, '..', 'storage', 'module-license-cache.json');

let allowedModules = null;
let lastLicense = null;

function isLicenseCheckEnabled() {
  return Boolean(String(process.env.GDRI_MODULE_SERVER_URL || '').trim());
}

function isModuleLicensed(name) {
  if (!isLicenseCheckEnabled() || allowedModules == null) return true;
  if (INTEGRATED_MODULES.has(name)) return true;
  return allowedModules.has(name);
}

function readPublicKey() {
  if (process.env.GDRI_LICENSE_PUBLIC_KEY) {
    return process.env.GDRI_LICENSE_PUBLIC_KEY.replace(/\\n/g, '\n');
  }
  const keyPath = process.env.GDRI_LICENSE_PUBLIC_KEY_FILE
    || path.join(__dirname, '..', '..', 'module-server', 'keys', 'license-public.pem');
  if (fs.existsSync(keyPath)) return fs.readFileSync(keyPath, 'utf8');
  throw new Error('Cle publique de licence introuvable.');
}

function verifyToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) throw new Error('Jeton de licence invalide.');
  const [body, signature] = parts;
  const ok = verify(null, Buffer.from(body), readPublicKey(), Buffer.from(signature, 'base64url'));
  if (!ok) throw new Error('Signature de licence invalide.');
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (!payload.expiresAt || new Date(payload.expiresAt).getTime() <= Date.now()) {
    throw new Error('Licence expiree.');
  }
  if (payload.status && payload.status !== 'active') {
    throw new Error('Licence inactive.');
  }
  return payload;
}

function readCache() {
  try {
    if (!fs.existsSync(CACHE_PATH)) return null;
    const cached = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    return verifyToken(cached.token);
  } catch (err) {
    return null;
  }
}

function writeCache(token) {
  const dir = path.dirname(CACHE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify({ token, savedAt: new Date().toISOString() }, null, 2));
}

async function fetchLicensePayload() {
  const base = String(process.env.GDRI_MODULE_SERVER_URL || '').replace(/\/$/, '');
  const installKey = String(process.env.GDRI_INSTALL_KEY || '').trim();
  if (!installKey) throw new Error('GDRI_INSTALL_KEY manquant.');

  const res = await fetch(base + '/api/license/check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Install-Key': installKey
    },
    body: JSON.stringify({ installKey })
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Controle de licence refuse.');
  }
  const payload = verifyToken(json.token);
  writeCache(json.token);
  return payload;
}

function applyLicenseToRegistry(payload) {
  const allowed = new Set([...(payload.modules || []), ...INTEGRATED_MODULES]);
  allowedModules = allowed;
  lastLicense = payload;
  for (const moduleInfo of moduleRegistry.getModules()) {
    const licensed = allowed.has(moduleInfo.name);
    if (!licensed) {
      moduleRegistry.setModuleEnabled(moduleInfo.name, false);
      console.log('🔒 Module sans licence, non charge : ' + moduleInfo.name);
    }
  }
}

async function applyModuleLicenses() {
  if (!isLicenseCheckEnabled()) {
    console.log('Licence modules : controle desactive (GDRI_MODULE_SERVER_URL absent).');
    allowedModules = null;
    return null;
  }

  try {
    const payload = await fetchLicensePayload();
    applyLicenseToRegistry(payload);
    console.log('Licence modules OK : ' + (payload.modules || []).join(', '));
    return payload;
  } catch (error) {
    const cached = readCache();
    if (cached) {
      console.warn('Serveur de modules injoignable, cache licence utilise : ' + error.message);
      applyLicenseToRegistry(cached);
      return cached;
    }
    console.error('Licence modules indisponible : ' + error.message);
    applyLicenseToRegistry({ modules: Array.from(INTEGRATED_MODULES), status: 'active', expiresAt: new Date(Date.now() + 60000).toISOString() });
    return lastLicense;
  }
}

function getLastLicense() {
  return lastLicense;
}

module.exports = {
  INTEGRATED_MODULES,
  isLicenseCheckEnabled,
  isModuleLicensed,
  applyModuleLicenses,
  getLastLicense
};
