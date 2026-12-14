const assert = require('assert');

async function run() {
  const {
    CRUD_EDITOR_PAGES,
    CRUD_EDITOR_WIDGETS,
    isCrudProdId,
    siblingByProdId
  } = await import('./crudEditorPages.js');
  assert.equal(CRUD_EDITOR_PAGES.length, 3);
  assert.equal(CRUD_EDITOR_PAGES[0].productionTemplateId, 'page-layout');
  assert.equal(CRUD_EDITOR_WIDGETS.length, 2);
  assert.equal(isCrudProdId('page-layout'), true);
  assert.equal(isCrudProdId('page:stats'), true);
  assert.equal(isCrudProdId('mail-in'), false);
  const found = siblingByProdId([
    { _id: '1', productionTemplateId: 'collection-form' },
    { _id: '2', productionTemplateId: 'page-layout' }
  ], 'page-layout');
  assert.equal(found._id, '2');
  console.log('crudEditorPages.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
