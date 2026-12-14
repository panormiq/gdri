const assert = require('assert');

async function run() {
  const { parseGuidePx } = await import('./htmlGuides.js');
  const { isGuideLabelTarget, fillGuideLabel } = await import('./htmlGuideLabel.js');

  assert.equal(parseGuidePx('120'), 120);
  assert.equal(parseGuidePx('120 px'), 120);
  assert.equal(parseGuidePx(' 88.4px '), 88);
  assert.equal(parseGuidePx('12,6'), 13);
  assert.equal(parseGuidePx(''), null);
  assert.equal(parseGuidePx('abc'), null);

  assert.equal(isGuideLabelTarget(null), false);
  const badge = { classList: { contains: (n) => n === 'adv2-guide-label' }, closest: null };
  assert.equal(isGuideLabelTarget(badge), true);
  const nested = { classList: { contains: () => false }, closest: (sel) => (sel === '.adv2-guide-label' ? badge : null) };
  assert.equal(isGuideLabelTarget(nested), true);

  const span = { textContent: '' };
  fillGuideLabel(span, 40.6);
  assert.equal(span.textContent, '41 px');

  console.log('htmlGuideLabel.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
