/**
 * FICHIER : modules/voice/backend/services/noteText.test.js
 */

const assert = require('assert');
const { mergeSegments, transcriptFromSegments, parseSpeakerIds, defaultTitle } = require('./noteText');

const merged = mergeSegments([
  { start: 0, end: 1, text: ' Bonjour ', speakerId: 'a', speakerName: 'Claire' },
  { start: 1, end: 2, text: 'à tous', speakerId: 'a', speakerName: 'Claire' },
  { start: 2, end: 3, text: 'On valide', speakerId: 'b', speakerName: 'Marc' }
]);
assert.equal(merged.length, 2);
assert.equal(merged[0].text, 'Bonjour à tous');

const meeting = transcriptFromSegments([
  { text: 'On valide le devis', speakerId: 'a', speakerName: 'Claire' },
  { text: 'Je l\'envoie', speakerId: 'b', speakerName: 'Marc' }
], 'meeting');
assert.equal(meeting, 'Claire : On valide le devis\nMarc : Je l\'envoie');

const memo = transcriptFromSegments([
  { text: 'Rappeler le client' },
  { text: 'demain matin' }
], 'memo');
assert.equal(memo, 'Rappeler le client demain matin');

assert.deepEqual(parseSpeakerIds('["abc"," def "]'), ['abc', 'def']);
assert.deepEqual(parseSpeakerIds('a, b'), ['a', 'b']);
assert.deepEqual(parseSpeakerIds(''), []);
assert.ok(defaultTitle('memo').startsWith('Mémo du '));
assert.ok(defaultTitle('meeting').startsWith('Réunion du '));

console.log('noteText.test.js ok');
