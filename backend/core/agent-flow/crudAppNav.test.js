const assert = require('assert');
const { CRUD_PAGES, crudNavHtml, ensureCrudNav } = require('./crudAppNav');

assert.equal(CRUD_PAGES.length, 3);
assert.ok(crudNavHtml().indexOf('data-viz-nav="page"') >= 0);
assert.ok(crudNavHtml().indexOf('Accueil') >= 0);
assert.ok(crudNavHtml().indexOf('data-viz-view="list"') >= 0);
assert.ok(crudNavHtml('focus').indexOf('data-viz-view="focus"') >= 0);
assert.ok(crudNavHtml().indexOf('data-viz-crud="delete"') >= 0);
assert.ok(crudNavHtml().indexOf('data-viz-crud="create"') >= 0);
assert.ok(crudNavHtml().indexOf('Enregistrer') >= 0);
assert.ok(crudNavHtml().indexOf('Sauver') >= 0);
assert.ok(crudNavHtml().indexOf('Supprimer') >= 0);
assert.ok(crudNavHtml('creer').indexOf('data-viz-page="creer"') >= 0);

function navCount(html) {
  return (String(html || '').match(/<nav class="viz-app-nav"/g) || []).length;
}

const withNav = ensureCrudNav('<article class="agent-viz-layout"><nav class="viz-app-nav"></nav></article>');
assert.equal(navCount(withNav), 1);
assert.ok(withNav.indexOf('data-viz-crud="save"') >= 0);

const already = ensureCrudNav(crudNavHtml('focus'));
assert.ok(already.indexOf('data-viz-page="focus"') >= 0);
assert.equal(navCount(already), 1);

const injected = ensureCrudNav(
  '<article class="agent-viz-layout"><header class="viz-top">X</header><section data-hook="data">Y</section></article>'
);
assert.ok(injected.indexOf('viz-app-nav') >= 0);
assert.ok(injected.indexOf('viz-app-body') >= 0);
assert.ok(injected.indexOf('data-hook="data"') >= 0);
assert.ok(injected.indexOf('>Y<') >= 0 || injected.indexOf('Y</section>') >= 0);

console.log('crudAppNav.test.js ok');
