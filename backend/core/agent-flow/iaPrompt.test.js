const assert = require('assert');
const { fillMissingIaPrompt, leftoverTokens, unfilledTokens } = require('./iaPrompt');

const config = { templateSlug: 'prompt-intention', outputHint: '' };
const empty = fillMissingIaPrompt({
  interpolateCompose: (chunk) => String(chunk || '')
}, '', config, {});
assert.ok(empty.indexOf('Classe CHAQUE message') >= 0, 'gabarit prompt-intention repris');
assert.ok(empty.indexOf('{{#donnees') >= 0, 'boucle messages conservée');

const kept = fillMissingIaPrompt({
  interpolateCompose: (chunk) => String(chunk || '')
}, 'Consigne déjà là', config, {});
assert.equal(kept, 'Consigne déjà là');

assert.deepEqual(leftoverTokens('Sujet : {{subject}}\n{{ text }}\n{{subject}}'), ['subject', 'text']);
assert.deepEqual(leftoverTokens('rien à remplir'), []);

const tpl = 'Sujet : {{subject}}\nTexte :\n{{text}}';
assert.deepEqual(unfilledTokens(tpl, 'Sujet : \nTexte :\n'), ['subject', 'text']);
assert.deepEqual(unfilledTokens(tpl, tpl), ['subject', 'text']);
assert.deepEqual(unfilledTokens(tpl, 'Sujet : RE: compte\nTexte :\nBonjour'), []);

console.log('iaPrompt.test.js ok');
