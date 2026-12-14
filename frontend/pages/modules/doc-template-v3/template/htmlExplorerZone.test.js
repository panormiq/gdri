const assert = require('assert');

function el(tag, opts) {
  const attrs = (opts && opts.attrs) || {};
  const node = {
    tagName: String(tag).toUpperCase(),
    className: (opts && opts.className) || '',
    id: attrs.id || '',
    textContent: (opts && opts.text) || '',
    children: (opts && opts.children) || [],
    getAttribute(key) { return attrs[key] || null; }
  };
  return node;
}

async function run() {
  const {
    explorerLabel,
    explorerChildren,
    isListZone,
    hasListZone,
    zoneNameOf
  } = await import('./htmlOutline.js');
  const {
    explorerVariants,
    isListExplorerPage,
    activeVariantId,
    variantLabel,
    wrapPageVariants,
    zoneVariants,
    explorerPath
  } = await import('./htmlExplorerZone.js');

  const zone = el('section', {
    className: 'viz-zone viz-zone-data',
    attrs: { 'data-hook': 'data', 'data-zone': 'data' },
    children: [el('div', { className: 'viz-item viz-form-sheet', attrs: { 'data-crud-kind': 'fiche' }, children: [el('h2', { className: 'viz-item-title', text: 'Alpha' })] })]
  });
  assert.equal(zoneNameOf(zone), 'data');
  assert.equal(isListZone(zone), true);
  assert.equal(explorerLabel(zone, false), 'zone data');

  const page = el('article', {
    className: 'agent-viz-layout',
    children: [el('header', { className: 'viz-top' }), zone]
  });
  assert.equal(hasListZone(page), true);
  assert.equal(isListExplorerPage({ id: 'accueil' }), true);
  assert.equal(isListExplorerPage({ id: 'stats' }), false);
  assert.equal(wrapPageVariants(page, 0, { variants: [{ id: 'tabs' }] }), false);
  assert.equal(zoneVariants(zone, { variants: [{ id: 'tabs', label: 'Onglets' }, { id: 'cards', label: 'Cards' }] }).length, 0);
  const listOpts = {
    listExplorer: true,
    variants: [{ id: 'tabs', label: 'Onglets' }, { id: 'cards', label: 'Cards' }],
    activeVariant: 'tabs'
  };
  assert.equal(zoneVariants(zone, listOpts).length, 2);

  const item = explorerChildren(zone)[0];
  assert.equal(explorerPath(page, item, '0', listOpts), '0/1/v0/0');
  assert.equal(explorerPath(page, item, '0', { variants: listOpts.variants }), '0/1/0');
  assert.equal(variantLabel(listOpts.variants[0]), 'variante Onglets');
  assert.equal(activeVariantId({ variant: 'cards' }), 'cards');
  assert.equal(explorerVariants({ variant: 'tabs' }).length, 2);
  assert.equal(explorerVariants({ variant: 'tabs' }, { id: 'stats' }).length, 0);

  const extra = el('article', {
    className: 'agent-viz-layout',
    children: [zone]
  });
  assert.equal(wrapPageVariants(extra, 0, listOpts), false);
  assert.equal(explorerPath(extra, item, '0', { variants: listOpts.variants }), '0/0/0');

  const inner = el('article', {
    className: 'pw-page',
    attrs: { 'data-crud-kind': 'page' },
    children: [el('div', { className: 'viz-collection', attrs: { 'data-viz-widget': 'tabs' } })]
  });
  assert.equal(hasListZone(inner), false);
  assert.equal(wrapPageVariants(inner, 0, listOpts), true);
  assert.equal(wrapPageVariants(inner, 0, { variants: listOpts.variants }), false);
  assert.equal(explorerPath(inner, explorerChildren(inner)[0], '0', listOpts), '0/z/v0/0');
  console.log('htmlExplorerZone.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
