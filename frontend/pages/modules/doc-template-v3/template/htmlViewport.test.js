const assert = require('assert');

async function run() {
  const {
    HTML_VIEWPORTS,
    viewportOf,
    applyViewport,
    defaultViewportWidths,
    clampViewportWidth,
    widthOf,
    heightOf
  } = await import('./htmlViewport.js');
  assert.equal(HTML_VIEWPORTS.length, 3);
  assert.equal(viewportOf('phone').width, 390);
  assert.equal(viewportOf('phone').height, 844);
  assert.equal(viewportOf('desktop').width, 1280);
  assert.equal(viewportOf('nope').id, 'desktop');
  assert.equal(defaultViewportWidths().tablet, 768);
  assert.equal(clampViewportWidth(80), 240);
  assert.equal(clampViewportWidth(9000), 2560);
  assert.equal(widthOf('phone', { phone: 430 }), 430);
  assert.equal(widthOf('tablet', {}), 768);
  assert.equal(heightOf('phone', {}), 0);
  assert.equal(heightOf('phone', { phone: '' }), 0);
  assert.equal(heightOf('tablet', { tablet: 1024 }), 1024);
  assert.equal(heightOf('desktop', { desktop: 80 }), 240);
  const wrap = {
    classList: {
      names: { 'is-desktop': true },
      remove() { this.names = {}; },
      add(n) { this.names[n] = true; }
    },
    style: {}
  };
  assert.equal(applyViewport(wrap, 'tablet'), 'tablet');
  assert.equal(wrap.style.width, '768px');
  assert.equal(wrap.style.height, '');
  assert.ok(wrap.classList.names['is-tablet']);
  assert.ok(!wrap.classList.names['has-device-height']);
  assert.equal(applyViewport(wrap, 'desktop', { desktop: 1440 }), 'desktop');
  assert.equal(wrap.style.width, '1440px');
  assert.equal(wrap.style.flex, '0 0 1440px');
  assert.equal(applyViewport(wrap, 'phone', { phone: 390 }, { phone: 844 }), 'phone');
  assert.equal(wrap.style.height, '844px');
  assert.equal(wrap.style.minHeight, '844px');
  assert.ok(wrap.classList.names['has-device-height']);
  assert.equal(applyViewport(wrap, 'phone', { phone: 390 }, { phone: '' }), 'phone');
  assert.equal(wrap.style.height, '');
  assert.ok(!wrap.classList.names['has-device-height']);
  console.log('htmlViewport.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
