const assert = require('assert');

async function run() {
  const { autoLayoutKind, isItemRoot, itemRootOf, moveLockOf, canRemoveBlock } = await import('./htmlLayoutLock.js');

  const flex = { style: { display: 'flex' }, className: '', parentElement: null };
  assert.equal(autoLayoutKind(flex), 'flex');
  const grid = { style: { display: 'grid' }, className: '', parentElement: null };
  assert.equal(autoLayoutKind(grid), 'grid');
  const cards = { style: { display: '' }, className: 'viz-cards', parentElement: null };
  assert.equal(autoLayoutKind(cards), 'flex');
  const nav = { style: { display: '' }, className: 'viz-nav', parentElement: null };
  assert.equal(autoLayoutKind(nav), 'flex');

  const item = {
    className: 'viz-item viz-form-sheet',
    getAttribute: () => '',
    parentElement: { className: '', style: { display: 'block' }, parentElement: null }
  };
  const field = {
    className: 'atelier-field',
    getAttribute: () => '',
    parentElement: item
  };
  item.parentElement.parentElement = null;
  assert.equal(isItemRoot(item), true);
  assert.equal(isItemRoot(field), false);
  assert.equal(itemRootOf(field), item);

  const free = {
    className: 'pw-section',
    getAttribute: () => '',
    parentElement: { className: '', style: { display: 'block' }, parentElement: null }
  };
  assert.equal(moveLockOf(free).locked, false);
  assert.equal(moveLockOf(field).locked, true);
  assert.equal(moveLockOf(field).kind, 'item');

  const child = {
    className: 'viz-btn',
    getAttribute: () => '',
    parentElement: { className: 'viz-crud-end', style: { display: '' }, parentElement: null }
  };
  const flexLock = moveLockOf(child);
  assert.equal(flexLock.locked, true);
  assert.equal(flexLock.kind, 'flex');
  assert.ok(flexLock.reason.indexOf('flex') >= 0);

  assert.equal(canRemoveBlock(null, {}), false);
  assert.equal(canRemoveBlock({ tagName: 'BODY' }, { tagName: 'BODY' }), false);
  assert.equal(canRemoveBlock({ tagName: 'DIV', classList: { contains: () => false } }, {}), true);

  const page = {
    tagName: 'ARTICLE',
    className: 'agent-viz-layout',
    getAttribute: () => '',
    style: { display: '' },
    parentElement: { tagName: 'BODY', className: '', style: { display: '' }, parentElement: null }
  };
  assert.equal(moveLockOf(page).kind, 'page');
  assert.equal(moveLockOf(page).locked, true);

  console.log('htmlLayoutLock.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
