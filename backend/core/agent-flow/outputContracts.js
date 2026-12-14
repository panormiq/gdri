/**
 * Fonctions de Sortie : contrat de champs choisi par l’Action (Mapper une sortie).
 * Fichier : backend/core/agent-flow/outputContracts.js
 */

const path = require('path');
const fs = require('fs');

const CONTRACTS_PATH = path.join(__dirname, 'output-contracts.json');

const MATCH_FIELDS = [
  { key: 'matchField', label: 'Clé de ligne', required: false, type: 'text' },
  { key: 'matchValue', label: 'Valeur de clé', required: false, type: 'text' }
];

const PROVIDER_ALIASES = {
  webhook: 'http',
  flux: 'flow',
  parameter: 'parametre',
  self: 'parametre'
};

let cached = null;
let cachedMtime = 0;

function loadOutputContracts() {
  const stat = fs.statSync(CONTRACTS_PATH);
  if (cached && stat.mtimeMs === cachedMtime) return cached;
  cached = JSON.parse(fs.readFileSync(CONTRACTS_PATH, 'utf8'));
  cachedMtime = stat.mtimeMs;
  return cached;
}

function normalizeProvider(providerOrConnectorId) {
  const raw = String(providerOrConnectorId || '').trim().toLowerCase();
  if (!raw) return '';
  if (PROVIDER_ALIASES[raw]) return PROVIDER_ALIASES[raw];
  if (raw === 'mail-out' || raw === 'mail-in') return 'mail';
  if (raw === 'http-generic') return 'http';
  return raw;
}

function providerGroup(providerOrConnectorId) {
  const contracts = loadOutputContracts();
  const map = (contracts && contracts.providers) || {};
  const key = normalizeProvider(providerOrConnectorId);
  if (map[key]) return { id: key, ...map[key] };
  const found = Object.keys(map).find((id) => {
    const aliases = Array.isArray(map[id].aliases) ? map[id].aliases : [];
    return aliases.map((a) => String(a).toLowerCase()).indexOf(key) >= 0;
  });
  return found ? { id: found, ...map[found] } : null;
}

function listOutputFunctions(providerOrConnectorId) {
  const group = providerGroup(providerOrConnectorId);
  return group && Array.isArray(group.functions) ? group.functions.map((fn) => ({ ...fn })) : [];
}

function getOutputFunction(providerOrConnectorId, functionId) {
  const want = String(functionId || '').trim().toLowerCase();
  if (!want) return null;
  const list = listOutputFunctions(providerOrConnectorId);
  return list.find((fn) => String(fn.id || '').toLowerCase() === want) || null;
}

function inferOutputFunctionId(providerOrConnectorId, config) {
  const list = listOutputFunctions(providerOrConnectorId);
  if (!list.length) return '';
  const cfg = config && typeof config === 'object' ? config : {};
  const writeMode = String(cfg.writeMode || '').trim().toLowerCase();
  const action = String(cfg.action || '').trim().toLowerCase();
  const explicit = String(cfg.functionId || cfg.outputFunction || '').trim().toLowerCase();
  if (explicit) {
    const hit = list.find((fn) => String(fn.id || '').toLowerCase() === explicit);
    if (hit) return hit.id;
  }
  if (writeMode === 'remove') {
    const del = list.find((fn) => fn.apply && fn.apply.writeMode === 'delete');
    if (del) return del.id;
  }
  if (writeMode) {
    const byWrite = list.find((fn) => fn.apply && String(fn.apply.writeMode || '') === writeMode);
    if (byWrite) return byWrite.id;
  }
  if (action) {
    const byAction = list.find((fn) => fn.apply && String(fn.apply.action || '') === action);
    if (byAction) return byAction.id;
  }
  return list[0].id;
}

function asField(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const key = String(raw.key || raw.name || '').trim();
  if (!key) return null;
  return {
    key,
    label: String(raw.label || raw.title || key),
    required: !!raw.required,
    type: String(raw.type || 'text'),
    description: String(raw.description || ''),
    table: !!raw.table
  };
}

function modelFieldsOf(extra) {
  const raw = extra && Array.isArray(extra.modelFields) ? extra.modelFields : [];
  return raw.map(asField).filter(Boolean);
}

