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
    isOutlineChrome,
    childElements,
    outlineLabel,
    outlineNode,
    outlinePath,
    ancestorKeys,
    isOutlineOpen,
    explorerLabel,
    explorerChildren,
    explorerAnchor,
    isOutlineItem,
    isOutlinePage
  } = await import('./htmlOutline.js');
  assert.equal(isOutlineChrome(el('style')), true);
  assert.equal(isOutlineChrome(el('div', { className: 'wys-drag-handle' })), true);
  assert.equal(isOutlineChrome(el('span', { className: 'wys-layer-lab' })), true);
  assert.equal(isOutlineChrome(el('div', { className: 'viz-brand' })), false);

  const handle = el('button', { className: 'wys-drag-handle' });
  const brand = el('div', { className: 'viz-brand', children: [el('span', { attrs: { 'data-slot': 'page_title' }, text: 'Titre de la page' })] });
  const page = el('article', { className: 'agent-viz-layout wys-selected', children: [brand, handle] });
  const kids = childElements(page);
  assert.equal(kids.length, 1);
  assert.equal(outlineLabel(brand), 'div.viz-brand');
  assert.equal(outlineLabel(el('div', { className: 'wys-selected viz-card' })), 'div.viz-card');
  assert.equal(isOutlineChrome(el('div', { attrs: { id: 'wys-select-frame' } })), true);
  assert.equal(outlineLabel(kids[0].children[0]), 'span {{page_title}}');

  const tree = outlineNode(page);
  assert.equal(tree.tag, 'article');
  assert.equal(tree.label, 'article.agent-viz-layout');
  assert.equal(tree.children.length, 1);
  assert.equal(tree.children[0].children[0].slot, 'page_title');

  assert.equal(outlinePath(page, brand), '0/0');
  assert.deepEqual(ancestorKeys('accueil:0/1/2'), ['accueil:0', 'accueil:0/1', 'accueil:0/1/2']);
  assert.equal(isOutlineOpen(null, '0/1'), true);
  assert.equal(isOutlineOpen({}, 'accueil:0'), true);
  assert.equal(isOutlineOpen({}, 'accueil:0/1'), true);
  assert.equal(isOutlineOpen({ 'accueil:0/1': false }, 'accueil:0/1'), false);
  assert.equal(isOutlineOpen({ 'accueil:0/1': true }, 'accueil:0/1'), true);

  assert.equal(explorerLabel(page, true), 'Page');
  assert.equal(explorerLabel(brand, false), 'div.viz-brand');
  const title = el('h2', { className: 'viz-item-title', text: 'Alpha' });
  const field = el('label', { className: 'atelier-field', children: [el('span', { text: 'Nom' })] });
  const item = el('div', {
    className: 'viz-item viz-form-sheet',
    attrs: { 'data-crud-kind': 'fiche' },
    children: [title, field]
  });
  const wrap = el('div', { className: 'pw-grid', children: [item] });
  const section = el('section', { className: 'pw-section', children: [el('h3', { text: 'Section' }), wrap] });
  const header = el('header', { className: 'viz-top', children: [brand] });
  const crudPage = el('article', {
    className: 'pw-page',
    attrs: { 'data-crud-kind': 'page' },
    children: [header, section, handle]
  });
  assert.equal(isOutlinePage(crudPage), true);
  assert.equal(isOutlineItem(crudPage), false);
  assert.equal(isOutlineItem(item), true);
  assert.equal(isOutlineItem(title), false);
  assert.equal(explorerLabel(crudPage, true), 'Page');
  assert.equal(explorerLabel(item, false), 'item "Alpha"');
  const chain = explorerChildren(crudPage);
  assert.equal(chain.length, 2);
  assert.equal(explorerLabel(chain[0], false), 'header.viz-top');
  assert.equal(explorerLabel(chain[1], false), 'section.pw-section');
  assert.equal(explorerChildren(chain[0]).length, 1);
  assert.equal(explorerLabel(explorerChildren(chain[0])[0], false), 'div.viz-brand');
  assert.equal(explorerChildren(explorerChildren(chain[0])[0]).length, 0);
  const sectionKids = explorerChildren(chain[1]);
  assert.equal(sectionKids.length, 2);
  assert.equal(explorerLabel(sectionKids[0], false), 'h3 "Section"');
  assert.equal(explorerLabel(sectionKids[1], false), 'div.pw-grid');
  const gridKids = explorerChildren(sectionKids[1]);
  assert.equal(gridKids.length, 1);
  assert.equal(explorerLabel(gridKids[0], false), 'item "Alpha"');
  const itemKids = explorerChildren(gridKids[0]);
  assert.equal(itemKids.length, 2);
  assert.equal(explorerLabel(itemKids[0], false), 'h2.viz-item-title "Alpha"');
  assert.equal(outlinePath(crudPage, title, '0', explorerChildren), '0/1/1/0/0');
  const withBtn = el('section', {
    className: 'pw-section',
    children: [
      el('h2', { className: 'viz-item-title', text: 'Titre' }),
      el('button', { className: 'viz-btn', text: 'Bouton' }),
      el('label', { className: 'atelier-field', children: [el('span', { text: 'Nom' })] })
    ]
  });
  const placed = explorerChildren(withBtn);
  assert.equal(placed.length, 3);
  assert.equal(explorerLabel(placed[0], false), 'h2.viz-item-title "Titre"');
  assert.equal(explorerLabel(placed[1], false), 'button.viz-btn "Bouton"');
  assert.equal(explorerLabel(placed[2], false), 'label.atelier-field');

  const zone = el('section', {
    className: 'viz-zone viz-zone-data',
    attrs: { 'data-zone': 'data', 'data-hook': 'data' },
    children: [item]
  });
  assert.equal(explorerLabel(zone, false), 'zone data');
  assert.equal(explorerAnchor(crudPage, title), title);
  assert.equal(explorerAnchor(crudPage, brand), brand);
  assert.equal(explorerAnchor(crudPage, crudPage), crudPage);
  console.log('htmlOutline.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
