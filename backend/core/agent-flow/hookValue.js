/**
 * hook."nom visualisation".value
 * La visualisation est le hook. .value regroupe les paramètres des blocs
 * de sa chaîne (sous-agent / canvas) pour les lire et les surcharger.
 */

const { allOutgoingIds, incomingNodes } = require('./flowGraph');
const { slugify, splitPathSegments, readFromBag } = require('./nodeNamespace');

const META_KEYS = {
  name: 1,
  slug: 1,
  surface: 1,
  label: 1,
  value: 1,
  hookKind: 1,
  vizRole: 1
};

const SKIP_PARAM_KEYS = {
  vizRole: 1,
  collectionPreset: 1,
  hookScope: 1,
  modelFields: 1,
  mapping: 1,
  literals: 1,
  exportFields: 1,
  writeMode: 1,
  operation: 1,
  actionId: 1,
  kind: 1,
  insertable: 1,
  subFlowId: 1,
  subTemplateId: 1,
  hookValues: 1,
  paletteId: 1,
  nextId: 1,
  nextIds: 1,
  fieldsFrom: 1,
  copyFrom: 1,
  hookKind: 1,
  activeZone: 1,
  fields: 1,
  values: 1
};

function canvasNodes(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function isViz(node) {
  return !!(node && node.brickId === 'visualization');
}

function isTrigger(node) {
  if (!node) return false;
  return node.kind === 'trigger' || node.brickId === 'trigger';
}

function vizKeyOf(node) {
  const slug = String((node && node.slug) || '').trim();
  if (slug) return slug;
  return slugify((node && node.name) || 'visualisation', 'visualisation');
}

function matchKey(a, b) {
  const left = slugify(a, '');
  const right = slugify(b, '');
  return !!(left && right && left === right);
}

function findVizEntry(hookBag, name) {
  if (!hookBag || typeof hookBag !== 'object' || !name) return null;
  const raw = String(name).trim();
  if (!raw) return null;
  if (hookBag[raw] && typeof hookBag[raw] === 'object') return hookBag[raw];
  const keys = Object.keys(hookBag);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    const entry = hookBag[k];
    if (!entry || typeof entry !== 'object') continue;
    if (matchKey(k, raw) || matchKey(entry.slug, raw) || matchKey(entry.name, raw)) {
      return entry;
    }
  }
  return null;
}

function findNodeBySlug(nodes, slug) {
  const want = String(slug || '').trim();
  if (!want) return null;
  return (nodes || []).find((n) => n && (String(n.slug || '').trim() === want || matchKey(n.slug, want) || matchKey(n.name, want)))
    || null;
}

function walkUntilViz(nodes, startId, direction) {
  const out = [];
  const seen = {};
  function visit(id) {
    const list = direction === 'in'
      ? incomingNodes(nodes, id)
      : [];
    const targets = direction === 'out'
      ? (() => {
        const n = (nodes || []).find((x) => x && String(x.id) === String(id));
        return allOutgoingIds(n).map((tid) => (nodes || []).find((x) => x && String(x.id) === String(tid))).filter(Boolean);
      })()
      : list;
    targets.forEach((n) => {
      if (!n || seen[n.id] || isTrigger(n) || isViz(n)) return;
      seen[n.id] = true;
      out.push(n);
      visit(n.id);
    });
  }
  visit(startId);
  return out;
}

function nodesForVisualization(nodes, viz) {
  if (!viz) return [];
  const list = [];
  const seen = {};
  function add(n) {
    if (!n || seen[n.id] || isTrigger(n)) return;
    seen[n.id] = true;
    list.push(n);
  }
  walkUntilViz(nodes, viz.id, 'in').forEach(add);
  add(viz);
  walkUntilViz(nodes, viz.id, 'out').forEach(add);
  return list;
}

function scalarParam(value) {
  if (value == null) return '';
  if (typeof value === 'object') return '';
  return value;
}

