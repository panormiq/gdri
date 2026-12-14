/**
 * Lien d’un bouton : ouvrir une page, ou action CRUD (+ page ensuite).
 */

export const LINK_KINDS = [
  { id: '', label: 'Aucune' },
  { id: 'page', label: 'Ouvrir une page' },
  { id: 'create', label: 'Enregistrer (nouvel élément)' },
  { id: 'save', label: 'Sauver (fiche ouverte)' },
  { id: 'delete', label: 'Supprimer' }
];

export const DEFAULT_PAGES = [
  { id: 'accueil', label: 'Accueil', view: 'list' },
  { id: 'focus', label: 'Fiche', view: 'focus' },
  { id: 'creer', label: 'Créer', view: 'create' }
];

const LINK_ATTRS = [
  'data-viz-nav',
  'data-viz-page',
  'data-viz-view',
  'data-viz-crud',
  'data-viz-then-page',
  'data-viz-then-view'
];

function attr(el, name) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  return String(el.getAttribute(name) || '');
}

export function isLinkable(el) {
  const tag = String((el && el.tagName) || '').toLowerCase();
  if (tag !== 'button' && tag !== 'a') return false;
  const nav = attr(el, 'data-viz-nav');
  return nav !== 'tab' && nav !== 'item';
}

export function pagesOf(list) {
  if (Array.isArray(list) && list.length) {
    return list.map((p) => {
      const id = String((p && p.id) || '').trim();
      const view = p && (p.view === 'focus' || p.view === 'create' || p.view === 'list')
        ? p.view
        : (id === 'focus' ? 'focus' : id === 'creer' ? 'create' : 'list');
      return {
        id,
        label: String((p && p.label) || id),
        view
      };
    }).filter((p) => p.id);
  }
  return DEFAULT_PAGES.slice();
}

export function viewOfPage(pages, pageId) {
  const id = String(pageId || '');
  const found = pagesOf(pages).find((p) => p.id === id);
  if (found && found.view) return found.view;
  if (id === 'creer') return 'create';
  if (id === 'focus') return 'focus';
  return 'list';
}

export function readLink(el) {
  const nav = attr(el, 'data-viz-nav');
  const crud = attr(el, 'data-viz-crud');
  const page = attr(el, 'data-viz-page');
  const view = attr(el, 'data-viz-view');
  const thenPage = attr(el, 'data-viz-then-page');
  const thenView = attr(el, 'data-viz-then-view');
  if (nav === 'page' || (page && nav !== 'tab' && nav !== 'item')) {
    return {
      kind: 'page',
      page: page || 'accueil',
      view: view || viewOfPage(null, page || 'accueil'),
      thenPage,
      thenView
    };
  }
  if (nav === 'list') {
    return { kind: 'page', page: 'accueil', view: 'list', thenPage, thenView };
  }
  if (crud === 'save' || crud === 'delete' || crud === 'create') {
    return { kind: crud, page: '', view: '', thenPage, thenView };
  }
  return { kind: '', page: '', view: '', thenPage, thenView };
}

export function applyLink(el, spec, pages) {
  if (!el || typeof el.setAttribute !== 'function') return;
  const catalog = pagesOf(pages);
  const kind = String((spec && spec.kind) || '');
  const thenId = String((spec && spec.thenPage) || '').trim();
  LINK_ATTRS.forEach((name) => {
    if (typeof el.removeAttribute === 'function') el.removeAttribute(name);
  });
  if (!kind) return;
  if (!attr(el, 'data-viz-hook')) el.setAttribute('data-viz-hook', 'data');
  if (kind === 'page') {
    const want = String((spec && spec.page) || 'accueil') || 'accueil';
    const found = catalog.find((p) => p.id === want);
    const id = found ? found.id : want;
    const view = (found && found.view) || (spec && spec.view) || viewOfPage(catalog, id);
    el.setAttribute('data-viz-nav', 'page');
    el.setAttribute('data-viz-page', id);
    el.setAttribute('data-viz-view', view);
    return;
  }
  if (kind === 'save' || kind === 'delete' || kind === 'create') {
    el.setAttribute('data-viz-crud', kind);
    if (thenId) {
      const found = catalog.find((p) => p.id === thenId);
      el.setAttribute('data-viz-then-page', found ? found.id : thenId);
      const view = (found && found.view) || (spec && spec.thenView) || viewOfPage(catalog, thenId);
      if (view) el.setAttribute('data-viz-then-view', view);
    }
  }
}
