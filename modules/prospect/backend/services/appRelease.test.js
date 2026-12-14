const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readRelease, publicRelease } = require('./appRelease');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relation-release-'));

fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({
  versionCode: 4,
  versionName: '0.4.0',
  notes: 'Suivi des dossiers.'
}));
fs.writeFileSync(path.join(dir, 'relation.apk'), 'apk');

const release = readRelease(dir);
assert.equal(release.versionCode, 4);
assert.equal(release.versionName, '0.4.0');
assert.equal(release.ready, true);
assert.equal(publicRelease(release).notes, 'Suivi des dossiers.');

fs.unlinkSync(path.join(dir, 'relation.apk'));
assert.equal(readRelease(dir).ready, false);

fs.writeFileSync(path.join(dir, 'version.json'), '{"versionCode":"non"}');
assert.throws(() => readRelease(dir), (error) => error.status === 500);

console.log('appRelease ok');
