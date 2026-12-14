const assert = require('assert');
const {
  FIELDS,
  GROUPS,
  DEFAULTS,
  normalizeTheme,
  cssVars,
  applyThemeVars,
  colorsOf,
  groupLabel
} = require('./siteTheme');

assert.ok(FIELDS.some((f) => f.key === 'secondary' && f.group === 'palette'));
assert.ok(FIELDS.some((f) => f.key === 'fontFamily' && f.group === 'type'));
assert.ok(FIELDS.some((f) => f.key === 'buttonRadius' && f.group === 'buttons'));
assert.ok(FIELDS.some((f) => f.key === 'fieldRadius' && f.group === 'fields'));
assert.equal(groupLabel('palette'), 'Palette');
assert.equal(GROUPS.length, 6);

const t = normalizeTheme({
  primary: '#abc',
  fontFamily: 'Georgia, Times New Roman, serif',
  buttonPadding: 'large',
  shadow: 'none',
  junk: 'x'
});
assert.equal(t.primary, '#aabbcc');
assert.equal(t.secondary, DEFAULTS.secondary);
assert.equal(t.fontFamily, 'Georgia, Times New Roman, serif');
assert.equal(t.buttonPadding, 'large');
assert.equal(t.shadow, 'none');

const nested = normalizeTheme({
  colors: { primary: '#112233' },
  theme: { titleSize: '2.5rem' }
});
assert.equal(nested.primary, '#112233');
assert.equal(nested.titleSize, '2.5rem');

const vars = cssVars(t);
assert.ok(vars.indexOf('--viz-primary:#aabbcc') >= 0);
assert.ok(vars.indexOf('--viz-font:Georgia') >= 0);
assert.ok(vars.indexOf('--viz-btn-pad-y:12px') >= 0);
assert.ok(vars.indexOf('--viz-shadow:none') >= 0);

const html = applyThemeVars('<article class="agent-viz-layout"><style>.x{--viz-primary:#111111}</style></article>', t);
assert.ok(html.indexOf('data-viz-theme="1"') >= 0);
assert.ok(html.indexOf('--viz-primary:#aabbcc') >= 0);
assert.ok(html.lastIndexOf('data-viz-theme') > html.indexOf('.x{'));
const again = applyThemeVars(html, { primary: '#000000' });
assert.equal(again.split('data-viz-theme="1"').length, 2);

const c = colorsOf({ primary: '#fff' });
assert.equal(c.primary, '#ffffff');
assert.equal(c.background, DEFAULTS.background);

console.log('siteTheme.test.js ok');
