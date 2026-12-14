const assert = require('assert');

function fake(attrs) {
  const a = Object.assign({}, attrs || {});
  return {
    tagName: 'BUTTON',
    getAttribute(k) { return a[k] == null ? '' : a[k]; },
    setAttribute(k, v) { a[k] = String(v); },
    removeAttribute(k) { delete a[k]; }
  };
}

async function run() {
  const {
    isLinkable,
    pagesOf,
    readLink,
    applyLink,
    viewOfPage,
    LINK_KINDS
  } = await import('./htmlButtonLink.js');

  assert.equal(LINK_KINDS.find((k) => k.id === 'create').label.indexOf('Enregistrer') >= 0, true);

  assert.equal(isLinkable({ tagName: 'BUTTON' }), true);
  assert.equal(isLinkable({ tagName: 'DIV' }), false);
  assert.equal(isLinkable({
    tagName: 'BUTTON',
    getAttribute(k) { return k === 'data-viz-nav' ? 'item' : ''; }
  }), false);
  assert.equal(pagesOf([]).length, 3);
  assert.equal(viewOfPage(null, 'creer'), 'create');

  const extra = pagesOf([{ id: 'stats', label: 'Stats', view: 'list' }]);
  assert.equal(extra[0].id, 'stats');

  const open = fake({
    'data-viz-nav': 'page',
    'data-viz-page': 'creer',
    'data-viz-view': 'create'
  });
  const openSpec = readLink(open);
  assert.equal(openSpec.kind, 'page');
  assert.equal(openSpec.page, 'creer');

  const list = fake({ 'data-viz-nav': 'list' });
  assert.equal(readLink(list).page, 'accueil');

  const crud = fake({ 'data-viz-crud': 'create' });
  assert.equal(readLink(crud).kind, 'create');

  const btn = fake();
  applyLink(btn, { kind: 'page', page: 'creer' }, null);
  assert.equal(btn.getAttribute('data-viz-nav'), 'page');
  assert.equal(btn.getAttribute('data-viz-page'), 'creer');
  assert.equal(btn.getAttribute('data-viz-view'), 'create');
  assert.equal(btn.getAttribute('data-viz-crud'), '');

  applyLink(btn, { kind: 'create', thenPage: 'focus' }, null);
  assert.equal(btn.getAttribute('data-viz-crud'), 'create');
  assert.equal(btn.getAttribute('data-viz-then-page'), 'focus');
  assert.equal(btn.getAttribute('data-viz-nav'), '');

  applyLink(btn, { kind: '' }, null);
  assert.equal(btn.getAttribute('data-viz-page'), '');
  assert.equal(btn.getAttribute('data-viz-crud'), '');

  console.log('htmlButtonLink.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
