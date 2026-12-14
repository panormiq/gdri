const assert = require('assert');

async function run() {
  const { fallbackPageHtml, emptyPageHtml } = await import('./crudPageHtml.js');
  const { addPage, defaultProject } = await import('./crudProject.js');

  const page = { id: 'stats', label: 'Stats', view: 'list' };
  const fallback = fallbackPageHtml(page);
  assert.ok(fallback.indexOf('data-viz-page="stats"') >= 0);
  assert.ok(fallback.indexOf('agent-viz-layout') >= 0);
  assert.ok(fallback.indexOf('data-hook="data"') >= 0);
  assert.equal((fallback.match(/<article/g) || []).length, 1);

  const project = addPage(defaultProject(), 'Stats');
  const shell = '<article class="agent-viz-layout" data-viz-page="accueil">'
    + '<style>.viz-top{color:#fff}</style>'
    + '<nav class="viz-app-nav">old</nav>'
    + '<section data-hook="data"><div class="viz-cards">cards</div></section>'
    + '</article>';
  const html = emptyPageHtml(page, project, shell);
  assert.ok(html.indexOf('data-viz-page="stats"') >= 0);
  assert.ok(html.indexOf('viz-cards') < 0);
  assert.ok(html.indexOf('Contenu de la page') >= 0);
  assert.ok(html.indexOf('Stats') >= 0);
  assert.ok(html.indexOf('.viz-top{color:#fff}') >= 0);
  assert.ok(html.indexOf('class="viz-app-nav"') >= 0);
  assert.equal((html.match(/<article/g) || []).length, 1);

  console.log('crudPageHtml.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
