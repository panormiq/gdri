/**
 * Page visualisation (racine) + contenu accroché aux hooks.
 * La page crée les trous (ex. data). L’enfant décide cards / onglets / items.
 * Le template ne fait que placer. Clic = remplacer le trou ou charger l’onglet.
 */

const { incomingNodes, nodeNextPortIds } = require('./flowGraph');
const {
  isConfigSurface,
  isVisualization,
  vizSurfaceOf,
  canvasNodes
} = require('./layerRoles');
const { asDataTable } = require('./dataTable');
const { formHtml, escapeHtml } = require('./fieldDisplay');
const { normalizeField } = require('../collection-contract/collectionFields');
const { getProductionTemplate } = require('./productionTemplates');
const { layoutHtmlOf, renderVizLayout } = require('./vizHtmlTemplate');
const { vizOpWired } = require('./vizOps');
const { ensureCrudNav } = require('./crudAppNav');
const {
  chromeOf,
  extraLocals,
  newItemTitle,
  noneLabel,
  unnamedItem,
  pluralLabel
} = require('./vizChrome');
const { contentLocals, pageTitleOf } = require('./vizCollectionLocals');

const PAGE_TEMPLATE_IDS = new Set(['page-layout']);
const CONTENT_TEMPLATE_IDS = new Set(['collection-card', 'collection-items', 'collection-tabs', 'collection-form']);
const DEFAULT_PAGE_HOOKS = ['data'];
const META_KEYS = new Set([
  '_id', 'id', 'values', 'createdAt', 'updatedAt', 'entrepriseId',
  '__agentFlowId', '__agentRunId', '__agentSourceRef', '__agentNodeId',
  'attachments', 'type', 'channel', 'resourceType'
]);

function vizTemplateId(node, config) {
  const cfg = config || (node && node.config) || {};
  return String(cfg.visualizationId || cfg.productionTemplateId || '').trim();
}

