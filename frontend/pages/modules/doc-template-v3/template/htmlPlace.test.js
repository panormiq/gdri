const assert = require('assert');

async function run() {
  const { pagePlaceLeft, placeOnPage, PAGE_PLACES } = await import('./htmlPlace.js');
  assert.equal(PAGE_PLACES.length, 3);
  assert.equal(pagePlaceLeft(800, 200, 'left'), 0);
  assert.equal(pagePlaceLeft(800, 200, 'center'), 300);
  assert.equal(pagePlaceLeft(800, 200, 'right'), 600);
  assert.equal(pagePlaceLeft(100, 200, 'right'), 0);
  assert.equal(pagePlaceLeft(0, 40, 'center'), 0);

  const el = {
    style: { position: '', left: '10px', top: '4px' },
    getBoundingClientRect() {
      return { left: 110, top: 20, width: 200, height: 40 };
    },
    ownerDocument: { body: null }
  };
  const page = {
    getBoundingClientRect() {
      return { left: 100, top: 0, width: 800, height: 600 };
    }
  };
  assert.equal(placeOnPage(el, 'left', page), true);
  assert.equal(el.style.left, '0px');
  el.style.left = '10px';
  assert.equal(placeOnPage(el, 'center', page), true);
  assert.equal(el.style.left, '300px');
  el.style.left = '10px';
  assert.equal(placeOnPage(el, 'right', page), true);
  assert.equal(el.style.left, '600px');
  console.log('htmlPlace.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
