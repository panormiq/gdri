const assert = require('assert');

async function run() {
  const { readOffset, applyOffset, snapMove, snapWithAdv2 } = await import('./htmlMove.js');
  const el = { style: { position: '', left: '', top: '' } };
  applyOffset(el, 12.6, 40);
  assert.equal(el.style.position, 'relative');
  assert.equal(el.style.left, '13px');
  assert.equal(readOffset(el).top, 40);
  const hit = snapMove(118, 10, 80, 20, { vertical: [120], horizontal: [] }, 6);
  assert.equal(hit.x, 120);
  assert.equal(hit.snapped, true);
  const fallback = snapWithAdv2(118, 10, 80, 20, { vertical: [120], horizontal: [] }, { w: 800, h: 600 });
  assert.equal(fallback.x, 120);
  globalThis.Adv2Snap = {
    applySnapRect(rect) {
      return { rect: { x: 200, y: rect.y }, lines: [{ type: 'v', at: 200 }] };
    }
  };
  const viaAdv2 = snapWithAdv2(10, 10, 80, 20, { vertical: [200], horizontal: [] }, { w: 800, h: 600 });
  assert.equal(viaAdv2.x, 200);
  assert.equal(viaAdv2.snapped, true);
  delete globalThis.Adv2Snap;
  console.log('htmlMove.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
