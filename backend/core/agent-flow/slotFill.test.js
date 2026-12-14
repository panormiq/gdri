const assert = require('assert');
const { valueAt, fillSlots } = require('./slotFill');

assert.equal(valueAt({ page_title: 'App' }, 'page_title'), 'App');
assert.equal(valueAt({ clients: { nom: 'Ada' } }, 'clients.nom'), 'Ada');
assert.equal(valueAt({ 'clients.nom': 'Ada' }, 'clients.nom'), 'Ada');
assert.equal(valueAt({}, 'clients.nom'), null);

assert.equal(
  fillSlots('<h1>{{page_title}}</h1><p>{{clients.nom}}</p>', {
    page_title: 'CRM',
    clients: { nom: 'Ada' }
  }),
  '<h1>CRM</h1><p>Ada</p>'
);
assert.equal(fillSlots('{{missing}}', {}), '');
console.log('slotFill.test.js ok');
