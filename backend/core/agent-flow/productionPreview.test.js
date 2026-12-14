const assert = require('assert');
const { previewProductionTemplate } = require('./productionPreview');

assert.equal(previewProductionTemplate('prompt-intention'), '');

const page = previewProductionTemplate('page-layout');
assert.ok(page.indexOf('data-hook="data"') >= 0);
assert.ok(page.indexOf('viz-card-hit') >= 0);
assert.ok(page.indexOf('viz-app-nav') >= 0);
assert.ok(page.indexOf('data-viz-page="accueil"') >= 0);
assert.ok(page.indexOf('data-viz-crud="save"') >= 0);
assert.ok(page.indexOf('data-viz-crud="delete"') >= 0);
assert.ok(page.indexOf('data-viz-crud="create"') >= 0);
assert.ok(page.indexOf('--viz-primary') >= 0);
assert.ok(page.indexOf('--viz-font') >= 0);

assert.ok(previewProductionTemplate('collection-card').indexOf('viz-card-hit') >= 0);
assert.ok(previewProductionTemplate('collection-items').indexOf('viz-table') >= 0);
assert.ok(previewProductionTemplate('collection-tabs').indexOf('viz-tab') >= 0);
assert.ok(previewProductionTemplate('collection-form').indexOf('viz-form-sheet') >= 0);
assert.ok(previewProductionTemplate('palette-button').indexOf('pb-btn') >= 0);

console.log('productionPreview.test.js ok');
