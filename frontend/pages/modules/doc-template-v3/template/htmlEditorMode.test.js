const assert = require('assert');

async function run() {
  const { EDITOR_VIEWS, DEFAULT_VIEW, viewOf, applyViewChrome } = await import('./htmlEditorMode.js');
  assert.equal(EDITOR_VIEWS.length, 2);
  assert.equal(EDITOR_VIEWS[0].id, 'canevas');
  assert.equal(EDITOR_VIEWS[1].id, 'charte');
  assert.equal(viewOf('charte').id, 'charte');
  assert.equal(viewOf('nope').id, DEFAULT_VIEW.id);
  const ui = {
    format: { hidden: false },
    body: { hidden: false },
    charte: { hidden: true },
    wrap: { attr: '', setAttribute(k, v) { this.attr = v; } }
  };
  applyViewChrome(ui, 'canevas');
  assert.equal(ui.format.hidden, false);
  assert.equal(ui.body.hidden, false);
  assert.equal(ui.charte.hidden, true);
  assert.equal(ui.wrap.attr, 'canevas');
  applyViewChrome(ui, 'charte');
  assert.equal(ui.format.hidden, true);
  assert.equal(ui.body.hidden, true);
  assert.equal(ui.charte.hidden, false);
  assert.equal(ui.wrap.attr, 'charte');
  console.log('htmlEditorMode.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
