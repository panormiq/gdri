const assert = require('assert');

async function run() {
  const { styleValueOf, applyStyle, tagLabelOf, STYLE_GROUPS, isPageEl, groupsOfTab } = await import('./htmlBlockStyle.js');
  assert.ok(STYLE_GROUPS.find((g) => g.id === 'dimension'));
  assert.ok(STYLE_GROUPS.some((g) => g.fields.some((f) => f.key === 'padding-top')));
  assert.ok(STYLE_GROUPS.find((g) => g.id === 'display'));
  assert.equal(groupsOfTab('display')[0].id, 'display');
  assert.equal(groupsOfTab('style')[0].id, 'look');
  const props = { 'margin-left': '12px' };
  const el = {
    tagName: 'DIV',
    className: 'viz-btn',
    style: {
      getPropertyValue(key) { return props[key] || ''; },
      setProperty(key, value) { props[key] = value; },
      removeProperty(key) { delete props[key]; }
    }
  };
  assert.equal(styleValueOf(el, 'margin-left'), '12px');
  applyStyle(el, 'padding-top', '8px');
  assert.equal(styleValueOf(el, 'padding-top'), '8px');
  applyStyle(el, 'padding-top', '');
  assert.equal(styleValueOf(el, 'padding-top'), '');
  assert.equal(tagLabelOf(el), 'div.viz-btn');
  assert.equal(isPageEl({ tagName: 'ARTICLE', className: 'agent-viz-layout' }), true);
  assert.equal(isPageEl(el), false);
  console.log('htmlBlockStyle.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
