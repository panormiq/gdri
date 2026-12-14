/**
 * Pages du projet CRUD (barre à droite).
 * EXPOSE : window.AgentVizNavPages
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AgentVizNavPages = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var PAGES = ['accueil', 'focus', 'creer'];

  function viewOf(pageId, view) {
    var v = String(view || '');
    if (v === 'create' || v === 'focus' || v === 'list') return v;
    var id = String(pageId || '');
    if (id === 'creer') return 'create';
    if (id === 'focus') return 'focus';
    return 'list';
  }

  function setActivePage(root, pageId) {
    var id = String(pageId || 'accueil') || 'accueil';
    if (root && root.setAttribute) root.setAttribute('data-viz-page', id);
    var article = root && root.querySelector && (
      root.querySelector('.agent-viz-layout') || root.querySelector('[data-viz-app]')
    );
    if (article && article.setAttribute) article.setAttribute('data-viz-page', id);
    var scope = root && root.querySelectorAll ? root : null;
    if (!scope) return id;
    scope.querySelectorAll('[data-viz-nav="page"]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-viz-page') === id);
    });
    return id;
  }

  function firstItemId(views) {
    var items = views && views.items;
    if (!items || typeof items !== 'object') return '';
    var keys = Object.keys(items);
    return keys.length ? String(keys[0]) : '';
  }

  function emptyFocusHtml() {
    return '<p class="viz-empty">Choisissez un élément dans Accueil.</p>';
  }

  function showPage(root, host, views, pageId, itemId, setHookHtml, view) {
    var id = setActivePage(root, pageId);
    var kind = viewOf(id, view);
    var html = '';
    var extra = views && views.pages && views.pages[id];
    if (kind === 'create') html = (views && views.create) || '';
    else if (kind === 'focus') {
      var want = String(itemId || '').trim() || firstItemId(views);
      html = (views && views.items && want && views.items[want]) || emptyFocusHtml();
    } else if (id !== 'accueil' && extra) html = extra;
    else html = (views && views.list) || '';
    if (typeof setHookHtml === 'function' && host) setHookHtml(host, html);
    return id;
  }

  return {
    PAGES: PAGES,
    viewOf: viewOf,
    setActivePage: setActivePage,
    firstItemId: firstItemId,
    emptyFocusHtml: emptyFocusHtml,
    showPage: showPage
  };
});
