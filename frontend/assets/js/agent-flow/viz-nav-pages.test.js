/**
 * node frontend/assets/js/agent-flow/viz-nav-pages.test.js
 */
var assert = require('assert');
var pages = require('./viz-nav-pages.js');

assert.deepEqual(pages.PAGES, ['accueil', 'focus', 'creer']);
assert.equal(pages.emptyFocusHtml().indexOf('Accueil') >= 0, true);

var views = {
  list: '<div class="list">L</div>',
  create: '<div class="create">C</div>',
  items: { a: '<div class="item">A</div>' }
};
var hook = { inner: '' };
function setHook(host, html) { host.inner = html; }
var root = {
  attr: '',
  setAttribute: function (k, v) { if (k === 'data-viz-page') this.attr = v; },
  querySelectorAll: function () { return []; }
};

assert.equal(pages.showPage(root, hook, views, 'creer', '', setHook), 'creer');
assert.equal(hook.inner, views.create);
assert.equal(root.attr, 'creer');
assert.equal(pages.showPage(root, hook, views, 'focus', 'a', setHook), 'focus');
assert.equal(hook.inner, views.items.a);
assert.equal(pages.showPage(root, hook, views, 'accueil', '', setHook), 'accueil');
assert.equal(hook.inner, views.list);
assert.equal(pages.viewOf('stats', 'focus'), 'focus');
assert.equal(pages.showPage(root, hook, views, 'stats', '', setHook, 'list'), 'stats');
assert.equal(hook.inner, views.list);
views.pages = { stats: '<div class="stats">S</div>' };
assert.equal(pages.showPage(root, hook, views, 'stats', '', setHook, 'list'), 'stats');
assert.equal(hook.inner, views.pages.stats);
assert.equal(pages.showPage(root, hook, views, 'accueil', '', setHook, 'list'), 'accueil');
assert.equal(hook.inner, views.list);

var layoutRoot = {
  attr: '',
  setAttribute: function (k, v) { if (k === 'data-viz-page') this.attr = v; },
  querySelector: function (sel) {
    if (sel === '.agent-viz-layout' || sel === '[data-viz-app]') return this.article;
    return null;
  },
  querySelectorAll: function () { return []; },
  article: { attr: '', setAttribute: function (k, v) { if (k === 'data-viz-page') this.attr = v; } }
};
pages.setActivePage(layoutRoot, 'creer');
assert.equal(layoutRoot.attr, 'creer');
assert.equal(layoutRoot.article.attr, 'creer');

console.log('viz-nav-pages.test.js ok');
