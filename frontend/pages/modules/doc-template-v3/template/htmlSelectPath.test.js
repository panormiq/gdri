const assert = require('assert');

function el(tag, parent, extra) {
  const node = {
    tagName: String(tag || 'DIV').toUpperCase(),
    nodeType: 1,
    parentElement: parent || null,
    className: (extra && extra.className) || '',
    id: (extra && extra.id) || '',
    getAttribute(name) {
      if (name === 'id') return this.id;
      if (name === 'data-slot') return (extra && extra.slot) || '';
      if (name === 'data-wys-layer-act') return extra && extra.layerAct ? '' : null;
      return '';
    }
  };
  return node;
}

async function run() {
  const { chainOf, drillSelect, isSelectable, isSelectChrome } = await import('./htmlSelectPath.js');
  const body = { tagName: 'BODY', documentElement: {} };
  const page = el('article', body, { className: 'pw-page' });
  const section = el('section', page, { className: 'pw-section' });
  const title = el('h3', section);
  const other = el('section', page, { className: 'pw-section' });
  const otherP = el('p', other);

  assert.equal(isSelectable(section, body), true);
  assert.equal(isSelectChrome(el('div', page, { className: 'wys-drag-handle' })), true);
  assert.equal(isSelectChrome(el('div', page, { id: 'wys-layout-overlay', className: 'wys-layout-overlay' })), true);
  assert.equal(isSelectChrome(el('div', page, { id: 'wys-select-frame', className: 'wys-frame' })), true);

  const chain = chainOf(title, body, page);
  assert.equal(chain[0], page);
  assert.equal(chain[1], section);
  assert.equal(chain[2], title);

  assert.equal(drillSelect(title, null, body, page), section);
  assert.equal(drillSelect(title, page, body, page), section);
  assert.equal(drillSelect(title, section, body, page), title);
  assert.equal(drillSelect(title, title, body, page), title);
  assert.equal(drillSelect(otherP, title, body, page), other);
  assert.equal(drillSelect(page, page, body, page), page);
  console.log('htmlSelectPath.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
