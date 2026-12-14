const assert = require('assert');

function rect(l, t, w, h) {
  return { left: l, top: t, right: l + w, bottom: t + h, width: w, height: h };
}

function el(tag, box, kids) {
  const node = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    className: '',
    parentElement: null,
    children: kids || [],
    nextElementSibling: null,
    getBoundingClientRect() { return box; },
    getAttribute() { return ''; },
    closest(sel) {
      let n = this;
      const s = String(sel);
      while (n) {
        if (s === 'form' && n.tagName === 'FORM') return n;
        n = n.parentElement;
      }
      return null;
    }
  };
  node.children.forEach((c, i) => {
    c.parentElement = node;
    c.nextElementSibling = node.children[i + 1] || null;
  });
  return node;
}

async function run() {
  const { caretBox, dropPlaceOf, placeInHost } = await import('./htmlDropPlace.js');

  const title = el('h2', rect(0, 140, 400, 40));
  const para = el('p', rect(0, 190, 400, 40));
  const secA = el('section', rect(0, 20, 400, 100));
  const secB = el('section', rect(0, 140, 400, 160), [title, para]);
  const article = el('article', rect(0, 0, 400, 400), [secA, secB]);
  const body = {
    querySelector(sel) { return String(sel) === 'article' ? article : null; }
  };
  article.parentElement = body;
  const doc = { body };

  const top = dropPlaceOf(doc, 'button', article, 200, 10);
  assert.equal(top.host, article);
  assert.equal(top.before, secA);
  assert.equal(top.mode, 'before');

  const intoA = dropPlaceOf(doc, 'button', secA, 200, 70);
  assert.equal(intoA.host, secA);
  assert.equal(intoA.mode, 'inside');
  assert.equal(intoA.before, null);

  const aboveA = dropPlaceOf(doc, 'button', secA, 200, 24);
  assert.equal(aboveA.host, article);
  assert.equal(aboveA.before, secA);
  assert.equal(aboveA.mode, 'before');

  const afterA = dropPlaceOf(doc, 'button', secA, 200, 116);
  assert.equal(afterA.host, article);
  assert.equal(afterA.before, secB);
  assert.equal(afterA.mode, 'after');

  const beforeTitle = dropPlaceOf(doc, 'button', title, 200, 150);
  assert.equal(beforeTitle.host, secB);
  assert.equal(beforeTitle.before, title);
  assert.equal(beforeTitle.mode, 'before');

  const afterTitle = dropPlaceOf(doc, 'button', title, 200, 175);
  assert.equal(afterTitle.host, secB);
  assert.equal(afterTitle.before, para);
  assert.equal(afterTitle.mode, 'after');

  const intoB = dropPlaceOf(doc, 'button', secB, 200, 200);
  assert.equal(intoB.host, secB);
  assert.equal(intoB.before, para);

  const field = el('label', rect(8, 40, 360, 32));
  const form = el('form', rect(0, 0, 400, 200), [field]);
  const sheet = el('div', rect(0, 0, 400, 240), [form]);
  field.parentElement = form;
  form.parentElement = sheet;
  const inForm = dropPlaceOf(doc, 'field', field, 20, 48);
  assert.equal(inForm.host, form);

  const among = placeInHost(article, 200, 200);
  assert.equal(among.host, article);
  assert.equal(among.before, secB);

  const box = caretBox(top);
  assert.ok(box);
  assert.equal(box.height, 3);
  assert.ok(box.width > 16);

  console.log('htmlDropPlace.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
