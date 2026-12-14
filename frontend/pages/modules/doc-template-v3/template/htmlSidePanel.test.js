const assert = require('assert');

async function run() {
  const { SIDE_TABS, sideTabOf, default: HtmlSidePanel } = await import('./htmlSidePanel.js');
  assert.deepEqual(SIDE_TABS.map((tab) => tab.id), [
    'properties', 'dimensions', 'placement', 'style', 'data'
  ]);
  assert.equal(sideTabOf('configuration').id, 'properties');
  assert.equal(sideTabOf('dimension').id, 'dimensions');
  assert.equal(sideTabOf('display').id, 'placement');
  assert.equal(sideTabOf('attributs').id, 'style');
  assert.equal(sideTabOf('variables').id, 'data');
  assert.equal(sideTabOf('unknown').id, 'properties');

  const panel = new HtmlSidePanel({});
  let paints = 0;
  let varsPaints = 0;
  panel.paint = () => { paints += 1; };
  panel.paintVars = () => { varsPaints += 1; };
  panel.tab = 'data';
  panel.setVarsState({ vars: [] });
  assert.equal(paints, 0, 'setVarsState ne reconstruit pas tout l’inspecteur');
  panel.varsHost = {};
  panel.setVarsState({ vars: [{ key: 'a' }] });
  assert.equal(varsPaints, 1);
  assert.equal(paints, 0);
  console.log('htmlSidePanel.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
