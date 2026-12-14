/**
 * Largeur des cartes : max, min, compact, puis défilement.
 * node frontend/assets/js/agent-flow/project-lobby-cards.test.js
 */
const assert = require('assert');
const cards = require('./project-lobby-cards.js');

const alone = cards.cardSpan(1, 1000, 10);
assert.strictEqual(alone.width, 720);
assert.strictEqual(alone.scroll, false);

const aloneNarrow = cards.cardSpan(1, 500, 10);
assert.strictEqual(aloneNarrow.width, 500);
assert.strictEqual(aloneNarrow.scroll, false);

const roomy = cards.cardSpan(2, 1600, 10);
assert.strictEqual(roomy.width, 720);
assert.strictEqual(roomy.compact, false);
assert.strictEqual(roomy.scroll, false);

const shared = cards.cardSpan(2, 1000, 10);
assert.strictEqual(shared.width, 495);
assert.strictEqual(shared.compact, false);
assert.strictEqual(shared.scroll, false);

const towardCompact = cards.cardSpan(3, 1000, 10);
assert.strictEqual(towardCompact.width, 326);
assert.strictEqual(towardCompact.compact, true);
assert.strictEqual(towardCompact.scroll, false);

const scrolling = cards.cardSpan(4, 900, 10);
assert.strictEqual(scrolling.width, 260);
assert.strictEqual(scrolling.compact, true);
assert.strictEqual(scrolling.scroll, true);

assert.deepStrictEqual(cards.cardSpan(0, 800, 10), { width: 0, scroll: false, compact: false });
