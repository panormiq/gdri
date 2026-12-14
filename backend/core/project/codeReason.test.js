/**
 * Le raisonnement sort au fil de l'eau. Le JSON ne s'affiche pas.
 * Fichier : backend/core/project/codeReason.test.js
 */

const assert = require('assert');
const { createReasonStream } = require('./codeReason');

const seen = [];
const stream = createReasonStream((piece) => seen.push(piece));
stream.push('Je pose ');
stream.push('la page.\n');
stream.push('<<<JSON>>>{"reply":"Fait."}');
assert.strictEqual(stream.finish(), 'Je pose la page.');
assert.strictEqual(seen.join(''), 'Je pose la page.\n');

const jsonOnly = createReasonStream((piece) => {
  throw new Error(piece);
});
jsonOnly.push('{"reply":"secret"}');
assert.strictEqual(jsonOnly.finish(), '');

const partial = [];
const held = createReasonStream((piece) => partial.push(piece));
held.push('Bon');
held.push('<<<JS');
assert.deepStrictEqual(partial, []);
held.push('ON>>>');
assert.deepStrictEqual(partial, ['Bon']);
assert.strictEqual(held.finish(), 'Bon');

console.log('codeReason.test.js ok');
