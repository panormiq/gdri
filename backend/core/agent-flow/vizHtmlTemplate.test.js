const assert = require('assert');
const {
  VIZ_HTML_IDS,
  catalogVizHtmlTemplates,
  productionIdOf,
  renderVizLayout,
  charteOfTemplateDoc
} = require('./vizHtmlTemplate');

assert.equal(VIZ_HTML_IDS.length, 5);
assert.ok(catalogVizHtmlTemplates().every((t) => /^(CRUD|Page|Liste|Item)/.test(String(t.title || ''))));
assert.equal(productionIdOf({ productionTemplateId: 'collection-card' }), 'collection-card');

const custom = renderVizLayout('collection-card', { page_title: 'Demo', cards_html: '<b>X</b>' }, '<h1>{{page_title}}</h1>{{cards_html}}');
assert.ok(custom.indexOf('Demo') >= 0);
assert.ok(custom.indexOf('<b>X</b>') >= 0);

const fallback = renderVizLayout('collection-card', { page_title: 'Demo', cards_html: '<b>X</b>' }, '');
assert.ok(fallback.indexOf('viz-collection') >= 0);
assert.ok(fallback.indexOf('<b>X</b>') >= 0);

const fromProject = charteOfTemplateDoc({
  generalStyles: { crudProject: { charte: { presetId: 'clair', theme: { primary: '#2563eb' } } } }
});
assert.equal(fromProject.presetId, 'clair');
assert.equal(charteOfTemplateDoc({ generalStyles: { htmlCharte: { presetId: 'sombre' } } }).presetId, 'sombre');
assert.equal(charteOfTemplateDoc(null), null);

console.log('vizHtmlTemplate.test.js ok');
