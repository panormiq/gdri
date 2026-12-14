const assert = require('assert');

async function run() {
  const {
    normalizeLayout,
    setDockActive,
    togglePalette,
    loadLayout,
    saveLayout,
    LAYOUT_KEY
  } = await import('./htmlPaletteLayout.js');

  const fresh = normalizeLayout(null, false);
  assert.equal(fresh.top, 'format');
  assert.equal(fresh.left, 'explorer');
  assert.equal(fresh.right, 'inspector');
  assert.deepEqual(fresh.hidden, []);

  const crud = normalizeLayout(null, true);
  assert.equal(crud.left, 'explorer');

  const moved = setDockActive(fresh, 'right', 'variables', false);
  assert.equal(moved.right, 'inspector');
  assert.equal(setDockActive(fresh, 'top', 'elements', false).top, 'elements');
  assert.equal(setDockActive(fresh, 'left', 'explorer', false).left, 'explorer');
  assert.equal(normalizeLayout({ left: 'structure' }, false).left, 'explorer');

  const hid = togglePalette(moved, 'configuration', false);
  assert.ok(hid.hidden.indexOf('inspector') >= 0);
  assert.equal(hid.right, '');

  const mem = {
    data: {},
    getItem(k) { return this.data[k] || null; },
    setItem(k, v) { this.data[k] = v; }
  };
  saveLayout(hid, mem);
  assert.ok(mem.data[LAYOUT_KEY]);
  const loaded = loadLayout(false, mem);
  assert.equal(loaded.right, '');
  assert.ok(loaded.hidden.indexOf('inspector') >= 0);
  console.log('htmlPaletteLayout.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
