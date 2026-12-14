const assert = require('assert');

async function run() {
  const { canRetag, replaceTag, TAG_OPTIONS } = await import('./htmlBlockAttrs.js');
  assert.ok(TAG_OPTIONS.indexOf('h1') >= 0);
  const parent = { child: null };
  const el = {
    tagName: 'H1',
    parentNode: parent,
    ownerDocument: {
      createElement(tag) {
        return {
          tagName: String(tag).toUpperCase(),
          attributes: [],
          firstChild: null,
          parentNode: null,
          setAttribute(name, value) {
            this.attributes.push({ name, value });
          }
        };
      }
    },
    attributes: [{ name: 'class', value: 'viz-item-title' }],
    firstChild: null,
    className: 'viz-item-title',
    getAttribute(k) { return k === 'class' ? 'viz-item-title' : ''; }
  };
  parent.child = el;
  parent.replaceChild = function (next, old) {
    assert.equal(old, el);
    this.child = next;
    next.parentNode = this;
  };
  assert.equal(canRetag(el), true);
  const next = replaceTag(el, 'h2');
  assert.equal(next.tagName, 'H2');
  assert.equal(parent.child, next);
  console.log('htmlBlockAttrs.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
