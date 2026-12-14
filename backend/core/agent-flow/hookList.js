/**
 * Liste de hooks = objet de l’app / agent, pas un bloc cliquable du canvas.
 * Chaque agent a la sienne. Parent et enfants se la lisent dans les deux sens.
 */

const { HOOK_DEFAULT_ROWS, hookKindOf, hookScopeOf } = require('./atelierPresets');

function canvasNodes(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function flowKey(flow) {
  if (!flow) return '';
  return String(flow._id || flow.id || flow.flowId || '').trim();
}

function flowLabel(flow) {
  return String((flow && (flow.name || flow.title)) || '').trim();
}

function normalizeHook(row, extra) {
  if (!row || typeof row !== 'object') return null;
  const surface = String(row.surface || row.value || row.key || '').trim();
  if (!surface) return null;
  const add = extra && typeof extra === 'object' ? extra : {};
  const kind = String(row.kind || hookKindOf(surface, row) || '').trim();
  const scope = String(row.scope || hookScopeOf(surface, row) || '').trim();
  return {
    surface,
    label: String(row.label || row.name || surface).trim() || surface,
    kind,
    scope: scope || 'app',
    description: String(row.description || '').trim(),
    owner: String(add.owner || row.owner || 'self').trim() || 'self',
    flowId: String(add.flowId || row.flowId || '').trim(),
    flowName: String(add.flowName || row.flowName || '').trim()
  };
}

function hooksFromVisualizations(flow) {
  const out = [];
  canvasNodes(flow).forEach((n) => {
    if (!n || n.brickId !== 'visualization' || !n.config) return;
    const surface = String(n.config.executionSurface || n.config.surface || '').trim();
    if (!surface) return;
    const hook = normalizeHook({
      surface,
      label: n.config.label || n.name || surface,
      kind: n.config.hookKind || n.config.vizWidget,
      description: n.config.instructions || ''
    }, { owner: 'self', flowId: flowKey(flow), flowName: flowLabel(flow) });
    if (hook) out.push(hook);
  });
  return out;
}

function defaultHooks(flow) {
  return (HOOK_DEFAULT_ROWS || []).map((row) => normalizeHook(row, {
    owner: 'self',
    flowId: flowKey(flow),
    flowName: flowLabel(flow)
  })).filter(Boolean);
}

function storedHooks(flow) {
  const raw = (flow && Array.isArray(flow.hooks) && flow.hooks.length)
    ? flow.hooks
    : (flow && flow.app && Array.isArray(flow.app.hooks) ? flow.app.hooks : []);
  return raw.map((row) => normalizeHook(row, {
    owner: 'self',
    flowId: flowKey(flow),
    flowName: flowLabel(flow)
  })).filter(Boolean);
}

function mergeHookRows(rows) {
  const seen = {};
  const out = [];
  (rows || []).forEach((row) => {
    const hook = normalizeHook(row);
    if (!hook) return;
    const key = [hook.owner, hook.flowId, hook.surface].join(':');
    if (seen[key]) return;
    seen[key] = true;
    out.push(hook);
  });
  return out;
}

/** Hooks de cet agent (stockés, sinon dérivés des visualisations + défauts). */
function hooksOfFlow(flow) {
  if (!flow) return [];
  let fromPages = [];
  try {
    const { hooksCreatedByPages } = require('./vizMount');
    fromPages = hooksCreatedByPages(flow);
  } catch (_) {
    fromPages = [];
  }
  const stored = storedHooks(flow);
  if (stored.length) return mergeHookRows(stored.concat(fromPages));
  return mergeHookRows(hooksFromVisualizations(flow).concat(fromPages).concat(defaultHooks(flow)));
}

function tagOwner(flow, owner) {
  const id = flowKey(flow);
  const name = flowLabel(flow);
  return hooksOfFlow(flow).map((h) => ({
    ...h,
    owner,
    flowId: id || h.flowId,
    flowName: name || h.flowName
  }));
}

/**
 * Liste visible : soi + parent + enfants.
 * @param {object} flow
 * @param {{ parent?: object, children?: object[] }} family
 */
function visibleHooks(flow, family) {
  const rel = family && typeof family === 'object' ? family : {};
  const rows = tagOwner(flow, 'self');
  if (rel.parent) rows.push(...tagOwner(rel.parent, 'parent'));
  (Array.isArray(rel.children) ? rel.children : []).forEach((child) => {
    if (child) rows.push(...tagOwner(child, 'child'));
  });
  return mergeHookRows(rows);
}

/** Hook d’accroche par défaut : app s’il n’existe pas d’autre hook app. */
function defaultHangSurface(hooks) {
  const others = (hooks || [])
    .map((row) => normalizeHook(row))
    .filter((h) => h && h.surface && h.surface !== 'app' && (h.scope || 'app') === 'app');
  if (others.length === 1) return others[0].surface;
  if (others.length > 1) return '';
  return 'app';
}

function ensureFlowHooks(flow) {
  if (!flow || typeof flow !== 'object') return flow;
  const own = hooksOfFlow(flow).map((h) => ({ ...h, owner: 'self' }));
  flow.hooks = own;
  if (!flow.app || typeof flow.app !== 'object') flow.app = {};
  flow.app.hooks = own;
  return flow;
}

function collectChildFlowsFromCanvas(flow, byId) {
  const map = byId && typeof byId === 'object' ? byId : {};
  const children = [];
  const seen = {};
  canvasNodes(flow).forEach((n) => {
    const cfg = (n && n.config) || {};
    const id = String(cfg.subFlowId || '').trim();
    if (!id || seen[id]) return;
    const child = map[id];
    if (!child || child._pending) return;
    seen[id] = true;
    children.push(child);
  });
  return children;
}

module.exports = {
  normalizeHook,
  hooksFromVisualizations,
  hooksOfFlow,
  visibleHooks,
  ensureFlowHooks,
  mergeHookRows,
  collectChildFlowsFromCanvas,
  defaultHooks,
  defaultHangSurface
};
