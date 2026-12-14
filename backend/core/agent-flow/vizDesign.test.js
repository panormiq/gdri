const assert = require('assert');
const { normalizeDesign, applyDesignTokens, buildDesignHtml } = require('./vizDesign');

const d = normalizeDesign({
  primary: '#112233',
  fontFamily: 'Georgia, Times New Roman, serif',
  buttonRadius: '999px'
});
assert.equal(d.colors.primary, '#112233');
assert.equal(d.theme.fontFamily, 'Georgia, Times New Roman, serif');
assert.equal(d.theme.buttonRadius, '999px');

const html = buildDesignHtml(d);
assert.ok(html.indexOf('--viz-primary:#112233') >= 0);
assert.ok(html.indexOf('--viz-font:Georgia') >= 0);
assert.ok(html.indexOf('--viz-radius-btn:999px') >= 0);

const themed = applyDesignTokens(
  '<article class="agent-viz-layout"><style>.x{color:red}</style>ok</article>',
  d
);
assert.ok(themed.indexOf('data-viz-theme="1"') >= 0);
assert.ok(themed.indexOf('--viz-primary:#112233') >= 0);
assert.ok(themed.indexOf('ok') >= 0);

console.log('vizDesign.test.js ok');
