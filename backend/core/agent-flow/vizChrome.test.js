const assert = require('assert');
const {
  chromeOf,
  extraLocals,
  newItemTitle,
  noneLabel,
  unnamedItem,
  pluralLabel
} = require('./vizChrome');

assert.equal(newItemTitle({}), 'Nouvel élément');
assert.equal(newItemTitle({ item_name: 'élément' }), 'Nouvel élément');
assert.equal(newItemTitle({ item_name: 'client' }), 'Nouveau client');
assert.equal(newItemTitle({ item_name: 'article' }), 'Nouvel article');
assert.equal(newItemTitle({ new_item_title: 'Nouvelle fiche' }), 'Nouvelle fiche');
assert.equal(noneLabel({ item_name: 'client' }), 'Aucun client.');
assert.equal(unnamedItem({ item_name: 'dossier' }, 0), 'Dossier 1');
assert.equal(pluralLabel({ item_name_plural: 'Clients' }), 'Clients');

{
  const chrome = chromeOf(
    { label: 'CRM', varValues: { item_name: 'client' } },
    { previous: {} }
  );
  assert.equal(chrome.page_title, 'CRM');
  assert.equal(chrome.item_name, 'client');
}

{
  const chrome = chromeOf(
    { map: { title: 'name', item_name: 'champs.item_name' } },
    {
      previous: {
        title: 'Mon app',
        item_name: '',
        __ns: { champs: { title: 'Mon app', item_name: 'projet' } }
      }
    }
  );
  assert.equal(chrome.page_title, 'Mon app', 'map.title (champ de ligne) n’écrase pas le titre de page');
  assert.equal(chrome.item_name, 'projet');
}

{
  const chrome = extraLocals(
    { vars: [{ key: 'kicker', value: 'Liste' }] },
    { previous: { kicker: 'Agenda' } }
  );
  assert.equal(chrome.kicker, 'Agenda');
}

{
  const chrome = chromeOf(
    { modelName: 'Éléments' },
    { previous: {} }
  );
  assert.equal(chrome.page_title, '', 'le nom de collection n’est pas le titre de page');
  assert.equal(chrome.collection_name, 'Éléments');
  assert.equal(chrome.zone_title, 'Éléments');
}

console.log('vizChrome.test.js ok');