function sanitizeHookName(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

function hooksFromHtml(html) {
  const seen = {};
  const out = [];
  String(html || '').replace(/data-hook=["']([a-zA-Z0-9_-]+)["']/g, (_, name) => {
    const k = sanitizeHookName(name);
    if (!k || seen[k]) return '';
    seen[k] = true;
    out.push(k);
    return '';
  });
  return out;
}

function pageHooksOf(node, config) {
  const tid = vizTemplateId(node, config) || 'page-layout';
  const edited = String((config && (config.layoutHtml || config.templateHtml)) || '').trim();
  if (edited) {
    const fromEdited = hooksFromHtml(edited);
    if (fromEdited.length) return fromEdited;
  }
  const prod = getProductionTemplate(tid);
  if (prod && Array.isArray(prod.hooks) && prod.hooks.length) {
    return prod.hooks.map(sanitizeHookName).filter(Boolean);
  }
  const fromHtml = hooksFromHtml(prod && prod.html);
  return fromHtml.length ? fromHtml : DEFAULT_PAGE_HOOKS.slice();
}

function isPageViz(flow, node, config) {
  if (!isVisualization(node)) return false;
  const cfg = config || (node && node.config) || {};
  const surface = vizSurfaceOf({ ...node, config: { ...(node.config || {}), ...cfg } });
  if (isConfigSurface(surface)) return false;
  const tid = vizTemplateId(node, cfg);
  if (CONTENT_TEMPLATE_IDS.has(tid)) return false;
  if (surface && surface !== 'app') return false;
  const parents = incomingNodes(canvasNodes(flow), node.id).filter(isVisualization);
  if (parents.length) return false;
  return true;
}

function isContentViz(node, config) {
  if (!isVisualization(node)) return false;
  const cfg = config || (node && node.config) || {};
  return CONTENT_TEMPLATE_IDS.has(vizTemplateId(node, cfg));
}

function hooksCreatedByPages(flow) {
  const out = [];
  const seen = {};
  canvasNodes(flow).forEach((n) => {
    if (!isPageViz(flow, n)) return;
    pageHooksOf(n).forEach((hook) => {
      if (!hook || seen[hook]) return;
      seen[hook] = true;
      out.push({
        surface: hook,
        label: hook === 'data' ? 'Hook data' : ('Hook ' + hook),
        kind: 'page',
        scope: 'app',
        description: 'Trou créé par la page visualisation.'
      });
    });
  });
  return out;
}

function childrenOnHook(flow, hook) {
  const want = sanitizeHookName(hook);
  if (!want) return [];
  return canvasNodes(flow).filter((n) => {
    if (!isVisualization(n)) return false;
    return sanitizeHookName(vizSurfaceOf(n)) === want;
  });
}

/** Enfants accrochés à une page : la page les compose, il faut garder leurs données. */
function hookChildNodes(flow, node, config) {
  if (!isPageViz(flow, node, config)) return [];
  const out = [];
  const seen = {};
  pageHooksOf(node, config).forEach((hook) => {
    childrenOnHook(flow, hook).forEach((child) => {
      const id = child && child.id ? String(child.id) : '';
      if (!id || seen[id]) return;
      seen[id] = true;
      out.push(child);
    });
  });
  return out;
}

function collectionBag(context, config) {
  const prev = (context && context.previous) || {};
  const ns = prev.__ns && typeof prev.__ns === 'object' ? prev.__ns : {};
  const rawSlug = String(
    (config && config.map && config.map.collection)
    || (config && config.collectionSourceSlug)
    || ''
  ).trim();
  const slug = rawSlug.indexOf('.') >= 0 ? rawSlug.slice(0, rawSlug.indexOf('.')) : rawSlug;
  if (slug && ns[slug] && typeof ns[slug] === 'object') return ns[slug];
  const wantId = String((config && config.collectionId) || '').trim();
  if (wantId) {
    const keys = Object.keys(ns);
    for (let i = 0; i < keys.length; i += 1) {
      const bag = ns[keys[i]];
      if (bag && String(bag.collectionId || '') === wantId) return bag;
    }
  }
  return prev;
}

function itemsFromContext(context, config) {
  const bag = collectionBag(context, config);
  const msg = (context && context.message) || {};
  const fromBag = Array.isArray(bag.items) && bag.items.length
    ? bag.items
    : (Array.isArray(bag.modelRows) && bag.modelRows.length ? bag.modelRows : null);
  const fromMsg = Array.isArray(msg.items) && msg.items.length ? msg.items : null;
  const list = fromBag || fromMsg;
  if (list && list.length) return list;
  const src = bag && typeof bag === 'object' ? bag : {};
  try {
    const table = asDataTable(src);
    const items = Array.isArray(table.items) ? table.items : [];
    if (items.length > 1 || (items.length === 1 && (items[0].id || items[0]._id || items[0].name))) {
      return items;
    }
    if (items.length) return items;
  } catch (_) { /* fallback rows */ }
  if (config && Array.isArray(config.modelRows) && config.modelRows.length) return config.modelRows;
  return [];
}

function flattenRow(row) {
  if (!row || typeof row !== 'object') return {};
  const nested = row.values && typeof row.values === 'object' ? row.values : {};
  const out = { ...nested };
  Object.keys(row).forEach((key) => {
    if (META_KEYS.has(key) || key === 'values') return;
    if (out[key] == null) out[key] = row[key];
  });
  if (row._id != null && out.id == null) out.id = String(row._id);
  return out;
}

function itemIdOf(row, index) {
  if (row && row._id != null && String(row._id).trim()) return String(row._id);
  if (row && row.id != null && String(row.id).trim()) return String(row.id);
  const flat = flattenRow(row);
  if (flat._id != null && String(flat._id).trim()) return String(flat._id);
  if (flat.id != null && String(flat.id).trim()) return String(flat.id);
  return 'i' + index;
}

function listItemIds(items) {
  const used = {};
  return (Array.isArray(items) ? items : []).map((row, i) => {
    let id = itemIdOf(row, i);
    if (!id || used[id]) id = String(id || 'i') + '-' + i;
    used[id] = true;
    return id;
  });
}

function localFieldKey(path) {
  const s = String(path || '').trim();
  const i = s.lastIndexOf('.');
  return i >= 0 ? s.slice(i + 1) : s;
}

function mappedSource(config, keys) {
  const cfg = config && typeof config === 'object' ? config : {};
  const map = cfg.map && typeof cfg.map === 'object' ? cfg.map : {};
  const list = Array.isArray(keys) ? keys : [keys];
  for (let i = 0; i < list.length; i += 1) {
    const k = String(list[i] || '').trim();
    if (!k) continue;
    const raw = map[k] || cfg[k];
    if (raw != null && String(raw).trim()) return localFieldKey(raw);
  }
  return '';
}

function pickTitle(row, config, index) {
  const flat = flattenRow(row);
  const key = mappedSource(config, ['title', 'labelField']);
  if (key && key !== '__literal__') {
    const mapped = flat[key];
    if (mapped != null && String(mapped).trim()) return String(mapped).trim();
  }
  const fromRow = String(flat.name || flat.title || flat.label || flat.subject || '').trim();
  if (fromRow) return fromRow;
  return unnamedItem(config && config._chrome, index);
}

function pickLogo(row, config) {
  const flat = flattenRow(row);
  const key = mappedSource(config, ['logo', 'logoField', 'logoUrl']);
  if (key && flat[key] != null && String(flat[key]).trim()) return String(flat[key]).trim();
  return String(flat.logoUrl || flat.logo || flat.logoImport || flat.icon || flat.image || '').trim();
}

function collectionIdFrom(context, config) {
  const bag = collectionBag(context, config);
  const direct = String(
    (config && config.collectionId)
    || bag.collectionId
    || ''
  ).trim();
  if (direct) return direct;
  const prev = (context && context.previous) || {};
  const ns = prev.__ns && typeof prev.__ns === 'object' ? prev.__ns : {};
  const mapped = mappedSource(config, ['collection']);
  if (mapped && ns[mapped] && ns[mapped].collectionId) {
    return String(ns[mapped].collectionId).trim();
  }
  const order = Array.isArray(prev.__nsOrder) ? prev.__nsOrder : Object.keys(ns);
  for (let i = 0; i < order.length; i += 1) {
    const pack = ns[order[i]];
    const id = String((pack && pack.collectionId) || '').trim();
    if (!id) continue;
    if (Array.isArray(pack.items) || Array.isArray(pack.modelRows) || Array.isArray(pack.modelFields)) {
      return id;
    }
  }
  return '';
}

function nsFieldBags(context) {
  const prev = (context && context.previous) || {};
  const ns = prev.__ns && typeof prev.__ns === 'object' ? prev.__ns : {};
  const out = [prev];
  Object.keys(ns).forEach((k) => {
    const bag = ns[k];
    if (bag && typeof bag === 'object' && !Array.isArray(bag)) out.push(bag);
  });
  return out;
}

function fieldsFromFlow(flow, config) {
  if (!flow) return [];
  const wantId = String((config && config.collectionId) || '').trim();
  const slug = String(
    mappedSource(config, ['collection'])
    || (config && config.collectionSourceSlug)
    || ''
  ).trim();
  const hits = [];
  canvasNodes(flow).forEach((n) => {
    const cfg = (n && n.config) || {};
    const fields = Array.isArray(cfg.modelFields) ? cfg.modelFields : [];
    if (!fields.length) return;
    const nodeSlug = String((n && n.slug) || cfg.collectionNamespace || '').trim();
    const nodeId = String(cfg.collectionId || '').trim();
    let score = 1;
    if (slug && (nodeSlug === slug || nodeSlug === slug.split('.')[0])) score = 3;
    if (wantId && nodeId && nodeId === wantId) score = 4;
    hits.push({ score, fields });
  });
  hits.sort((a, b) => b.score - a.score);
  return hits.length ? hits[0].fields : [];
}

function fieldsFromContext(context, items, config, flow) {
  const bag = collectionBag(context, config);
  let raw = Array.isArray(config && config.modelFields) && config.modelFields.length
    ? config.modelFields
    : null;
  if (!raw && Array.isArray(bag.modelFields) && bag.modelFields.length) raw = bag.modelFields;
  if (!raw || !raw.length) raw = fieldsFromFlow(flow, config);
  if (!raw || !raw.length) {
    const bags = nsFieldBags(context);
    for (let i = 0; i < bags.length; i += 1) {
      if (Array.isArray(bags[i].modelFields) && bags[i].modelFields.length) {
        raw = bags[i].modelFields;
        break;
      }
    }
  }
  const mapped = (Array.isArray(raw) ? raw : []).map((f) => {
    const n = normalizeField(f);
    if (!n || !n.key || META_KEYS.has(n.key)) return null;
    return {
      key: n.key,
      label: n.label,
      type: n.type,
      display: n.display || n.type,
      table: !!(n.table || n.type === 'array'),
      required: !!n.required,
      placeholder: n.placeholder || '',
      description: n.description || '',
      enum: n.enum,
      enumLabels: n.enumLabels,
      options: n.options
    };
  }).filter(Boolean);
  if (mapped.length) return mapped;
  const sample = flattenRow(items[0] || {});
  return Object.keys(sample)
    .filter((k) => !META_KEYS.has(k))
    .map((k) => ({
      key: k,
      label: k,
      type: 'text',
      table: Array.isArray(sample[k])
    }));
}

function createViewsFromPort(flow, node, context, hook) {
  if (!flow || !node) return null;
  const ids = nodeNextPortIds(node, 'create');
  for (let i = 0; i < ids.length; i += 1) {
    const child = canvasNodes(flow).find((n) => n && String(n.id) === String(ids[i]));
    if (!child || !isContentViz(child)) continue;
    const childCfg = { ...(child.config || {}) };
    childCfg.collectionId = collectionIdFrom(context, childCfg);
    const childItems = itemsFromContext(context, childCfg);
    const fields = fieldsFromContext(context, childItems, childCfg, flow);
    childCfg._fields = fields;
    const tid = vizTemplateId(child, childCfg) || 'collection-form';
    return viewsForContent(childItems, fields, { ...childCfg, visualizationId: tid }, hook);
  }
  return null;
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, '&#39;');
}

