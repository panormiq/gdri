const assert = require('assert');

async function run() {
  const HtmlNavPanel = (await import('./htmlNavPanel.js')).default;
  const panel = new HtmlNavPanel({});
  panel.setProject({ variant: 'cards', pages: [{ id: 'accueil', label: 'Accueil' }] });
  assert.equal(panel.project.variant, 'cards');
  panel.setCurrentProdId('page-layout');
  assert.equal(panel.currentProdId, 'page-layout');
  const home = panel.outlineOpts({ id: 'accueil' });
  assert.equal(home.listExplorer, true);
  assert.ok(home.variants.length > 0);
  const extra = panel.outlineOpts({ id: 'stats' });
  assert.equal(extra.listExplorer, false);
  assert.equal(extra.variants.length, 0);
  console.log('htmlNavPanel.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
