const assert = require('assert');

async function run() {
  const {
    HTML_PALETTES,
    palettesOfDock,
    visibleOfDock,
    fallbackActive,
    paletteOf
  } = await import('./htmlPalettes.js');

  assert.ok(HTML_PALETTES.find((p) => p.id === 'format' && p.dock === 'top'));
  assert.ok(HTML_PALETTES.find((p) => p.id === 'elements' && p.dock === 'top'));
  assert.ok(HTML_PALETTES.find((p) => p.id === 'explorer' && p.dock === 'left'));
  assert.ok(HTML_PALETTES.find((p) => p.id === 'inspector' && p.dock === 'right'));
  assert.equal(paletteOf('elements').label, 'Blocs');
  assert.equal(paletteOf('styles').id, 'inspector');
  assert.equal(paletteOf('dimension').id, 'inspector');
  assert.equal(paletteOf('nope'), null);
  assert.equal(paletteOf('insert'), null);

  const top = palettesOfDock('top', { crud: false }).map((p) => p.id);
  assert.deepEqual(top, ['format', 'elements', 'view']);
  assert.deepEqual(palettesOfDock('left', { crud: false }).map((p) => p.id), ['explorer']);
  assert.deepEqual(palettesOfDock('left', { crud: true }).map((p) => p.id), ['explorer']);
  assert.deepEqual(
    palettesOfDock('right', { crud: false }).map((p) => p.id),
    ['inspector']
  );

  const hidden = ['elements'];
  assert.equal(visibleOfDock('top', hidden, { crud: false }).map((p) => p.id).join(), 'format,view');
  assert.equal(fallbackActive('right', hidden, { crud: false }, 'guides'), 'inspector');
  assert.equal(fallbackActive('top', ['format', 'elements'], { crud: false }, 'format'), 'view');
  console.log('htmlPalettes.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
