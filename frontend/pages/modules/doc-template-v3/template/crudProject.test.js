const assert = require('assert');

async function run() {
  const {
    defaultProject,
    normalizeProject,
    setVariant,
    addPage,
    removePage,
    addItem,
    removeItem,
    attachItem,
    detachItem,
    renameItem,
    renamePage,
    setItemKind,
    setItemPages,
    pagesOfItem,
    variantOf,
    navHtml,
    replaceNav,
    isCrudInner,
    isCrudProdId,
    isExtraPageProdId,
    extraPageProdId,
    pageProdIdOf,
    pageIdOfProd,
    htmlByProdId
  } = await import('./crudProject.js');

  assert.equal(isCrudInner('collection-tabs'), true);
  assert.equal(isCrudInner('page-layout'), false);
  assert.equal(isCrudProdId('page-layout'), true);

  const base = defaultProject();
  assert.equal(base.variant, 'tabs');
  assert.equal(base.charte.presetId, 'sombre');
  assert.ok(base.charte.theme.primary);
  assert.equal(base.pages.length, 3);
  assert.equal(base.items.length, 2);
  assert.equal(variantOf(base).productionTemplateId, 'collection-tabs');

  const cards = setVariant(base, 'cards');
  assert.equal(cards.variant, 'cards');
  assert.equal(variantOf(cards).productionTemplateId, 'collection-card');

  const withPage = addPage(base, 'Stats');
  assert.ok(withPage.pages.some((p) => p.label === 'Stats'));
  const stats = withPage.pages.find((p) => p.label === 'Stats');
  assert.equal(pageProdIdOf(stats), 'page:stats');
  assert.equal(pageIdOfProd('page:stats', withPage), 'stats');
  assert.equal(isExtraPageProdId('page:stats'), true);
  assert.equal(extraPageProdId('stats'), 'page:stats');
  assert.equal(isCrudProdId('page:stats'), true);
  assert.equal(isCrudInner('page:stats'), false);
  const noAccueil = removePage(withPage, 'accueil');
  assert.ok(noAccueil.pages.some((p) => p.id === 'accueil'));
  const noStats = removePage(withPage, withPage.pages.find((p) => p.label === 'Stats').id);
  assert.equal(noStats.pages.some((p) => p.label === 'Stats'), false);

  const extra = addItem(base, 'fiche', 'Coordonnées');
  assert.ok(extra.items.some((it) => it.label === 'Coordonnées'));
  const linked = attachItem(extra, 'focus', extra.items.find((it) => it.label === 'Coordonnées').id);
  assert.ok(linked.pages.find((p) => p.id === 'focus').items.length >= 2);
  const accueilLinked = attachItem(extra, 'accueil', extra.items.find((it) => it.label === 'Coordonnées').id);
  assert.equal(accueilLinked.pages.find((p) => p.id === 'accueil').view, 'list');
  const detached = detachItem(linked, 'focus', extra.items.find((it) => it.label === 'Coordonnées').id);
  assert.equal(detached.pages.find((p) => p.id === 'focus').items.includes(
    extra.items.find((it) => it.label === 'Coordonnées').id
  ), false);
  assert.ok(detached.items.some((it) => it.label === 'Coordonnées'));
  const trimmed = removeItem(linked, extra.items.find((it) => it.label === 'Coordonnées').id);
  assert.equal(trimmed.items.some((it) => it.label === 'Coordonnées'), false);

  const emptied = removeItem(removeItem(base, 'fiche'), 'creer');
  assert.equal(emptied.items.length, 0);
  assert.equal(normalizeProject(emptied).items.length, 0);

  const renamed = renameItem(base, 'fiche', 'Dossier');
  assert.equal(renamed.items.find((it) => it.id === 'fiche').label, 'Dossier');
  const typed = setItemKind(renamed, 'fiche', 'creer');
  assert.equal(typed.items.find((it) => it.id === 'fiche').kind, 'creer');
  const paged = setItemPages(base, 'fiche', ['accueil']);
  assert.deepEqual(pagesOfItem(paged, 'fiche'), ['accueil']);
  assert.equal(renamePage(base, 'focus', 'Élément').pages.find((p) => p.id === 'focus').label, 'Élément');

  const nav = navHtml(withPage, 'accueil');
  assert.ok(nav.indexOf('Stats') >= 0);
  assert.ok(nav.indexOf('data-viz-view="list"') >= 0);
  assert.ok(nav.indexOf('data-viz-crud="save"') >= 0);
  assert.ok(nav.indexOf('data-viz-crud="create"') >= 0);
  assert.ok(nav.indexOf('Enregistrer') >= 0);
  const replaced = replaceNav('<article><nav class="viz-app-nav">old</nav></article>', withPage, 'accueil');
  assert.ok(replaced.indexOf('Stats') >= 0);
  assert.equal(normalizeProject(null).variant, 'tabs');

  assert.equal(pageProdIdOf({ id: 'focus', view: 'focus' }), 'collection-items');
  assert.equal(pageProdIdOf({ id: 'creer', view: 'create' }), 'collection-form');
  assert.equal(pageProdIdOf({ id: 'accueil', view: 'list' }), 'page-layout');
  assert.equal(pageIdOfProd('collection-items'), 'focus');
  assert.equal(pageIdOfProd('collection-form'), 'creer');
  assert.equal(pageIdOfProd('page-layout', base), 'accueil');
  assert.equal(htmlByProdId([{ productionTemplateId: 'page-layout', content: '<p>a</p>' }])['page-layout'], '<p>a</p>');

  console.log('crudProject.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
