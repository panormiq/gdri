/**
 * Tests zoom par zone (purs, sans DOM éditeur).
 * node frontend/assets/js/agent-flow/canvas-zoom.test.js
 */
var assert = require('assert');
var zoom = require('./canvas-zoom.js');

assert.equal(zoom.clamp(1), 1);
assert.equal(zoom.clamp(0), 1);
assert.equal(zoom.clamp(0.2), zoom.MIN);
assert.equal(zoom.clamp(9), zoom.MAX);
assert.equal(zoom.clamp('0.73'), 0.73);
assert.equal(zoom.nextScale(1, 1), 1.1);
assert.equal(zoom.nextScale(1, -1), 0.9);
assert.equal(zoom.nextScale(zoom.MAX, 1), zoom.MAX);
assert.equal(zoom.nextScale(zoom.MIN, -1), zoom.MIN);
assert.equal(zoom.scaleFromWheel(1, -100), 1.1);
assert.equal(zoom.scaleFromWheel(1, 100), 0.9);
assert.equal(zoom.formatPercent(1), '100%');
assert.equal(zoom.formatPercent(0.8), '80%');

var el = {
  offsetWidth: 200,
  style: { zoom: '0.5' },
  getBoundingClientRect: function () {
    return { left: 40, top: 10, width: 100, height: 50 };
  }
};
assert.equal(zoom.elementScale(el), 0.5);
assert.deepEqual(zoom.clientToLocal(el, 90, 35), { x: 100, y: 50 });
assert.deepEqual(zoom.screenToLocalDelta(el, 20, 10), { x: 40, y: 20 });

var unzoomed = {
  offsetWidth: 180,
  style: {},
  getBoundingClientRect: function () {
    return { left: 0, top: 0, width: 180, height: 56 };
  }
};
assert.equal(zoom.elementScale(unzoomed), 1);
assert.deepEqual(zoom.clientToLocal(unzoomed, 90, 28), { x: 90, y: 28 });

console.log('canvas-zoom.test.js ok');
