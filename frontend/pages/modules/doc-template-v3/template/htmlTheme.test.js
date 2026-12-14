const assert = require('assert');

async function run() {
  const {
    DEFAULTS,
    normalizeTheme,
    cssVars,
    themeCss,
    presetOf,
    clonePresetTheme,
    THEME_PRESETS,
    themesEqual,
    CHARTE_TABS,
    THEME_GROUPS
  } = await import('./htmlTheme.js');

  assert.equal(THEME_PRESETS.length, 3);
  assert.equal(presetOf('clair').id, 'clair');
  assert.equal(presetOf('nope').id, 'sombre');
  const t = normalizeTheme({ primary: '#abc', buttonPadding: 'large' });
  assert.equal(t.primary, '#aabbcc');
  assert.equal(t.secondary, DEFAULTS.secondary);
  assert.equal(t.buttonPadding, 'large');
  const vars = cssVars(t);
  assert.ok(vars.indexOf('--viz-primary:#aabbcc') >= 0);
  assert.ok(vars.indexOf('--viz-btn-pad-y:12px') >= 0);
  assert.ok(themeCss(t).indexOf('.agent-viz-layout') >= 0);
  assert.equal(themesEqual(clonePresetTheme('sombre'), DEFAULTS), true);
  assert.equal(themesEqual(clonePresetTheme('clair'), DEFAULTS), false);
  const compact = clonePresetTheme('compact');
  assert.equal(compact.spacing, 'compact');
  assert.equal(compact.primary, DEFAULTS.primary);
  assert.equal(CHARTE_TABS[0].id, 'preset');
  assert.equal(CHARTE_TABS.length, THEME_GROUPS.length + 1);
  assert.ok(CHARTE_TABS.find((t) => t.id === 'palette' && t.label === 'Couleurs'));
  console.log('htmlTheme.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