function blockParamsOf(node) {
  if (!node || !node.config || typeof node.config !== 'object') return {};
  const cfg = node.config;
  const out = {};
  const brick = String(node.brickId || '');

  function put(key, value, force) {
    const k = String(key || '').trim();
    if (!k || SKIP_PARAM_KEYS[k]) return;
    if (!force && value == null) return;
    if (typeof value === 'object' && !Array.isArray(value)) return;
    out[k] = value == null ? '' : value;
  }

  if (Array.isArray(cfg.variables) && cfg.variables.length) {
    const values = cfg.values && typeof cfg.values === 'object' ? cfg.values : {};
    cfg.variables.forEach((v) => {
      if (!v || !v.key) return;
      const cur = values[v.key];
      put(v.key, cur != null ? cur : (v.default != null ? v.default : ''), true);
    });
    return out;
  }

  if (brick === 'ia' && cfg.values && typeof cfg.values === 'object') {
    ['prompt', 'context', 'rag', 'outputHint'].forEach((k) => put(k, cfg.values[k], true));
    return out;
  }

  if (brick === 'data') {
    ['provider', 'instanceId', 'collectionId', 'importName', 'presetId', 'modelName', 'collectionNamespace'].forEach((k) => {
      put(k, cfg[k], cfg[k] != null && String(cfg[k]).trim() !== '');
    });
    return out;
  }

  if (brick === 'visualization') {
    ['surface', 'executionSurface', 'valueField', 'labelField', 'label', 'schemaSlug', 'vizWidget', 'chosenValues'].forEach((k) => {
      put(k, cfg[k], true);
    });
    if (cfg.values && typeof cfg.values === 'object') {
      Object.keys(cfg.values).forEach((k) => put(k, cfg.values[k], true));
    }
    return out;
  }

  if (brick === 'output') {
    ['exportName', 'provider', 'connectorId'].forEach((k) => put(k, cfg[k], true));
    return out;
  }

  if (brick === 'condition' || brick === 'logic-if') {
    ['field', 'op', 'value', 'mode'].forEach((k) => put(k, cfg[k], true));
    return out;
  }

  if (brick === 'loop') {
    ['mode', 'times', 'field'].forEach((k) => put(k, cfg[k], true));
    return out;
  }

  if (brick === 'validation' || brick === 'human-doc-review') {
    ['title', 'instructions', 'fieldType', 'commitWhen'].forEach((k) => put(k, cfg[k], true));
    return out;
  }

  Object.keys(cfg).forEach((k) => {
    if (SKIP_PARAM_KEYS[k]) return;
    put(k, scalarParam(cfg[k]));
  });
  return out;
}

function blockParamFields(node) {
  const params = blockParamsOf(node);
  const cfg = (node && node.config) || {};
  const vars = Array.isArray(cfg.variables) ? cfg.variables : [];
  return Object.keys(params).map((key) => {
    const v = vars.find((row) => row && row.key === key);
    return {
      key,
      label: (v && (v.label || v.title)) || key,
      type: (v && v.type) || 'text',
      value: params[key]
    };
  });
}

function hookValueMap(flow) {
  const nodes = canvasNodes(flow);
  const bag = {};
  nodes.filter(isViz).forEach((viz) => {
    const slug = vizKeyOf(viz);
    const value = {};
    nodesForVisualization(nodes, viz).forEach((n) => {
      const blockSlug = String(n.slug || '').trim() || slugify(n.name || n.brickId, 'bloc');
      value[blockSlug] = blockParamsOf(n);
    });
    bag[slug] = {
      name: String(viz.name || slug),
      slug,
      surface: String((viz.config && (viz.config.executionSurface || viz.config.surface)) || '').trim(),
      label: String((viz.config && viz.config.label) || viz.name || slug),
      vizRole: String((viz.config && viz.config.vizRole) || ''),
      value
    };
  });
  return bag;
}

function isBlockMap(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const keys = Object.keys(obj);
  if (!keys.length) return true;
  return keys.every((k) => {
    if (META_KEYS[k]) return true;
    const v = obj[k];
    return v && typeof v === 'object' && !Array.isArray(v);
  });
}

function applyNodeParam(node, key, value) {
  if (!node || value === undefined) return;
  if (!node.config || typeof node.config !== 'object') node.config = {};
  const k = String(key || '').trim();
  if (!k || SKIP_PARAM_KEYS[k]) return;
  if (node.config.values && Object.prototype.hasOwnProperty.call(node.config.values, k)) {
    node.config.values[k] = value;
    return;
  }
  const vars = node.config.variables;
  if (Array.isArray(vars) && vars.some((v) => v && v.key === k)) {
    if (!node.config.values || typeof node.config.values !== 'object') node.config.values = {};
    node.config.values[k] = value;
    return;
  }
  node.config[k] = value;
}

function applyBlockBag(nodes, blockSlug, params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return;
  const node = findNodeBySlug(nodes, blockSlug);
  if (!node) return;
  Object.keys(params).forEach((k) => applyNodeParam(node, k, params[k]));
}

function applyHookValueOverrides(flow, overrides) {
  if (!flow || !overrides || typeof overrides !== 'object') return flow;
  const nodes = canvasNodes(flow);
  if (!nodes.length) return flow;
  Object.keys(overrides).forEach((vizName) => {
    const raw = overrides[vizName];
    if (raw == null) return;
    const viz = findNodeBySlug(nodes, vizName)
      || nodes.filter(isViz).find((n) => matchKey(n.name, vizName) || matchKey(vizKeyOf(n), vizName));
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      if (viz) applyNodeParam(viz, 'surface', raw);
      return;
    }
    if (typeof raw !== 'object' || Array.isArray(raw)) return;
    const blockBag = raw.value && isBlockMap(raw.value) ? raw.value : raw;
    if (raw.surface != null && viz) applyNodeParam(viz, 'surface', raw.surface);
    if (typeof raw.value === 'string' && viz) {
      applyNodeParam(viz, 'surface', raw.value);
      applyNodeParam(viz, 'executionSurface', raw.value);
    }
    Object.keys(blockBag || {}).forEach((blockSlug) => {
      if (META_KEYS[blockSlug] && blockSlug !== 'surface') return;
      if (blockSlug === 'surface' && viz && (typeof blockBag.surface !== 'object')) {
        applyNodeParam(viz, 'surface', blockBag.surface);
        return;
      }
      applyBlockBag(nodes, blockSlug, blockBag[blockSlug]);
    });
  });
  return flow;
}

