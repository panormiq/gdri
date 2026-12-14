/**
 * Projet CRUD : une variante de liste, des items, des pages, une charte.
 */

import { defaultCharte, normalizeCharte } from './htmlCharte.js?v=1';

export const CRUD_VARIANTS = [
  { id: 'tabs', label: 'Onglets', productionTemplateId: 'collection-tabs' },
  { id: 'cards', label: 'Cards', productionTemplateId: 'collection-card' }
];

export const CRUD_ITEM_KINDS = [
  { id: 'fiche', label: 'Fiche', productionTemplateId: 'collection-items' },
  { id: 'creer', label: 'Créer', productionTemplateId: 'collection-form' }
];

const CRUD_PROD_IDS = {
  'page-layout': true,
  'collection-card': true,
  'collection-items': true,
  'collection-tabs': true,
  'collection-form': true
};

export function isExtraPageProdId(id) {
  return String(id || '').indexOf('page:') === 0;
}

export function extraPageProdId(pageId) {
  const id = String(pageId || '').trim();
  return id ? 'page:' + id : '';
}

export function extraPageIdOfProd(prodId) {
  const id = String(prodId || '');
  return isExtraPageProdId(id) ? id.slice(5) : '';
}

export function isCrudProdId(id) {
  const s = String(id || '');
  return !!CRUD_PROD_IDS[s] || isExtraPageProdId(s);
}

export function isCrudInner(id) {
  const s = String(id || '');
  return s === 'collection-card' || s === 'collection-items'
    || s === 'collection-tabs' || s === 'collection-form';
}

export function siblingByProdId(templates, prodId) {
  const want = String(prodId || '');
  if (!want) return null;
  return (templates || []).find((t) => String(t.productionTemplateId || '') === want) || null;
}

export function defaultProject() {
  return {
    variant: 'tabs',
    pages: [
      { id: 'accueil', label: 'Accueil', view: 'list', items: [] },
      { id: 'focus', label: 'Fiche', view: 'focus', items: ['fiche'] },
      { id: 'creer', label: 'Créer', view: 'create', items: ['creer'] }
    ],
    items: [
      { id: 'fiche', label: 'Fiche', kind: 'fiche' },
      { id: 'creer', label: 'Créer', kind: 'creer' }
    ],
    charte: defaultCharte()
  };
}

function slugify(label, used) {
  const have = used && typeof used === 'object' ? used : {};
  let base = String(label || 'page')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'page';
  let id = base;
  let n = 2;
  while (have[id]) {
    id = base + '-' + n;
    n += 1;
  }
  return id;
}

function copy(project) {
  return JSON.parse(JSON.stringify(project || defaultProject()));
}

export function normalizeProject(raw) {
  const base = defaultProject();
  const src = raw && typeof raw === 'object' ? raw : {};
  const variant = CRUD_VARIANTS.some((v) => v.id === src.variant) ? src.variant : 'tabs';
  const items = Array.isArray(src.items)
    ? src.items.map((it, i) => {
      const kind = it && (it.kind === 'creer' ? 'creer' : 'fiche');
      const id = String((it && it.id) || kind + '-' + i);
      return {
        id,
        label: String((it && it.label) || (kind === 'creer' ? 'Créer' : 'Fiche')),
        kind
      };
    })
    : base.items.slice();
  const known = {};
  items.forEach((it) => { known[it.id] = true; });
  const pages = Array.isArray(src.pages)
    ? src.pages.map((p, i) => {
      const id = String((p && p.id) || 'page-' + i);
      const view = p && (p.view === 'focus' || p.view === 'create' || p.view === 'list')
        ? p.view
        : (id === 'focus' ? 'focus' : id === 'creer' ? 'create' : 'list');
      const attached = Array.isArray(p && p.items) ? p.items.filter((x) => known[x] || x === 'list') : [];
      const stored = String((p && p.productionTemplateId) || '').trim();
      return {
        id,
        label: String((p && p.label) || id),
        view,
        items: attached,
        productionTemplateId: stored || defaultPageProdId(id, view)
      };
    })
    : base.pages.slice();
  return { variant, pages, items, charte: normalizeCharte(src.charte) };
}

