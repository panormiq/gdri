const assert = require('assert');

async function run() {
  const { addGuide, guideIdOf, mirrorGuide, pairIndexOf } = await import('./htmlGuides.js');
  const {
    attachMagnet, followFromOrigin, edgePos, pruneMagnets, MAGNET_EDGES, MAGNET_TARGETS,
    magnetNeedsEl, pointsOf, placeMagnet, targetOf
  } = await import('./htmlMagnet.js');

  assert.equal(MAGNET_EDGES.length, 6);
  assert.deepEqual(MAGNET_TARGETS.map((t) => t.id), ['page', 'div', 'intersection', 'milieu']);
  assert.equal(targetOf('page').id, 'page');
  assert.equal(magnetNeedsEl('page'), false);
  assert.equal(magnetNeedsEl('div'), true);
  assert.equal(pointsOf('intersection').length, 5);
  assert.equal(pointsOf('milieu').length, 3);
  assert.equal(edgePos({ left: 10, top: 20, width: 100, height: 40 }, 'left'), 10);
  assert.equal(edgePos({ left: 10, top: 20, width: 100, height: 40 }, 'right'), 110);
  assert.equal(edgePos({ left: 10, top: 20, width: 100, height: 40 }, 'center'), 60);
  assert.equal(edgePos({ left: 10, top: 20, width: 100, height: 40 }, 'bottom'), 60);

  const pageOut = placeMagnet(null, [], {
    target: 'page',
    point: 'left',
    rect: { left: 0, top: 0, width: 800, height: 600 },
    elId: '__page__',
    pageSize: { w: 800, h: 600 }
  });
  assert.deepEqual(pageOut.guides.vertical, [0]);

  const cross = placeMagnet(null, [], {
    target: 'intersection',
    point: 'tl',
    rect: { left: 10, top: 20, width: 100, height: 40 },
    elId: 'e1',
    pageSize: { w: 800, h: 600 }
  });
  assert.deepEqual(cross.guides.vertical, [10]);
  assert.deepEqual(cross.guides.horizontal, [20]);
  assert.equal(cross.magnets.length, 2);

  const mid = placeMagnet(null, [], {
    target: 'milieu',
    point: 'both',
    rect: { left: 10, top: 20, width: 100, height: 40 },
    elId: 'e1',
    pageSize: { w: 800, h: 600 }
  });
  assert.deepEqual(mid.guides.vertical, [60]);
  assert.deepEqual(mid.guides.horizontal, [40]);

  let g = addGuide(null, 'v', 100);
  const gid = guideIdOf(g, 'v', 0);
  assert.ok(gid);
  const mirrored = mirrorGuide(g, 'v', 0, 800);
  g = mirrored.guides;
  assert.deepEqual(g.vertical, [100, 700]);
  assert.equal(pairIndexOf(g, 'v', 0), 1);
  assert.equal(pairIndexOf(g, 'v', 1), 0);

  const magnets = attachMagnet([], { elId: 'e1', guideId: gid, edge: 'left' });
  const followed = followFromOrigin(g, magnets, 'e1', 20, 0, { w: 800, h: 600 });
  assert.deepEqual(followed.vertical, [120, 680]);

  const gone = pruneMagnets(magnets, addGuide(null, 'v', 1));
  assert.equal(gone.length, 0);
  console.log('htmlMagnet.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