function mergeHookBags(base, extra) {
  const out = { ...(base && typeof base === 'object' ? base : {}) };
  if (!extra || typeof extra !== 'object') return out;
  Object.keys(extra).forEach((k) => {
    const add = extra[k];
    if (!add || typeof add !== 'object') {
      out[k] = add;
      return;
    }
    const cur = out[k] && typeof out[k] === 'object' ? out[k] : {};
    const value = {
      ...(cur.value && typeof cur.value === 'object' ? cur.value : {}),
      ...(add.value && typeof add.value === 'object' ? add.value : {})
    };
    out[k] = { ...cur, ...add, value };
  });
  return out;
}

function seedHookContext(flow, previous, overrides) {
  const bag = hookValueMap(flow);
  if (overrides && typeof overrides === 'object') {
    Object.keys(overrides).forEach((vizName) => {
      const entry = findVizEntry(bag, vizName);
      const raw = overrides[vizName];
      if (!entry) return;
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        if (raw.surface != null) entry.surface = raw.surface;
        if (raw.value && typeof raw.value === 'object') {
          entry.value = { ...(entry.value || {}), ...raw.value };
          Object.keys(raw.value).forEach((blockSlug) => {
            if (raw.value[blockSlug] && typeof raw.value[blockSlug] === 'object' && !Array.isArray(raw.value[blockSlug])) {
              entry.value[blockSlug] = { ...(entry.value[blockSlug] || {}), ...raw.value[blockSlug] };
            }
          });
        }
        Object.keys(raw).forEach((blockSlug) => {
          if (META_KEYS[blockSlug]) return;
          if (raw[blockSlug] && typeof raw[blockSlug] === 'object') {
            entry.value[blockSlug] = { ...(entry.value[blockSlug] || {}), ...raw[blockSlug] };
          }
        });
      } else if (raw != null && typeof raw !== 'object') {
        entry.surface = String(raw);
      }
    });
  }
  const prev = previous && typeof previous === 'object' ? { ...previous } : {};
  const ns = { ...(prev.__ns && typeof prev.__ns === 'object' ? prev.__ns : {}) };
  ns.hook = mergeHookBags(ns.hook, bag);
  prev.hook = ns.hook;
  prev.__ns = ns;
  const order = Array.isArray(prev.__nsOrder) ? prev.__nsOrder.slice() : [];
  if (order.indexOf('hook') === -1) order.unshift('hook');
  prev.__nsOrder = order;
  return prev;
}

function readHookValuePath(previous, pathStr) {
  const parts = splitPathSegments(pathStr);
  if (!parts.length || String(parts[0]).toLowerCase() !== 'hook') return undefined;
  const hookBag = (previous && previous.hook)
    || (previous && previous.__ns && previous.__ns.hook)
    || null;
  if (!hookBag || typeof hookBag !== 'object') return undefined;
  if (parts.length === 1) return hookBag;
  const entry = findVizEntry(hookBag, parts[1]);
  if (!entry) return undefined;
  if (parts.length === 2) return entry;
  const rest = parts.slice(2);
  if (rest[0] === 'value' && rest.length === 1) return entry.value;
  const fromEntry = readFromBag(entry, rest.join('.'));
  if (fromEntry !== undefined) return fromEntry;
  if (rest[0] === 'value' && entry.value) {
    return readFromBag(entry.value, rest.slice(1).join('.'));
  }
  return undefined;
}

function hookPathForViz(viz) {
  const name = String((viz && (viz.name || viz.slug)) || 'visualisation').trim();
  const slug = vizKeyOf(viz);
  const quoted = /[^a-z0-9_]/i.test(name) || name !== slug;
  return quoted ? `hook."${name}".value` : `hook.${slug}.value`;
}

function cloneFlow(flow) {
  return JSON.parse(JSON.stringify(flow));
}

function prepareSubAgentFlow(flow, overrides) {
  if (!flow) return flow;
  const has = overrides && typeof overrides === 'object' && Object.keys(overrides).length;
  if (!has) return flow;
  const clone = cloneFlow(flow);
  applyHookValueOverrides(clone, overrides);
  return clone;
}

module.exports = {
  vizKeyOf,
  matchKey,
  findVizEntry,
  nodesForVisualization,
  blockParamsOf,
  blockParamFields,
  hookValueMap,
  applyHookValueOverrides,
  applyNodeParam,
  mergeHookBags,
  seedHookContext,
  readHookValuePath,
  hookPathForViz,
  prepareSubAgentFlow,
  canvasNodes
};
