const assert = require('assert');

async function run() {
  const {
    newLayerId, layerMarkup, normalizeLayerView, guideVisible, snapGuideLists,
    unwrapLayers, toggleHidden
  } = await import('./htmlLayer.js');
  const { addGuide, setGuideLayer } = await import('./htmlGuides.js');

  assert.ok(/^l/.test(newLayerId()));
  const html = layerMarkup('l1', 'Marges');
  assert.ok(html.indexOf('wys-layer') >= 0);
  assert.ok(html.indexOf('data-wys-layer="l1"') >= 0);
  assert.ok(html.indexOf('Isoler') >= 0);

  const view = normalizeLayerView({ solo: 'l1', hidden: { l2: 1, l3: 0 } });
  assert.equal(view.solo, 'l1');
  assert.equal(view.hidden.l2, true);
  assert.equal(view.hidden.l3, undefined);

  let g = addGuide(null, 'v', 40, 'l1');
  g = addGuide(g, 'v', 80, 'l2');
  g = addGuide(g, 'h', 10, '');
  assert.equal(guideVisible(g, 'v', 0, { solo: 'l1' }), true);
  assert.equal(guideVisible(g, 'v', 1, { solo: 'l1' }), false);
  assert.equal(guideVisible(g, 'h', 0, { solo: 'l1' }), false);
  assert.equal(guideVisible(g, 'v', 1, { hidden: { l2: true } }), false);
  assert.equal(guideVisible(g, 'v', 0, { hidden: { l2: true } }), true);

  const snap = snapGuideLists(g, { solo: 'l1' });
  assert.deepEqual(snap.vertical, [40]);
  assert.deepEqual(snap.horizontal, []);

  const hid = toggleHidden({ solo: 'l1', hidden: {} }, 'l1');
  assert.equal(hid.hidden.l1, true);
  assert.equal(hid.solo, '');

  g = setGuideLayer(g, 'h', 0, 'l1');
  assert.equal(guideVisible(g, 'h', 0, { solo: 'l1' }), true);

  const child = { name: 'p', parentNode: null };
  const layer = {
    className: 'wys-layer',
    firstChild: child,
    parentNode: null,
    getAttribute() { return 'l1'; }
  };
  const root = {
    kids: [layer],
    querySelectorAll(sel) {
      if (sel.indexOf('wys-layer-lab') >= 0) return [];
      if (sel.indexOf('wys-layer') >= 0) return [layer];
      return [];
    },
    insertBefore(node, ref) {
      this.kids.splice(this.kids.indexOf(ref), 0, node);
      if (layer.firstChild === node) layer.firstChild = null;
    },
    removeChild(node) {
      this.kids = this.kids.filter((x) => x !== node);
    }
  };
  layer.parentNode = root;
  child.parentNode = layer;
  unwrapLayers(root);
  assert.equal(root.kids.indexOf(layer) < 0, true);
  assert.ok(root.kids.indexOf(child) >= 0);
  console.log('htmlLayer.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