export function variantOf(project) {
  const id = String((project && project.variant) || 'tabs');
  return CRUD_VARIANTS.find((v) => v.id === id) || CRUD_VARIANTS[0];
}

export function setVariant(project, variantId) {
  const next = copy(normalizeProject(project));
  if (CRUD_VARIANTS.some((v) => v.id === variantId)) next.variant = variantId;
  return next;
}

export function addPage(project, label) {
  const next = copy(normalizeProject(project));
  const used = {};
  next.pages.forEach((p) => { used[p.id] = true; });
  const name = String(label || '').trim() || 'Page';
  const id = slugify(name, used);
  next.pages.push({
    id,
    label: name,
    view: 'list',
    items: [],
    productionTemplateId: extraPageProdId(id)
  });
  return next;
}

export function removePage(project, pageId) {
  const next = copy(normalizeProject(project));
  const id = String(pageId || '');
  if (id === 'accueil') return next;
  if (next.pages.length < 2) return next;
  next.pages = next.pages.filter((p) => p.id !== id);
  return next;
}

export function addItem(project, kind, label) {
  const next = copy(normalizeProject(project));
  const k = kind === 'creer' ? 'creer' : 'fiche';
  const used = {};
  next.items.forEach((it) => { used[it.id] = true; });
  const name = String(label || '').trim() || (k === 'creer' ? 'Créer' : 'Fiche');
  next.items.push({
    id: slugify(name, used),
    label: name,
    kind: k
  });
  return next;
}

export function removeItem(project, itemId) {
  const next = copy(normalizeProject(project));
  const id = String(itemId || '');
  next.items = next.items.filter((it) => it.id !== id);
  next.pages.forEach((p) => {
    p.items = (p.items || []).filter((x) => x !== id);
  });
  return next;
}

export function attachItem(project, pageId, itemId) {
  const next = copy(normalizeProject(project));
  const page = next.pages.find((p) => p.id === pageId);
  const item = next.items.find((it) => it.id === itemId);
  if (!page || !item) return next;
  if (page.items.indexOf(item.id) < 0) page.items.push(item.id);
  if (page.id !== 'accueil' && page.view === 'list') {
    page.view = item.kind === 'creer' ? 'create' : 'focus';
  }
  return next;
}

export function detachItem(project, pageId, itemId) {
  const next = copy(normalizeProject(project));
  const page = next.pages.find((p) => p.id === pageId);
  if (!page) return next;
  const id = String(itemId || '');
  page.items = (page.items || []).filter((x) => x !== id);
  if (!page.items.length && page.id !== 'accueil' && page.id !== 'focus' && page.id !== 'creer') {
    page.view = 'list';
  }
  return next;
}

export function renamePage(project, pageId, label) {
  const next = copy(normalizeProject(project));
  const page = next.pages.find((p) => p.id === pageId);
  if (!page) return next;
  const name = String(label || '').trim();
  if (name) page.label = name;
  return next;
}

export function setPageView(project, pageId, view) {
  const next = copy(normalizeProject(project));
  const page = next.pages.find((p) => p.id === pageId);
  if (!page) return next;
  if (view === 'focus' || view === 'create' || view === 'list') page.view = view;
  return next;
}

export function renameItem(project, itemId, label) {
  const next = copy(normalizeProject(project));
  const item = next.items.find((it) => it.id === itemId);
  if (!item) return next;
  const name = String(label || '').trim();
  if (name) item.label = name;
  return next;
}

export function setItemKind(project, itemId, kind) {
  const next = copy(normalizeProject(project));
  const item = next.items.find((it) => it.id === itemId);
  if (!item) return next;
  item.kind = kind === 'creer' ? 'creer' : 'fiche';
  return next;
}