function clickNavOf(config, templateId) {
  const raw = String((config && config.clickNav) || '').trim().toLowerCase();
  if (raw === 'tab' || raw === 'replace') return raw;
  return templateId === 'collection-tabs' ? 'tab' : 'replace';
}

function crudBtn(cls, attrs, label) {
  return `<button type="button" class="${cls}" ${attrs}>${label}</button>`;
}

function crudBarHtml(opts) {
  const hook = escapeAttr(opts.hook || 'data');
  const col = escapeAttr(opts.collectionId || '');
  const itemId = escapeAttr(opts.itemId || '');
  const form = !!opts.form;
  const start = [];
  const end = [];
  if (opts.list) {
    start.push(crudBtn(
      'viz-btn viz-btn-ghost',
      `data-viz-nav="page" data-viz-page="accueil" data-viz-view="list" data-viz-hook="${hook}"`,
      'Accueil'
    ));
  }
  if (opts.create) {
    end.push(crudBtn(
      'viz-btn',
      `data-viz-nav="page" data-viz-page="creer" data-viz-view="create" data-viz-hook="${hook}"`,
      'Créer'
    ));
  }
  if (opts.delete && itemId) {
    end.push(crudBtn(
      'viz-btn viz-btn-danger',
      `data-viz-crud="delete" data-viz-hook="${hook}" data-viz-item-id="${itemId}"`,
      'Supprimer'
    ));
  }
  if (opts.createSubmit) {
    end.push(crudBtn(
      'viz-btn',
      `data-viz-crud="create" data-viz-hook="${hook}" data-viz-then-page="focus" data-viz-then-view="focus"`,
      'Enregistrer'
    ));
  }
  if (opts.save) {
    end.push(crudBtn(
      'viz-btn',
      `data-viz-crud="save" data-viz-hook="${hook}" data-viz-item-id="${itemId}"`,
      'Sauver'
    ));
  }
  const barClass = form ? 'viz-crud-bar viz-crud-bar--form' : 'viz-crud-bar';
  if (form) {
    return `<div class="${barClass}" data-viz-hook="${hook}" data-collection-id="${col}">
      <div class="viz-crud-start">${start.join('')}</div>
      <div class="viz-crud-end">${end.join('')}</div>
    </div>`;
  }
  return `<div class="${barClass}" data-viz-hook="${hook}" data-collection-id="${col}">${start.concat(end).join('')}</div>`;
}

