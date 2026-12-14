const assert = require('assert');

async function run() {
  const {
    pageContractVars,
    slotsFromHtml,
    slotsFromCollections,
    collectionFieldKey,
    applyVarToEl,
    isTextTarget,
    boundSlotOf,
    slugify
  } = await import('./htmlPageVars.js');

  assert.equal(slugify('Clients VIP'), 'clients-vip');
  assert.equal(collectionFieldKey('clients', { name: 'nom' }), 'clients.nom');
  assert.deepEqual(slotsFromHtml('<h1>{{page_title}}</h1>{{cards_html}}{{clients.nom}}'), [
    'page_title', 'cards_html', 'clients.nom'
  ]);

  const cols = slotsFromCollections([{
    alias: 'clients',
    collection: { _id: 'c1', name: 'Clients', fields: [{ name: 'nom', label: 'Nom', type: 'text' }, { name: 'ville', type: 'Image' }] }
  }]);
  assert.equal(cols[0].key, 'clients.name');
  assert.equal(cols[0].meta, 'name');
  assert.equal(cols[1].key, 'clients.items');
  assert.equal(cols[2].key, 'clients.nom');
  assert.equal(cols[2].typeLabel, 'Texte');
  assert.equal(cols[3].key, 'clients.ville');
  assert.equal(cols[3].typeLabel, 'Image');

  const vars = pageContractVars({
    prod: { fields: ['page_title', 'data_html'], map: [{ key: 'title', label: 'Titre' }] },
    html: '<div>{{page_title}}</div>{{extra}}',
    collections: [{ alias: 'clients', collection: { fields: [{ name: 'nom', label: 'Nom', type: 'text' }] } }]
  });
  const keys = vars.map((v) => v.key);
  assert.ok(keys.indexOf('page_title') >= 0);
  assert.ok(keys.indexOf('zone_title') >= 0);
  assert.ok(keys.indexOf('kicker') < 0, 'pas les textes d’un autre gabarit');
  assert.ok(keys.indexOf('data_html') >= 0);
  assert.ok(keys.indexOf('title') >= 0);
  assert.ok(keys.indexOf('extra') >= 0);
  assert.ok(keys.indexOf('clients.name') >= 0);
  assert.ok(keys.indexOf('clients.items') >= 0);
  assert.ok(keys.indexOf('clients.nom') >= 0);

  const span = {
    tagName: 'SPAN',
    className: 'wys-slot',
    attrs: { 'data-slot': 'page_title' },
    classList: { add() {} },
    getAttribute(k) { return this.attrs[k]; },
    setAttribute(k, v) { this.attrs[k] = v; },
    textContent: 'Titre de la page'
  };
  assert.equal(boundSlotOf(span), 'page_title');
  assert.equal(applyVarToEl(span, 'name', 'Alpha'), 'replace');
  assert.equal(span.attrs['data-slot'], 'name');
  assert.equal(span.textContent, 'Alpha');

  const brand = { tagName: 'DIV', className: 'viz-brand', innerHTML: 'x', querySelector() { return null; } };
  assert.equal(isTextTarget(brand), true);
  assert.equal(applyVarToEl(brand, 'page_title', 'App'), 'replace');
  assert.ok(brand.innerHTML.indexOf('data-slot="page_title"') >= 0);

  const section = { tagName: 'SECTION', className: 'pw-section' };
  assert.equal(isTextTarget(section), false);
  assert.equal(applyVarToEl(section, 'page_title'), 'insert');
  console.log('htmlPageVars.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
