const fs = require('fs');
const path = require('path');
const { generateKeyPairSync } = require('crypto');

const KEYS_DIR = path.join(__dirname, '..', 'keys');
const PRIVATE_PATH = path.join(KEYS_DIR, 'license-private.pem');
const PUBLIC_PATH = path.join(KEYS_DIR, 'license-public.pem');

function ensureLicenseKeys() {
  if (!fs.existsSync(KEYS_DIR)) fs.mkdirSync(KEYS_DIR, { recursive: true });
  if (fs.existsSync(PRIVATE_PATH) && fs.existsSync(PUBLIC_PATH)) {
    return {
      privateKey: fs.readFileSync(PRIVATE_PATH, 'utf8'),
      publicKey: fs.readFileSync(PUBLIC_PATH, 'utf8')
    };
  }

  const pair = generateKeyPairSync('ed25519');
  const privateKey = pair.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const publicKey = pair.publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(PRIVATE_PATH, privateKey, { mode: 0o600 });
  fs.writeFileSync(PUBLIC_PATH, publicKey);
  return { privateKey, publicKey };
}

module.exports = { ensureLicenseKeys, PUBLIC_PATH, PRIVATE_PATH };
