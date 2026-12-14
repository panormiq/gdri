/**
 * Un prompt libre ne reçoit pas le catalogue d'intentions.
 * Le prompt de détection d'intention, si.
 */
const assert = require('assert');
const { FlowExecutor } = require('./FlowExecutor');

const exec = Object.create(FlowExecutor.prototype);
const catalog = [{ id: 'projet', name: 'projet', definition: 'Un projet' }];

const plain = exec.injectIntentionCatalog('répond par bonjour', catalog);
assert.equal(plain, 'répond par bonjour');

const asked = exec.injectIntentionCatalog(
  'Classe chaque message dans la liste d’intentions.\n{{intentions}}',
  catalog
);
assert.ok(asked.indexOf('--- Intentions autorisées ---') >= 0);
assert.ok(asked.indexOf('projet') >= 0);

const jsonHint = [
  'répond par bonjour',
  '',
  'Réponds uniquement en JSON :',
  '- affichage (Contenu) : Bonjour'
].join('\n');
assert.equal(exec.injectIntentionCatalog(jsonHint, catalog), jsonHint);

console.log('intentionPrompt.test.js ok');
