const assert = require('assert');
const { tableFromCompose } = require('./FamilyDispatch');
const { extractOutputError } = require('../runProgress');

{
  const bag = tableFromCompose({
    type: 'compose-result',
    success: true,
    mode: 'empty',
    prepared: true,
    result: null,
    prompt: '',
    rendered: '',
    zones: {}
  });
  assert.equal(bag.success, true);
  assert.equal(bag.mode, 'empty');
  assert.ok(!bag.error, 'une action vide ne doit pas échouer le run');
  assert.ok(!extractOutputError(bag));
  assert.ok(!Array.isArray(bag.items), 'ne pas écraser les items amont (collection CRUD)');
}

{
  const bag = tableFromCompose({
    type: 'compose-result',
    success: false,
    mode: 'empty',
    error: 'Aucun champ à interpoler dans l’action.',
    rendered: '',
    zones: {}
  });
  assert.equal(bag.success, true);
  assert.ok(!bag.error);
  assert.ok(!extractOutputError(bag));
}

{
  const bag = tableFromCompose({
    type: 'compose-result',
    mode: 'prompt',
    rendered: '',
    zones: { title: 'Clients' },
    title: 'Clients'
  });
  assert.equal(bag.success, true);
  assert.ok(!bag.error);
  assert.ok(bag.items && bag.items.length);
}

{
  const bag = tableFromCompose({
    type: 'compose-result',
    mode: 'prompt',
    prompt: 'Les vues à afficher',
    rendered: 'Les vues à afficher',
    zones: {}
  });
  assert.ok(!bag.response);
  assert.ok(!bag.debug || !bag.debug.response);
  assert.ok(!bag.items || !bag.items.length);
}

console.log('tableFromCompose.test.js ok');
