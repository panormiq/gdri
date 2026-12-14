const assert = require('assert');

async function run() {
  const {
    HTML_INSERTS,
    INSERT_GROUPS,
    insertHtmlOf,
    isBlockInsert,
    isPageInsert,
    groupedInserts
  } = await import('./htmlInsert.js');
  assert.ok(HTML_INSERTS.find((x) => x.id === 'page'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'header'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'body'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'nav'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'footer'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'button'));
  assert.ok(HTML_INSERTS.find((x) => x.id === 'form'));
  assert.equal(HTML_INSERTS.find((x) => x.id === 'page').group, 'page');
  assert.equal(HTML_INSERTS.find((x) => x.id === 'page').crud, true);
  assert.equal(INSERT_GROUPS.find((g) => g.id === 'page').label, 'Structure');
  assert.ok(HTML_INSERTS.find((x) => x.id === 'item'));
  assert.ok(INSERT_GROUPS.find((g) => g.id === 'page'));
  assert.ok(insertHtmlOf('button').indexOf('viz-btn') >= 0);
  assert.ok(insertHtmlOf('form').indexOf('<form') >= 0);
  assert.ok(insertHtmlOf('field').indexOf('atelier-field') >= 0);
  assert.equal(insertHtmlOf('page'), '');
  assert.ok(!HTML_INSERTS.find((x) => x.id === 'calque'));
  assert.equal(insertHtmlOf('calque'), '');
  assert.equal(isBlockInsert('calque'), false);
  assert.ok(insertHtmlOf('button').indexOf('>Bouton<') >= 0);
  assert.ok(!HTML_INSERTS.find((x) => x.id === 'page-link'));
  assert.ok(!HTML_INSERTS.find((x) => x.id === 'btn-save'));
  assert.ok(insertHtmlOf('form').indexOf('data-viz-crud="create"') >= 0);
  assert.ok(insertHtmlOf('form').indexOf('Enregistrer') >= 0);
  assert.ok(insertHtmlOf('creer').indexOf('Enregistrer') >= 0);
  assert.ok(insertHtmlOf('fiche').indexOf('Sauver') >= 0);
  assert.equal(isBlockInsert('page'), false);
  assert.equal(isPageInsert('page'), true);
  assert.equal(isPageInsert('section'), false);
  assert.equal(isBlockInsert('fiche'), true);
  assert.equal(isBlockInsert('item'), true);
  assert.equal(isBlockInsert('header'), true);
  assert.equal(isBlockInsert('body'), true);
  assert.equal(isBlockInsert('nav'), true);
  assert.equal(isBlockInsert('footer'), true);
  assert.equal(isBlockInsert('button'), false);
  assert.ok(insertHtmlOf('fiche', { itemId: 'fiche-2' }).indexOf('data-crud-item="fiche-2"') >= 0);
  assert.ok(insertHtmlOf('item', { itemId: 'item-2' }).indexOf('data-crud-item="item-2"') >= 0);
  const plain = groupedInserts(false);
  const structure = (g) => (g.find((row) => row.id === 'page') || {}).items || [];
  assert.ok(structure(plain).find((i) => i.id === 'header'));
  assert.ok(structure(plain).find((i) => i.id === 'body'));
  assert.ok(structure(plain).find((i) => i.id === 'nav'));
  assert.ok(structure(plain).find((i) => i.id === 'footer'));
  assert.ok(insertHtmlOf('header').indexOf('<header') >= 0);
  assert.ok(insertHtmlOf('body').indexOf('<main') >= 0);
  assert.ok(insertHtmlOf('nav').indexOf('<nav') >= 0);
  assert.ok(insertHtmlOf('footer').indexOf('<footer') >= 0);
  assert.ok(!plain.find((g) => g.id === 'page').items.find((i) => i.id === 'page'));
  assert.ok(!plain.some((g) => g.items.some((i) => i.id === 'fiche')));
  const crud = groupedInserts(true);
  assert.ok(crud.find((g) => g.id === 'page').items.find((i) => i.id === 'page'));
  assert.ok(crud.find((g) => g.id === 'page').items.find((i) => i.id === 'section'));
  assert.ok(crud.find((g) => g.id === 'page').items.find((i) => i.id === 'item'));
  assert.ok(!crud.some((g) => g.items.some((i) => i.id === 'calque')));
  assert.ok(!crud.some((g) => g.items.some((i) => i.id === 'fiche')));
  assert.ok(!crud.some((g) => g.items.some((i) => i.id === 'creer')));
  assert.ok(!crud.some((g) => g.items.some((i) => i.id === 'hr')));
  assert.ok(crud.some((g) => g.items.some((i) => i.id === 'form')));
  assert.ok(crud.some((g) => g.items.some((i) => i.id === 'field')));
  assert.ok(insertHtmlOf('fiche').indexOf('Sauver') >= 0);
  console.log('htmlInsert.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
