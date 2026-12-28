const fs = require('fs');
const path = require('path');
const { sign } = require('crypto');

const LICENSES_PATH = path.join(__dirname, '..', 'data', 'licenses.json');
const EXAMPLE_PATH = path.join(__dirname, '..', 'data', 'licenses.example.json');
const INTEGRATED_MODULES = ['ia', 'mail', 'prompt'];

function ensureLicensesFile() {
  const dir = path.dirname(LICENSES_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(LICENSES_PATH)) {
    fs.copyFileSync(EXAMPLE_PATH, LICENSES_PATH);
  }
}

function readLicenses() {
  ensureLicensesFile();
  return JSON.parse(fs.readFileSync(LICENSES_PATH, 'utf8'));
}

function findInstall(installKey) {
  const key = String(installKey || '').trim();
  if (!key) return null;
  const data = readLicenses();
  return (data.installs || []).find((item) => item.installKey === key) || null;
}

function isLicenseActive(install) {
  if (!install || install.status !== 'active') return false;
  if (!install.expiresAt) return true;
  return new Date(install.expiresAt).getTime() > Date.now();
}

function allowedModulesFor(install, catalogNames) {
  const allowed = new Set(INTEGRATED_MODULES);
  if (!isLicenseActive(install)) return Array.from(allowed);
  const listed = Array.isArray(install.modules) ? install.modules : [];
  if (listed.includes('*')) {
    catalogNames.forEach((name) => allowed.add(name));
  } else {
    listed.forEach((name) => allowed.add(String(name)));
  }
  return Array.from(allowed).sort();
}

function isModuleAllowed(install, moduleName, catalogNames) {
  return allowedModulesFor(install, catalogNames).includes(moduleName);
}

function toBase64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function createLicenseToken(install, catalogNames, privateKey, ttlHours) {
  const now = new Date();
  const ttlMs = Math.max(1, Number(ttlHours) || 24) * 60 * 60 * 1000;
  const licenseExpiry = install.expiresAt ? new Date(install.expiresAt).getTime() : null;
  const tokenExpiryMs = licenseExpiry == null ? now.getTime() + ttlMs : Math.min(now.getTime() + ttlMs, licenseExpiry);
  const tokenExpiry = new Date(tokenExpiryMs);

  const payload = {
    installId: install.installId,
    plan: install.plan || 'custom',
    status: isLicenseActive(install) ? 'active' : 'inactive',
    modules: allowedModulesFor(install, catalogNames),
    issuedAt: now.toISOString(),
    expiresAt: tokenExpiry.toISOString()
  };

  const body = toBase64Url(JSON.stringify(payload));
  const signature = sign(null, Buffer.from(body), privateKey).toString('base64url');
  return { token: body + '.' + signature, payload };
}

module.exports = {
  INTEGRATED_MODULES,
  findInstall,
  isLicenseActive,
  allowedModulesFor,
  isModuleAllowed,
  createLicenseToken
};