export function setItemPages(project, itemId, pageIds) {
  const next = copy(normalizeProject(project));
  const item = next.items.find((it) => it.id === itemId);
  if (!item) return next;
  const want = {};
  (pageIds || []).forEach((id) => { want[String(id)] = true; });
  next.pages.forEach((p) => {
    p.items = (p.items || []).filter((x) => x !== item.id);
    if (want[p.id]) p.items.push(item.id);
  });
  return next;
}

export function pagesOfItem(project, itemId) {
  const spec = normalizeProject(project);
  const id = String(itemId || '');
  return spec.pages.filter((p) => (p.items || []).indexOf(id) >= 0).map((p) => p.id);
}

export function productionIdOfKind(kind) {
  const found = CRUD_ITEM_KINDS.find((k) => k.id === kind);
  return found ? found.productionTemplateId : 'collection-items';
}

function defaultPageProdId(id, view) {
  const pageId = String(id || '');
  if (pageId === 'focus' || view === 'focus') return 'collection-items';
  if (pageId === 'creer' || view === 'create') return 'collection-form';
  if (pageId && pageId !== 'accueil' && view === 'list') return extraPageProdId(pageId);
  return 'page-layout';
}

export function pageProdIdOf(page) {
  const stored = String((page && page.productionTemplateId) || '').trim();
  if (stored) return stored;
  return defaultPageProdId(String((page && page.id) || ''), page && page.view);
}

export function pageIdOfProd(prodId, project) {
  const id = String(prodId || '');
  if (id === 'collection-items') return 'focus';
  if (id === 'collection-form') return 'creer';
  const extra = extraPageIdOfProd(id);
  if (extra) return extra;
  const spec = normalizeProject(project);
  const match = spec.pages.find((p) => pageProdIdOf(p) === id);
  if (match) return match.id;
  const list = spec.pages.find((p) => p.view === 'list' && pageProdIdOf(p) === 'page-layout');
  return (list && list.id) || 'accueil';
}

export function htmlByProdId(templates) {
  const map = {};
  (templates || []).forEach((t) => {
    const prod = String((t && t.productionTemplateId) || '');
    if (!prod) return;
    map[prod] = (t && t.content) || '';
  });
  return map;
}

export function navHtml(project, active) {
  const spec = normalizeProject(project);
  const current = String(active || 'accueil');
  const btns = spec.pages.map((p) => {
    const on = p.id === current ? ' is-active' : '';
    return `<button type="button" class="viz-app-nav-btn${on}" data-viz-nav="page" data-viz-page="${p.id}" data-viz-view="${p.view}" data-viz-hook="data">${p.label}</button>`;
  }).join('');
  const actions = ''
    + '<button type="button" class="viz-app-nav-btn" data-viz-crud="create" data-viz-hook="data" data-viz-then-page="focus" data-viz-then-view="focus">Enregistrer</button>'
    + '<button type="button" class="viz-app-nav-btn" data-viz-crud="save" data-viz-hook="data">Sauver</button>'
    + '<button type="button" class="viz-app-nav-btn viz-app-nav-btn-danger" data-viz-crud="delete" data-viz-hook="data">Supprimer</button>';
  return `<nav class="viz-app-nav" aria-label="Pages du projet"><p class="viz-app-nav-kicker">Projet</p>${btns}<p class="viz-app-nav-kicker viz-app-nav-kicker-fiche">Formulaire</p>${actions}</nav>`;
}

export function replaceNav(html, project, active) {
  const s = String(html || '');
  const nav = navHtml(project, active);
  if (/<nav class="viz-app-nav"/i.test(s)) {
    return s.replace(/<nav class="viz-app-nav"[^>]*>[\s\S]*?<\/nav>/i, nav);
  }
  return s;
}

export function projectOfTemplate(template) {
  const gs = template && template.generalStyles;
  return normalizeProject(gs && gs.crudProject);
}
