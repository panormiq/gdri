const assert = require('assert');

async function run() {
  const { snapPageOf } = await import('./htmlAdv2.js');
  const page = snapPageOf(800, 600, true);
  assert.equal(page.widthMm, 800);
  assert.equal(page.heightMm, 600);
  assert.equal(page.snap.enabled, true);
  assert.equal(page.snap.snapToGuides, true);
  assert.equal(page.snap.snapToPage, true);
  const off = snapPageOf(1, 1, false);
  assert.equal(off.snap.enabled, false);
  console.log('htmlAdv2.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