function emptyCollectionHtml(config, hook, kind) {
  const chrome = (config && config._chrome) || chromeOf(config, {});
  const title = String((chrome && chrome.page_title) || (config && config.label) || 'Collection').trim() || 'Collection';
  const list = String(kind || 'cards').trim() || 'cards';
  const bar = crudBarHtml({ hook, collectionId: config && config.collectionId, create: true });
  const empty = escapeHtml(noneLabel(chrome));
  if (list === 'tabs') {
    return `<div data-viz-list="tabs">
    ${bar}
    <nav class="viz-tabs" aria-label="${escapeHtml(pluralLabel(chrome))}"></nav>
    <p class="viz-empty">${empty}</p>
  </div>
  <p class="viz-k">${escapeHtml(title)}</p>`;
  }
  return `<div class="viz-empty" data-viz-list="${escapeAttr(list)}">
    <p>${empty}</p>
    ${bar}
  </div>
  <p class="viz-k">${escapeHtml(title)}</p>`;
}

function cardHtml(row, config, hook, index, id) {
  const itemId = id || itemIdOf(row, index);
  const title = pickTitle(row, config, index);
  const logo = pickLogo(row, config);
  const icon = logo
    ? `<img class="viz-card-logo" src="${escapeAttr(logo)}" alt="">`
    : `<span class="viz-card-mark">${escapeHtml(title.slice(0, 1).toUpperCase() || '?')}</span>`;
  const nav = clickNavOf(config, vizTemplateId(null, config));
  const navKind = nav === 'tab' ? 'tab' : 'item';
  return `<button type="button" class="viz-card-hit" data-viz-nav="${navKind}" data-viz-hook="${escapeAttr(hook)}" data-viz-item-id="${escapeAttr(itemId)}">
    ${icon}
    <span class="viz-card-title">${escapeHtml(title)}</span>
  </button>`;
}

