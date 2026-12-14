const assert = require('assert');

async function run() {
  const { CHARTE_TABS, THEME_GROUPS } = await import('./htmlTheme.js');
  assert.equal(CHARTE_TABS[0].id, 'preset');
  assert.ok(CHARTE_TABS.find((t) => t.id === 'palette' && t.label === 'Couleurs'));
  assert.ok(CHARTE_TABS.find((t) => t.id === 'type'));
  assert.ok(CHARTE_TABS.find((t) => t.id === 'buttons'));
  assert.equal(CHARTE_TABS.length, THEME_GROUPS.length + 1);
  console.log('htmlChartePanel.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