function fieldsForOutputFunction(fn, extra) {
  if (!fn || typeof fn !== 'object') return [];
  const mode = String(fn.fieldMode || 'static').trim();
  const staticFields = (Array.isArray(fn.fields) ? fn.fields : []).map(asField).filter(Boolean);
  if (mode === 'collection-match') return MATCH_FIELDS.map((f) => ({ ...f }));
  if (mode === 'collection-model') return modelFieldsOf(extra);
  if (mode === 'collection-model+match') return modelFieldsOf(extra).concat(MATCH_FIELDS.map((f) => ({ ...f })));
  return staticFields;
}

function applyOutputFunction(config, fn) {
  const next = { ...(config && typeof config === 'object' ? config : {}) };
  if (!fn || typeof fn !== 'object') return next;
  next.functionId = String(fn.id || '').trim();
  const apply = fn.apply && typeof fn.apply === 'object' ? fn.apply : {};
  if (apply.writeMode) next.writeMode = apply.writeMode;
  if (apply.action) next.action = apply.action;
  if (apply.emitMethod) next.emitMethod = apply.emitMethod;
  return next;
}

function outputFunctionsFromMaps(config) {
  const maps = config && config.outputMaps && typeof config.outputMaps === 'object' && !Array.isArray(config.outputMaps)
    ? config.outputMaps
    : {};
  const out = {};
  Object.keys(maps).forEach((id) => {
    const fn = String((maps[id] && maps[id].functionId) || '').trim();
    if (fn) out[id] = fn;
  });
  return out;
}

function attachOutputFunctions(result, config) {
  const fns = outputFunctionsFromMaps(config);
  const keys = Object.keys(fns);
  if (!result || typeof result !== 'object' || !keys.length) return result;
  result.__outputFunctions = fns;
  if (keys.length === 1) result.__outputFunction = fns[keys[0]];
  return result;
}

function functionIdFromBag(bag, outputId) {
  if (!bag || typeof bag !== 'object' || Array.isArray(bag)) return '';
  const want = String(outputId || '').trim();
  if (want && bag[want]) return String(bag[want]).trim();
  return '';
}

function functionIdFromContext(context, outputId) {
  const prev = (context && context.previous) || {};
  const fromTop = functionIdFromBag(prev.__outputFunctions, outputId);
  if (fromTop) return fromTop;
  if (prev.__outputFunction) return String(prev.__outputFunction).trim();
  const ns = prev.__ns && typeof prev.__ns === 'object' && !Array.isArray(prev.__ns) ? prev.__ns : {};
  const order = Array.isArray(prev.__nsOrder) && prev.__nsOrder.length
    ? prev.__nsOrder.map((s) => String(s || '').trim()).filter(Boolean).reverse()
    : Object.keys(ns).reverse();
  for (let i = 0; i < order.length; i++) {
    const entry = ns[order[i]];
    const fromNs = functionIdFromBag(entry && entry.__outputFunctions, outputId);
    if (fromNs) return fromNs;
    if (entry && entry.__outputFunction) return String(entry.__outputFunction).trim();
  }
  return '';
}

function resolveOutputFunctionId(opts) {
  const cfg = (opts && opts.config) || {};
  const provider = normalizeProvider(opts && (opts.provider || cfg.provider || cfg.connectorId));
  const fromCtx = functionIdFromContext(opts && opts.context, opts && opts.outputId);
  if (fromCtx && getOutputFunction(provider, fromCtx)) return fromCtx;
  const incoming = Array.isArray(opts && opts.incomingFunctionIds)
    ? opts.incomingFunctionIds.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  if (incoming.length === 1 && getOutputFunction(provider, incoming[0])) return incoming[0];
  return inferOutputFunctionId(provider, cfg);
}

function applyResolvedOutputFunction(config, context, extra) {
  const add = extra && typeof extra === 'object' ? extra : {};
  const fnId = resolveOutputFunctionId({
    config,
    context,
    provider: add.provider || (config && (config.provider || config.connectorId)),
    outputId: add.outputId,
    incomingFunctionIds: add.incomingFunctionIds
  });
  const provider = normalizeProvider(add.provider || (config && (config.provider || config.connectorId)));
  const fn = getOutputFunction(provider, fnId);
  return applyOutputFunction(config, fn);
}

module.exports = {
  MATCH_FIELDS,
  loadOutputContracts,
  normalizeProvider,
  providerGroup,
  listOutputFunctions,
  getOutputFunction,
  inferOutputFunctionId,
  fieldsForOutputFunction,
  applyOutputFunction,
  outputFunctionsFromMaps,
  attachOutputFunctions,
  functionIdFromContext,
  resolveOutputFunctionId,
  applyResolvedOutputFunction
};