function buildCardsHtml(items, config, hook) {
  if (!items.length) return emptyCollectionHtml(config, hook, 'cards');
  const ids = listItemIds(items);
  return `${crudBarHtml({ hook, collectionId: config.collectionId, create: true })}
    <div class="viz-cards">${items.map((row, i) => cardHtml(row, config, hook, i, ids[i])).join('')}</div>`;
}

function buildTabsHtml(items, config, hook, activeId) {
  if (!items.length) return emptyCollectionHtml(config, hook, 'tabs');
  const ids = listItemIds(items);
  const current = activeId && ids.indexOf(activeId) >= 0 ? activeId : ids[0];
  const tabs = items.map((row, i) => {
    const id = ids[i];
    const on = id === current ? ' is-active' : '';
    return `<button type="button" class="viz-tab${on}" data-viz-nav="tab" data-viz-hook="${escapeAttr(hook)}" data-viz-item-id="${escapeAttr(id)}">${escapeHtml(pickTitle(row, config, i))}</button>`;
  }).join('');
  const idx = Math.max(0, ids.indexOf(current));
  const row = items[idx];
  const fields = config._fields || [];
  const templates = items.map((it, i) => (
    `<template data-viz-item-view="${escapeAttr(ids[i])}">${buildItemFormHtml(it, fields, config, hook, i, ids[i])}</template>`
  )).join('');
  const chrome = (config && config._chrome) || chromeOf(config, {});
  return `${crudBarHtml({ hook, collectionId: config.collectionId, create: true })}
    <nav class="viz-tabs" aria-label="${escapeHtml(pluralLabel(chrome))}">${tabs}</nav>
    <div class="viz-tab-panel" data-viz-panel="${escapeAttr(hook)}">${buildItemFormHtml(row, fields, config, hook, idx, ids[idx])}</div>
    ${templates}`;
}

