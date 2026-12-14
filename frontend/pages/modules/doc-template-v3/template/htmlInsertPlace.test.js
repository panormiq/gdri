const assert = require('assert');

function node(tag, attrs) {
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: (attrs && attrs.className) || '',
    parentElement: null,
    children: [],
    querySelector(sel) {
      if (sel === 'form') return this.children.find((c) => c.tagName === 'FORM') || null;
      return null;
    },
    closest(sel) {
      let n = this;
      const s = String(sel);
      while (n) {
        if (s === 'form' && n.tagName === 'FORM') return n;
        if (s.indexOf('.viz-form-sheet') >= 0 && /\bviz-form-sheet\b/.test(n.className)) return n;
        if (s.indexOf('.viz-item') >= 0 && /\bviz-item\b/.test(n.className)) return n;
        n = n.parentElement;
      }
      return null;
    }
  };
  return el;
}

function nest(parent, child) {
  child.parentElement = parent;
  parent.children.push(child);
  return child;
}

async function run() {
  const {
    formOf,
    holderOf,
    placeHostOf,
    insertIdOf,
    isHolder,
    insertHtmlAt
  } = await import('./htmlInsertPlace.js');

  assert.equal(insertIdOf('insert:field'), 'field');
  assert.equal(insertIdOf('clients.nom'), '');
  assert.equal(isHolder(node('div')), true);
  assert.equal(isHolder(node('button')), false);
  assert.equal(isHolder(node('h2')), false);

  const sheet = node('div', { className: 'viz-item viz-form-sheet' });
  const form = nest(sheet, node('form'));
  const field = nest(form, node('label', { className: 'atelier-field' }));
  const title = nest(sheet, node('h2'));

  assert.equal(formOf(field), form);
  assert.equal(formOf(sheet), form);
  assert.equal(placeHostOf({}, 'field', field), form);
  assert.equal(placeHostOf({}, 'field', sheet), form);
  assert.equal(placeHostOf({}, 'button', sheet), sheet);
  assert.equal(placeHostOf({}, 'button', title), sheet);
  assert.equal(placeHostOf({}, 'form', form), sheet);

  const page = node('article');
  nest(page, sheet);
  assert.equal(holderOf(title), sheet);

  const lastForm = node('form');
  const doc = {
    querySelectorAll() { return [form, lastForm]; }
  };
  assert.equal(formOf(null, doc), lastForm);

  const first = { id: 'first', parentNode: null, nodeType: 1 };
  const second = { id: 'second', parentNode: null, nodeType: 1 };
  const kids = [];
  const host = {
    createElement() {
      const wrap = { child: { nodeType: 1, id: 'new', wrap: null } };
      wrap.child.wrap = wrap;
      Object.defineProperty(wrap, 'firstChild', { get() { return wrap.child; } });
      wrap.innerHTML = '';
      return wrap;
    },
    insertBefore(n, ref) {
      if (n.wrap) n.wrap.child = null;
      n.parentNode = host;
      const i = kids.indexOf(ref);
      if (i < 0) kids.push(n);
      else kids.splice(i, 0, n);
    },
    appendChild(n) {
      if (n.wrap) n.wrap.child = null;
      n.parentNode = host;
      kids.push(n);
    }
  };
  first.parentNode = host;
  second.parentNode = host;
  kids.push(first, second);
  const added = insertHtmlAt({ host, before: second }, '<p>x</p>');
  assert.equal(added.length, 1);
  assert.equal(kids[1].id, 'new');
  assert.equal(kids[2], second);

  console.log('htmlInsertPlace.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
