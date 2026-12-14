const assert = require('assert');

function el(attrs) {
  const node = {
    nodeType: 1,
    className: attrs.className || '',
    parentNode: null,
    childNodes: [],
    removed: false,
    getAttribute(name) { return attrs[name] == null ? '' : attrs[name]; },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        if (!n || n.nodeType !== 1) return;
        const item = n.getAttribute('data-crud-item');
        const cls = n.className || '';
        if (String(sel).indexOf('[data-crud-item=') >= 0) {
          const m = /data-crud-item="([^"]+)"/.exec(sel);
          if (m && item === m[1]) out.push(n);
        } else if (String(sel).indexOf('.viz-item') >= 0 && /\bviz-item\b/.test(cls)) {
          out.push(n);
        }
        (n.childNodes || []).forEach(walk);
      };
      walk(this);
      return out;
    },
    remove() {
      this.removed = true;
      if (this.parentNode) {
        this.parentNode.childNodes = this.parentNode.childNodes.filter((x) => x !== this);
        this.parentNode = null;
      }
    }
  };
  return node;
}

async function run() {
  const { insertHostOf, removeItemNodes, removeBlockEl } = await import('./crudCanvas.js');

  const slot = el({ className: 'wys-slot-html', 'data-slot': 'items_html' });
  const doc = {
    querySelector(sel) {
      if (String(sel).indexOf('items_html') >= 0) return slot;
      return null;
    },
    querySelectorAll(sel) { return slot.querySelectorAll(sel); }
  };
  assert.equal(insertHostOf(doc), slot);

  const item = el({
    className: 'viz-item viz-form-sheet',
    'data-crud-item': 'fiche',
    'data-crud-kind': 'fiche'
  });
  item.parentNode = slot;
  slot.childNodes = [item];
  const count = removeItemNodes(doc, 'fiche', 'fiche');
  assert.ok(count >= 1);
  assert.equal(item.removed, true);

  const sample = el({
    className: 'viz-item viz-form-sheet',
    'data-crud-kind': 'creer',
    'data-viz-mode': 'create'
  });
  sample.parentNode = slot;
  const gone = removeBlockEl(sample);
  assert.equal(gone.kind, 'creer');
  assert.equal(sample.removed, true);

  const parent = el({ className: 'viz-item', 'data-crud-item': 'keep', 'data-crud-kind': 'fiche' });
  const child = el({ className: 'atelier-field' });
  child.parentNode = parent;
  parent.childNodes = [child];
  const inner = removeBlockEl(child);
  assert.equal(inner.itemId, '');
  assert.equal(child.removed, true);
  assert.equal(parent.removed, false);

  console.log('crudCanvas.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