function buildItemsListHtml(items, fields, config, hook) {
  if (!items.length) return emptyCollectionHtml(config, hook, 'items');
  const ids = listItemIds(items);
  let cols = (fields || []).filter((f) => f && f.key && !META_KEYS.has(f.key)).slice(0, 6);
  if (!cols.length && items[0]) {
    const sample = flattenRow(items[0]);
    cols = Object.keys(sample)
      .filter((k) => !META_KEYS.has(k) && k !== 'text' && k !== 'from' && k !== 'subject' && k !== 'attachments')
      .slice(0, 6)
      .map((k) => ({ key: k, label: k }));
  }
  const head = (cols.length ? cols : [{ key: 'name', label: 'Item' }]).map((f) => `<th>${escapeHtml(f.label || f.key)}</th>`).join('');
  const body = items.map((row, i) => {
    const id = ids[i];
    const flat = flattenRow(row);
    const cells = cols.length
      ? cols.map((f) => `<td>${escapeHtml(flat[f.key] == null ? '' : flat[f.key])}</td>`).join('')
      : `<td>${escapeHtml(pickTitle(row, config, i))}</td>`;
    return `<tr data-viz-nav="item" data-viz-hook="${escapeAttr(hook)}" data-viz-item-id="${escapeAttr(id)}" class="viz-row-hit">${cells}</tr>`;
  }).join('');
  return `${crudBarHtml({ hook, collectionId: config.collectionId, create: true })}
    <div class="viz-table-wrap"><table class="viz-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function buildItemFormHtml(row, fields, config, hook, index, forcedId) {
  const values = flattenRow(row || {});
  const id = row ? (forcedId || itemIdOf(row, index)) : '';
  const form = formHtml(fields || [], values);
  const isNew = !id;
  const chrome = (config && config._chrome) || chromeOf(config, {});
  const title = row ? pickTitle(row, config, index) : newItemTitle(chrome);
  const kicker = isNew ? 'Créer' : 'Fiche';
  const empty = '<p class="viz-empty">Aucun champ à saisir. Reliez une collection avec un modèle.</p>';
  return `<div class="viz-item viz-form-sheet" data-viz-item="${escapeAttr(id)}" data-viz-mode="${isNew ? 'create' : 'edit'}">
    <p class="viz-form-kicker">${escapeHtml(kicker)}</p>
    <h2 class="viz-item-title">${escapeHtml(title)}</h2>
    <div class="viz-form-flash"></div>
    <form data-viz-form="item" data-viz-item-id="${escapeAttr(id)}" data-collection-id="${escapeAttr(config.collectionId || '')}" autocomplete="off" novalidate>
      <div class="viz-form-fields">${form || empty}</div>
    </form>
    ${crudBarHtml({
      hook,
      collectionId: config.collectionId,
      itemId: id,
      list: true,
      createSubmit: isNew,
      save: !isNew,
      delete: !!id,
      form: true
    })}
  </div>`;
}

function viewsForContent(items, fields, config, hook) {
  const listTid = vizTemplateId(null, config);
  const ids = listItemIds(items);
  const listHtml = listTid === 'collection-form'
    ? buildItemFormHtml(null, fields, config, hook, 0)
    : listTid === 'collection-tabs'
      ? buildTabsHtml(items, { ...config, _fields: fields }, hook)
      : listTid === 'collection-items'
        ? buildItemsListHtml(items, fields, config, hook)
        : buildCardsHtml(items, config, hook);
  const itemViews = {};
  items.forEach((row, i) => {
    itemViews[ids[i]] = buildItemFormHtml(row, fields, config, hook, i, ids[i]);
  });
  return {
    list: listHtml,
    create: buildItemFormHtml(null, fields, config, hook, 0),
    items: itemViews
  };
}

function applyHtmlCharte(html, context) {
  const charte = context && context.__vizCharte;
  const theme = charte && (charte.theme || charte);
  if (!theme || typeof theme !== 'object') return html;
  const { applyThemeVars } = require('./siteTheme');
  return applyThemeVars(html, theme);
}

function composeContent(node, config, context, hookOverride, flow) {
  const cfg = { ...(node && node.config), ...config };
  const hook = sanitizeHookName(hookOverride || vizSurfaceOf({ config: cfg }) || 'app') || 'app';
  const items = itemsFromContext(context, cfg);
  cfg.collectionId = collectionIdFrom(context, cfg);
  const fields = fieldsFromContext(context, items, cfg, flow);
  cfg._fields = fields;
  const bag = collectionBag(context, cfg);
  cfg.modelName = String(cfg.modelName || bag.modelName || bag.collectionNamespace || '').trim();
  cfg._chrome = chromeOf(cfg, context);
  const tid = vizTemplateId(node, cfg) || 'collection-card';
  const views = viewsForContent(items, fields, { ...cfg, visualizationId: tid }, hook);
  const portViews = createViewsFromPort(flow, node, context, hook);
  if (portViews && portViews.create) views.create = portViews.create;
  const chrome = extraLocals(cfg, context);
  const extra = contentLocals(chrome, cfg, {
    bag,
    itemsHtml: views.list,
    items,
    flatten: flattenRow
  });
  const title = String(extra.page_title || chrome.page_title || cfg.label || '').trim();
  const locals = {
    ...chrome,
    ...extra,
    cards_html: views.list,
    items_html: views.list,
    tabs_html: views.list,
    form_html: views.create,
    itemsCount: String(items.length)
  };
  let html = renderVizLayout(tid, locals, layoutHtmlOf(node, cfg, context));
  if (!html) html = views.list;
  const nav = {
    hook,
    clickNav: clickNavOf(cfg, tid),
    collectionId: cfg.collectionId,
    templateId: tid,
    views,
    ops: vizOpWired(node, flow),
    nodeId: node && node.id ? String(node.id) : ''
  };
  html = injectNavState(html, nav);
  if (flow && flow.vizDesign) {
    const { applyDesignTokens } = require('./vizDesign');
    html = applyDesignTokens(html, flow.vizDesign);
  }
  html = applyHtmlCharte(html, context);
  return {
    html,
    css: '',
    surface: hook,
    hookKind: 'page',
    vizWidget: tid.replace(/^collection-/, '') || 'cards',
    label: title,
    collectionId: cfg.collectionId,
    vizNav: nav,
    hooks: [hook],
    itemsCount: items.length
  };
}

function injectNavState(html, nav) {
  const json = JSON.stringify(nav || {}).replace(/</g, '\\u003c');
  const tag = `<script type="application/json" class="viz-nav-state">${json}</script>`;
  if (String(html || '').indexOf('class="viz-nav-state"') >= 0) return html;
  if (/<\/article>/i.test(html)) return String(html).replace(/<\/article>/i, tag + '</article>');
  return String(html || '') + tag;
}

function fillHook(pageHtml, hook, inner) {
  const name = sanitizeHookName(hook);
  if (!name) return String(pageHtml || '');
  const re = new RegExp(
    `(<[^>]*data-hook=["']${name}["'][^>]*>)([\\s\\S]*?)(</section>|</div>)`,
    'i'
  );
  const html = String(pageHtml || '');
  if (!re.test(html)) {
    return html.replace('</article>', `<section data-hook="${name}">${inner}</section></article>`);
  }
  return html.replace(re, `$1${inner}$3`);
}

function pageLocals(node, config, context) {
  const prev = (context && context.previous) || {};
  const cfg = { ...(node && node.config), ...config };
  const chrome = extraLocals(cfg, context);
  const title = pageTitleOf(chrome, cfg, context, node);
  const logo = String(cfg.logoUrl || pickLogo(prev, cfg) || '').trim();
  return {
    ...chrome,
    page_title: title,
    zone_title: chrome.zone_title || '',
    collection_name: chrome.collection_name || '',
    logoUrl: logo,
    icon_html: logo ? `<img class="viz-logo" src="${escapeAttr(logo)}" alt="">` : '',
    data_html: '<p class="viz-empty">Accrochez une visualisation sur le hook data.</p>',
    kicker: chrome.kicker || '',
    lead: chrome.lead || ''
  };
}

function composePage(flow, node, config, context) {
  const cfg = { ...(node && node.config), ...config };
  const tid = vizTemplateId(node, cfg) || 'page-layout';
  cfg.layoutHtml = layoutHtmlOf(node, cfg, context);
  const hooks = pageHooksOf(node, cfg);
  const locals = pageLocals(node, cfg, context);
  let html = renderVizLayout(tid, locals, cfg.layoutHtml);
  if (!html) {
    html = `<article class="agent-viz-page" data-viz-app="1" data-viz-page="accueil"><header class="viz-top"><div class="viz-brand">${escapeHtml(locals.page_title)}</div></header><section data-hook="data">${locals.data_html}</section></article>`;
  }
  const navByHook = {};
  hooks.forEach((hook) => {
    const kids = childrenOnHook(flow, hook);
    if (!kids.length) return;
    const parts = [];
    kids.forEach((child) => {
      const childCfg = { ...(child.config || {}) };
      const mounted = composeContent(child, childCfg, context, hook, flow);
      const inner = mounted.vizNav && mounted.vizNav.views && mounted.vizNav.views.list
        ? mounted.vizNav.views.list
        : mounted.html;
      parts.push(inner);
      navByHook[hook] = mounted.vizNav;
    });
    html = fillHook(html, hook, parts.join('\n'));
  });
  html = ensureCrudNav(html);
  const { applyDesignTokens } = require('./vizDesign');
  html = applyDesignTokens(html, flow && flow.vizDesign);
  html = applyHtmlCharte(html, context);
  const nav = { hooks: navByHook, page: true };
  html = injectNavState(html, nav);
  return {
    html,
    css: '',
    surface: 'app',
    hookKind: 'page',
    vizWidget: 'page',
    label: locals.page_title,
    hooks,
    vizNav: nav,
    hookMounted: true
  };
}

function composeVizHtml(flow, node, config, context) {
  if (!node || node.brickId !== 'visualization') return null;
  const cfg = { ...(node.config || {}), ...(config || {}) };
  if (isConfigSurface(vizSurfaceOf({ ...node, config: cfg }))) return null;
  if (isPageViz(flow, node, cfg)) return composePage(flow, node, cfg, context);
  if (isContentViz(node, cfg)) return composeContent(node, cfg, context, null, flow);
  return null;
}

module.exports = {
  PAGE_TEMPLATE_IDS,
  CONTENT_TEMPLATE_IDS,
  DEFAULT_PAGE_HOOKS,
  vizTemplateId,
  pageHooksOf,
  hooksFromHtml,
  isPageViz,
  isContentViz,
  hooksCreatedByPages,
  childrenOnHook,
  hookChildNodes,
  itemsFromContext,
  collectionIdFrom,
  flattenRow,
  itemIdOf,
  mappedSource,
  pickTitle,
  pickLogo,
  buildCardsHtml,
  buildTabsHtml,
  buildItemsListHtml,
  buildItemFormHtml,
  fillHook,
  composeContent,
  composePage,
  composeVizHtml,
  clickNavOf,
  injectNavState
};
