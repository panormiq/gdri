const assert = require('assert');

async function run() {
  const {
    newPageOf,
    extraPagesOf,
    missingExtraPages,
    removedExtraSiblings,
    pageCreatePayload
  } = await import('./crudPageCreate.js');
  const { defaultProject } = await import('./crudProject.js');

  const out = newPageOf(defaultProject(), 'Stats');
  assert.equal(out.page.label, 'Stats');
  assert.equal(out.page.productionTemplateId, 'page:stats');
  assert.equal(extraPagesOf(out.project).length, 1);
  assert.equal(missingExtraPages(out.project, []).length, 1);
  assert.equal(missingExtraPages(out.project, [
    { productionTemplateId: 'page:stats' }
  ]).length, 0);

  const payload = pageCreatePayload(out.page, out.project, '');
  assert.equal(payload.kind, 'html');
  assert.equal(payload.productionTemplateId, 'page:stats');
  assert.ok(payload.content.indexOf('data-viz-page="stats"') >= 0);
  assert.equal((payload.content.match(/<article/g) || []).length, 1);

  const stale = removedExtraSiblings(defaultProject(), [
    { productionTemplateId: 'page:stats', _id: '1' },
    { productionTemplateId: 'page-layout', _id: '2' }
  ]);
  assert.equal(stale.length, 1);
  assert.equal(stale[0]._id, '1');

  console.log('crudPageCreate.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
