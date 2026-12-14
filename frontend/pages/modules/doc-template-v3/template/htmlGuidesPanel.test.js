const assert = require('assert');

function el(tag) {
  const node = {
    tagName: String(tag).toUpperCase(),
    className: '',
    children: [],
    textContent: '',
    value: '',
    type: '',
    title: '',
    id: '',
    onclick: null,
    onchange: null,
    appendChild(child) {
      this.children.push(child);
      return child;
    }
  };
  return node;
}

function texts(node) {
  const out = [];
  function walk(n) {
    if (!n) return;
    if (typeof n === 'string') {
      out.push(n);
      return;
    }
    if (n.textContent) out.push(n.textContent);
    (n.children || []).forEach(walk);
  }
  walk(node);
  return out;
}

function findBtn(node, label) {
  if (!node) return null;
  if (node.textContent === label) return node;
  const kids = node.children || [];
  for (let i = 0; i < kids.length; i++) {
    const hit = findBtn(kids[i], label);
    if (hit) return hit;
  }
  return null;
}

async function run() {
  global.document = {
    createElement: (tag) => el(tag),
    createTextNode: (text) => text
  };
  const { renderGuidesPanel, renderGuidesToolbar } = await import('./htmlGuidesPanel.js');

  const bar = el('div');
  renderGuidesToolbar(bar, {
    editing: true,
    visible: true,
    onAction: () => {},
    onToggleEdit: () => {},
    onToggleVisible: () => {}
  });
  assert.equal(bar.className, 'html-guides-toolbar');
  assert.ok(texts(bar).includes('Terminer'));
  assert.ok(findBtn(bar, '+ Vertical'));

  const host = el('div');
  const actions = [];
  renderGuidesPanel(host, {
    guides: { enabled: true, vertical: [80], horizontal: [] },
    selected: { axis: 'v', index: 0 },
    editing: true,
    visible: true,
    onAction: (ev) => actions.push(ev)
  });
  assert.equal(host.className, 'html-guides-panel');
  const labels = texts(host);
  assert.ok(labels.includes('Guides'));
  assert.ok(labels.includes('Dupliquer'));
  const vert = findBtn(host, '+ Vertical');
  assert.ok(vert);
  vert.onclick();
  assert.deepEqual(actions[0], { type: 'add', axis: 'v' });
  console.log('htmlGuidesPanel.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
