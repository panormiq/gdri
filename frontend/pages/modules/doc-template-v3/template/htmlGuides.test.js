const assert = require('assert');

async function run() {
  const {
    normalizeGuides, addGuide, moveGuide, removeGuide, snapEdge, dragGuideAt,
    duplicateGuide, copyGuide, mirrorGuide, applyGuideAction, parseGuidePx,
    pairIndexOf, moveGuideWithPair
  } = await import('./htmlGuides.js');
  const empty = normalizeGuides(null);
  assert.equal(empty.enabled, true);
  assert.deepEqual(empty.vertical, []);
  const withV = addGuide(empty, 'v', 120.4);
  assert.deepEqual(withV.vertical, [120]);
  const moved = moveGuide(withV, 'v', 0, 80);
  assert.deepEqual(moved.vertical, [80]);
  assert.equal(dragGuideAt(100, { x: 10, y: 20 }, { x: 40, y: 20 }, 'v'), 130);
  assert.equal(dragGuideAt(50, { x: 0, y: 10 }, { x: 0, y: 4 }, 'h'), 44);
  const gone = removeGuide(moved, 'v', 0);
  assert.deepEqual(gone.vertical, []);
  const tagged = addGuide(empty, 'v', 10, 'l1');
  assert.deepEqual(tagged.vLayer, ['l1']);
  assert.deepEqual(removeGuide(tagged, 'v', 0).vLayer, []);
  const hit = snapEdge(118, [80, 120, 200], 6);
  assert.equal(hit.snapped, true);
  assert.equal(hit.value, 120);
  const miss = snapEdge(10, [80], 6);
  assert.equal(miss.snapped, false);

  const src = addGuide(addGuide(empty, 'v', 100), 'h', 40);
  const dup = duplicateGuide(src, 'v', 0, 16, 800);
  assert.deepEqual(dup.guides.vertical, [100, 116]);
  assert.deepEqual(dup.selected, { axis: 'v', index: 1 });
  const copied = copyGuide(src, 'v', 0, 800);
  assert.deepEqual(copied.guides.vertical, [100, 116]);
  const mirrored = mirrorGuide(src, 'v', 0, 800);
  assert.deepEqual(mirrored.guides.vertical, [100, 700]);
  assert.equal(pairIndexOf(mirrored.guides, 'v', 0), 1);
  assert.deepEqual(moveGuideWithPair(mirrored.guides, 'v', 0, 120, { w: 800, h: 600 }).vertical, [120, 680]);
  const clamped = duplicateGuide(src, 'v', 0, 900, 800);
  assert.deepEqual(clamped.guides.vertical, [100, 800]);

  const added = applyGuideAction(src, { type: 'add', axis: 'h' }, { w: 400, h: 200 });
  assert.deepEqual(added.guides.horizontal, [40, 100]);
  const shifted = applyGuideAction(src, { type: 'move', axis: 'v', index: 0, at: 55 }, { w: 400, h: 200 });
  assert.deepEqual(shifted.guides.vertical, [55]);
  const picked = applyGuideAction(src, { type: 'select', axis: 'h', index: 0 }, { w: 400, h: 200 });
  assert.deepEqual(picked.selected, { axis: 'h', index: 0 });
  assert.equal(parseGuidePx('120 px'), 120);
  assert.equal(parseGuidePx(''), null);
  console.log('htmlGuides.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
