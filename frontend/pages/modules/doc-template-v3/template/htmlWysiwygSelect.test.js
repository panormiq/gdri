const assert = require('assert');

async function run() {
  const { pickBlock, pageRootOf } = await import('./htmlWysiwygSelect.js');
  const body = { documentElement: {} };
  const section = { tagName: 'SECTION', closest(sel) { return sel.indexOf('section') >= 0 ? this : null; } };
  const span = { nodeType: 1, closest(sel) { return sel.indexOf('section') >= 0 ? section : null; } };
  assert.equal(pickBlock(span, body), section);
  assert.equal(pickBlock(body, body), body);
  assert.equal(pageRootOf(body), body);
  const article = { tagName: 'ARTICLE' };
  const pageBody = { querySelector(sel) { return sel === 'article' ? article : null; } };
  assert.equal(pageRootOf(pageBody), article);
  assert.equal(pickBlock(pageBody, pageBody), article);

  const slot = { tagName: 'SPAN', closest(sel) { return String(sel).indexOf('[data-slot]') >= 0 ? this : null; } };
  assert.equal(pickBlock(slot, body), slot);

  const slotHost = { tagName: 'DIV' };
  const lab = {
    closest(sel) {
      const s = String(sel);
      if (s.indexOf('wys-slot-lab') >= 0) return this;
      if (s.indexOf('[data-slot]') >= 0) return slotHost;
      return null;
    }
  };
  assert.equal(pickBlock(lab, body), slotHost);
  const item = { tagName: 'DIV' };
  const nested = {
    closest(sel) {
      const s = String(sel);
      if (s.indexOf('wys-drag-handle') >= 0 || s.indexOf('wys-slot-lab') >= 0) return null;
      if (s.indexOf('div') >= 0) return item;
      if (s.indexOf('[data-slot]') >= 0) return slotHost;
      return null;
    }
  };
  assert.equal(pickBlock(nested, body), item);
  const handle = {
    closest(sel) { return String(sel).indexOf('wys-drag-handle') >= 0 ? this : null; }
  };
  assert.equal(pickBlock(handle, body), null);
  const tip = {
    closest(sel) { return String(sel).indexOf('wys-layout-tip') >= 0 ? this : null; }
  };
  assert.equal(pickBlock(tip, body), null);
  const overlay = {
    closest(sel) { return String(sel).indexOf('wys-layout-overlay') >= 0 ? this : null; }
  };
  assert.equal(pickBlock(overlay, body), null);
  const frame = {
    closest(sel) { return String(sel).indexOf('wys-select-frame') >= 0 ? this : null; }
  };
  assert.equal(pickBlock(frame, body), null);
  console.log('htmlWysiwygSelect.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
