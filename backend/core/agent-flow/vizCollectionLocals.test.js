const assert = require('assert');
const { collectionAliasOf, contentLocals, pageTitleOf } = require('./vizCollectionLocals');

assert.equal(collectionAliasOf({ map: { collection: 'clients.items' } }, {}), 'clients');
assert.equal(collectionAliasOf({ collectionSourceSlug: 'logos' }, {}), 'logos');
assert.equal(collectionAliasOf({}, { collectionNamespace: 'agent-elements' }), 'agent-elements');

{
  const locals = contentLocals(
    { page_title: 'Mon app', zone_title: 'Clients', collection_name: 'Clients' },
    { map: { collection: 'clients' }, modelName: 'Clients' },
    {
      itemsHtml: '<div>liste</div>',
      items: [{ nom: 'Ada', ville: 'Paris', name: 'Ada' }]
    }
  );
  assert.equal(locals.page_title, 'Mon app');
  assert.equal(locals.zone_title, 'Clients');
  assert.equal(locals['clients.name'], 'Clients');
  assert.equal(locals['clients.items'], '<div>liste</div>');
  assert.equal(locals['clients.nom'], 'Ada');
  assert.equal(locals['clients.ville'], 'Paris');
  assert.ok(locals['clients.name'] !== 'Ada', 'collection.name n’est pas le champ name de l’item');
}

{
  const locals = contentLocals(
    {},
    { modelName: 'Éléments' },
    { itemsHtml: '', items: [] }
  );
  assert.equal(locals.page_title, 'Éléments', 'sans titre de page, le trou {{page_title}} de la zone reprend le nom de collection');
  assert.equal(locals.zone_title, 'Éléments');
  assert.equal(locals['collection.name'], 'Éléments');
}

assert.equal(
  pageTitleOf({ page_title: 'CRM' }, {}, { previous: { modelName: 'Éléments' } }, { name: 'Page' }),
  'CRM'
);
assert.equal(
  pageTitleOf({}, {}, { previous: { modelName: 'Éléments', title: 'Mon app' } }, null),
  'Mon app',
  'le nom de collection ne devient pas le titre de page'
);

console.log('vizCollectionLocals.test.js ok');
