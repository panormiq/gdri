const assert = require('assert');

async function run() {
  const {
    areaFromChildRect,
    cellRectsOf,
    clampTrackCount,
    defaultGridStyles,
    equalTrackTemplate,
    gridPlacementOf,
    gridPlacementStyles,
    inspectorContextOf,
    normalizeFlexAlign,
    normalizeFlexJustify,
    parsePxTracks,
    trackCount,
    trackOffsets,
    usedTrackCount
  } = await import('./htmlInspectorLayout.js');

  function el(display, parent) {
    const props = { display };
    return {
      parentElement: parent || null,
      style: {
        getPropertyValue(key) { return props[key] || ''; }
      }
    };
  }

  const grid = el('grid');
  const child = el('block', grid);
  assert.deepEqual(inspectorContextOf(child), {
    self: 'flow',
    parent: 'grid',
    parentEl: grid,
    position: 'static'
  });
  assert.equal(trackCount('1fr minmax(0, 2fr) 80px', 1), 3);
  assert.equal(trackCount('repeat(4, minmax(0, 1fr))', 1), 4);
  assert.equal(clampTrackCount(99, 1), 12);
  assert.equal(equalTrackTemplate(3, 'columns'), 'repeat(3, minmax(0, 1fr))');
  assert.equal(equalTrackTemplate(2, 'rows'), 'repeat(2, minmax(0, auto))');

  const placed = {
    style: {
      getPropertyValue(key) {
        return key === 'grid-column' ? '2 / span 2' : '3 / span 1';
      }
    }
  };
  assert.deepEqual(gridPlacementOf(placed), {
    column: 2,
    columnSpan: 2,
    row: 3,
    rowSpan: 1
  });
  assert.deepEqual(gridPlacementStyles({
    column: 2,
    columnSpan: 2,
    row: 1,
    rowSpan: 1
  }), {
    'grid-column': '2 / span 2',
    'grid-row': '1 / span 1'
  });

  assert.deepEqual(parsePxTracks('120px 80.5px 40px'), [120, 80.5, 40]);
  assert.deepEqual(parsePxTracks('repeat(2, minmax(0, 1fr))'), []);
  assert.deepEqual(trackOffsets([100, 100], 12, 8), [8, 108, 220]);
  const cells = cellRectsOf([100, 100], [40, 40], 12, 8, 0, 0);
  assert.equal(cells.length, 4);
  assert.deepEqual(cells[1], { column: 2, row: 1, x: 112, y: 0, w: 100, h: 40 });
  assert.deepEqual(areaFromChildRect(cells, { left: 120, top: 4, right: 200, bottom: 30 }), {
    column: 2, row: 1, columnSpan: 1, rowSpan: 1
  });
  assert.equal(normalizeFlexJustify('normal'), 'flex-start');
  assert.equal(normalizeFlexJustify('space-between'), 'space-between');
  assert.equal(normalizeFlexAlign('normal'), 'stretch');
  const seeded = defaultGridStyles({ style: { getPropertyValue() { return ''; } } });
  assert.equal(seeded.display, 'grid');
  assert.equal(seeded['grid-template-columns'], 'repeat(2, minmax(0, 1fr))');
  assert.equal(seeded.gap, '12px');
  const sized = {
    style: { getPropertyValue() { return ''; } },
    ownerDocument: {
      defaultView: {
        getComputedStyle() {
          return {
            getPropertyValue(key) {
              return key === 'grid-template-columns' ? '100px 80px 60px' : '';
            }
          };
        }
      }
    }
  };
  assert.equal(usedTrackCount(sized, 'columns', 2), 3);
  console.log('htmlInspectorLayout.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
