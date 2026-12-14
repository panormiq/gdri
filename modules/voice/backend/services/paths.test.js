/**
 * FICHIER : modules/voice/backend/services/paths.test.js
 */

const assert = require('assert');
const { resolveStored } = require('./paths');

assert.throws(function () {
  resolveStored('ent1', '../secret.txt');
}, /refusé/);

assert.throws(function () {
  resolveStored('', 'notes/a.webm');
}, /invalide/);

const kept = resolveStored('ent1', 'notes/memo.webm');
assert.ok(kept.endsWith('notes' + require('path').sep + 'memo.webm'));

console.log('paths.test.js ok');
