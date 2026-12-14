/**
 * CRUD collection V3 (Entrées lecture filtrée + Sortie insert/update/upsert/delete).
 * Fichier : backend/core/agent-flow/collectionWrite.js
 */

const { ObjectId } = require('mongodb');
const { resolveSlot, isBlank } = require('./inputMapping');
const { formatScalar } = require('./dataTable');
const { allOutgoingIds } = require('./flowGraph');
const { parentIdOf, collectionIdOf, mergeCollectionFields } = require('../collection-contract/satelliteParent');
const { applySatellitePairWrite } = require('./satelliteWrite');

const META_KEYS = new Set([
  '_id',
  'id',
  'values',
  'createdAt',
  'updatedAt',
  'entrepriseId',
  '__agentFlowId',
  '__agentRunId',
  '__agentSourceRef',
  '__agentNodeId'
]);

const WRITE_MODES = ['insert', 'update', 'upsert', 'delete'];

function tokenToMappingPath(raw) {
  if (raw == null) return null;
  if (Array.isArray(raw)) {
    const joined = raw.filter(Boolean).join(', ').trim();
    return joined ? { path: '__literal__', literal: joined } : null;
  }
  const token = String(raw).trim();
  if (!token) return null;
  const ns = /^\{\{([\w.]+)\}\}$/.exec(token);
  if (ns) return { path: ns[1], literal: '' };
  return { path: '__literal__', literal: token };
}

function mappedFunctionId(node, outputId) {
  const maps = node && node.config && node.config.outputMaps;
  return String((maps && maps[outputId] && maps[outputId].functionId) || '').trim();
}

function ownerForVizOp(owners, outputId, vizOp) {
  const op = String(vizOp || '').trim();
  const want = op === 'delete'
    ? { 'collection.delete': true }
    : (op === 'save'
      ? { 'collection.update': true, 'collection.upsert': true }
      : (op === 'create' ? { 'collection.insert': true } : null));
  if (!want) return null;
  return owners.find((n) => !!want[mappedFunctionId(n, outputId)]) || null;
}

function runningWriteAction(flow, outputId, context) {
  const want = String(outputId || '').trim();
  if (!want) return null;
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const owners = nodes.filter((n) => {
    if (!n || n.brickId !== 'action') return false;
    return allOutgoingIds(n).map(String).indexOf(want) >= 0;
  });
  if (owners.length <= 1) return owners[0] || null;
  const prev = (context && context.previous) || {};
  const byOp = ownerForVizOp(owners, want, prev.__vizOp);
  if (byOp) return byOp;
  const order = Array.isArray(prev.__nsOrder)
    ? prev.__nsOrder.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  for (let i = order.length - 1; i >= 0; i--) {
    const hit = owners.find((n) => String(n.slug || '').trim() === order[i]);
    if (hit) return hit;
  }
  return null;
}

function mergeIncomingWriteMap(flow, outputId, config, context) {
  const want = String(outputId || '').trim();
  const next = config && typeof config === 'object' ? { ...config } : {};
  if (!want) return next;
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const running = runningWriteAction(flow, outputId, context);
  const mapping = running
    ? {}
    : { ...(next.mapping && typeof next.mapping === 'object' ? next.mapping : {}) };
  const literals = running
    ? {}
    : { ...(next.literals && typeof next.literals === 'object' ? next.literals : {}) };
  const modelFields = Array.isArray(next.modelFields) ? next.modelFields.slice() : [];
  const seen = {};
  modelFields.forEach((f) => {
    const k = String((f && f.key) || '').trim();
    if (k) seen[k] = true;
  });
  nodes.forEach((n) => {
    if (!n || n.brickId !== 'action') return;
    if (running && String(n.id) !== String(running.id)) return;
    if (allOutgoingIds(n).map(String).indexOf(want) < 0) return;
    const map = n.config && n.config.outputMaps && n.config.outputMaps[want];
    if (!map || typeof map !== 'object') return;
    const values = map.values && typeof map.values === 'object' ? map.values : {};
    const openKeys = Array.isArray(map.openKeys) ? map.openKeys : [];
    const keys = {};
    openKeys.forEach((k) => { if (k) keys[String(k)] = true; });
    Object.keys(values).forEach((k) => { if (k) keys[String(k)] = true; });
    Object.keys(keys).forEach((key) => {
      if (key === 'matchField' || key === 'matchValue') return;
      const parsed = tokenToMappingPath(values[key]);
      if (parsed && !String(mapping[key] || '').trim()) {
        mapping[key] = parsed.path;
        if (parsed.path === '__literal__' && parsed.literal) literals[key] = parsed.literal;
      }
      if (!seen[key]) {
        seen[key] = true;
        modelFields.push({ key, label: key, type: 'text' });
      }
    });
  });
  next.mapping = mapping;
  next.literals = literals;
  next.modelFields = modelFields;
  return next;
}

async function getEntrepriseDb(entrepriseId) {
  const database = require('../../config/database');
  return database.getEntrepriseDb(entrepriseId);
}

function asObjectId(value) {
  const s = String(value || '').trim();
  if (s && ObjectId.isValid(s) && s.length === 24) return new ObjectId(s);
  return null;
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeWriteMode(raw) {
  const t = String(raw || 'insert').trim().toLowerCase();
  if (t === 'update' || t === 'replace-row') return 'update';
  if (t === 'upsert') return 'upsert';
  if (t === 'delete' || t === 'remove') return 'delete';
  return 'insert';
}

function normalizeReadMode(raw) {
  const t = String(raw || 'all').trim().toLowerCase();
  return t === 'one' || t === 'first' ? 'one' : 'all';
}

function normalizeMatchField(config, writeMode) {
  const raw = String((config && (config.matchField || config.keyField)) || '').trim();
  if (raw) return raw;
  const mode = writeMode || normalizeWriteMode(config && config.writeMode);
  if (mode === 'upsert') return 'sourceRef';
  if (mode === 'update' || mode === 'delete') return 'id';
  return '';
}

function normalizeMatchScalar(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(normalizeMatchScalar).filter(Boolean).join('\0');
  if (typeof value === 'object') {
    if (value._id != null || value.id != null) {
      return normalizeMatchScalar(value._id != null ? value._id : value.id);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value).trim().toLowerCase();
}

function rowMatches(row, matchField, matchValue) {
  if (!row || typeof row !== 'object') return false;
  const field = String(matchField || '').trim();
  if (!field) return false;
  const want = normalizeMatchScalar(matchValue);
  if (want === '') return false;
  if (field === 'id') {
    return normalizeMatchScalar(row.id || row._id) === want;
  }
  if (field === 'sourceRef') {
    return normalizeMatchScalar(row.__agentSourceRef || row.sourceRef) === want;
  }
  return normalizeMatchScalar(row[field]) === want;
}

function filterCollectionRows(rows, matchField, matchValue, readMode) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  const field = String(matchField || '').trim();
  const mode = normalizeReadMode(readMode);
  const filtered = field && normalizeMatchScalar(matchValue) !== ''
    ? list.filter((row) => rowMatches(row, field, matchValue))
    : list;
  if (mode === 'one') return filtered.slice(0, 1);
  return filtered;
}

function interpolateMatch(executor, context, raw) {
  const text = raw == null ? '' : String(raw);
  if (!text) return '';
  if (text.indexOf('{{') < 0 || !executor) return text.trim();
  const fn = executor.interpolateTemplate || executor.interpolateCompose;
  if (typeof fn !== 'function') return text.trim();
  try {
    return String(fn.call(executor, text, context) || '').trim();
  } catch {
    return text.trim();
  }
}

function resolveCollectionMatchValue(executor, config, context, matchField) {
  const field = String(matchField || '').trim();
  if (executor && context) {
    const slot = resolveSlot(executor, config, 'matchValue', context);
    if (slot.mapped && !isBlank(slot.value)) return slot.value;
  }
  const fromConfig = interpolateMatch(executor, context, config && config.matchValue);
  if (fromConfig) return fromConfig;
  if (!field || !executor || !context) return '';

  if (field !== 'id' && field !== 'sourceRef') {
    const mapped = resolveSlot(executor, config, field, context);
    if (mapped.mapped && !isBlank(mapped.value)) return mapped.value;
    const fromItem = executor.readContextField(context, `item.${field}`);
    if (!isBlank(fromItem)) return fromItem;
    const direct = executor.readContextField(context, field);
    if (!isBlank(direct)) return direct;
    return '';
  }

  if (field === 'id') {
    const id = executor.readContextField(context, 'id')
      || executor.readContextField(context, 'item.id')
      || executor.readContextField(context, 'elementId')
      || executor.readContextField(context, '_id')
      || executor.readContextField(context, 'item._id');
    return isBlank(id) ? '' : id;
  }

  return sourceRefOf(executor, context);
}

async function findCollectionDoc(db, config) {
  const id = String((config && config.collectionId) || '').trim();
  const slug = String((config && config.collectionNamespace) || '').trim();
  if (!id && !slug) return null;
  let col = null;
  const oid = asObjectId(id);
  if (oid) col = await db.collection('collections').findOne({ _id: oid });
  if (!col && slug) {
    col = await db.collection('collections').findOne({ slug })
      || await db.collection('collections').findOne({ name: slug });
  }
  return col;
}

function modelFieldsToV3(fields) {
  return (Array.isArray(fields) ? fields : []).map((f) => ({
    name: String((f && (f.key || f.name)) || '').trim(),
    label: String((f && (f.label || f.key || f.name)) || ''),
    type: String((f && (f.type || f.typeRef)) || 'text') || 'text',
    required: !!(f && f.required)
  })).filter((f) => f.name);
}

function collectionIdFromContext(context) {
  const prev = (context && context.previous) || {};
  const direct = String(prev.collectionId || '').trim();
  if (direct) return direct;
  const ns = prev.__ns && typeof prev.__ns === 'object' ? prev.__ns : {};
  const order = Array.isArray(prev.__nsOrder) ? prev.__nsOrder : Object.keys(ns);
  for (let i = 0; i < order.length; i += 1) {
    const id = String((ns[order[i]] && ns[order[i]].collectionId) || '').trim();
    if (id) return id;
  }
  return '';
}

function fieldKeysOf(cfg) {
  return (Array.isArray(cfg && cfg.modelFields) ? cfg.modelFields : [])
    .map((f) => String((f && (f.key || f.name)) || '').trim())
    .filter(Boolean)
    .sort()
    .join(',');
}

function isSeedJsonData(cfg) {
  return !!(cfg && Array.isArray(cfg.modelRows) && cfg.modelRows.length
    && !String(cfg.collectionId || '').trim());
}

function configsShareModel(cfg, hint) {
  if (!cfg || !hint) return true;
  const hintName = String(hint.modelName || '').trim();
  const name = String(cfg.modelName || '').trim();
  if (hintName && name && hintName !== name) return false;
  const want = fieldKeysOf(hint);
  const got = fieldKeysOf(cfg);
  if (want && got && want !== got) return false;
  return true;
}

function collectionHintFromFlow(flow) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  let withId = null;
  let withModel = null;
  nodes.forEach((n) => {
    if (!n || n.brickId !== 'data' || !n.config) return;
    if (String(n.config.collectionId || '').trim()) withId = n.config;
    else if (Array.isArray(n.config.modelFields) && n.config.modelFields.length && !isSeedJsonData(n.config)) {
      withModel = n.config;
    }
  });
  return withId || withModel || null;
}

function resolveWriteCollectionConfig(flow, config, context) {
  const next = { ...(config || {}) };
  if (!String(next.collectionId || '').trim()) {
    next.collectionId = collectionIdFromContext(context);
  }
  const hint = collectionHintFromFlow(flow);
  if (hint) {
    if (!String(next.collectionId || '').trim() && hint.collectionId) {
      next.collectionId = String(hint.collectionId).trim();
    }
    if (!String(next.collectionNamespace || '').trim() && hint.collectionNamespace) {
      next.collectionNamespace = String(hint.collectionNamespace).trim();
    }
    if (!String(next.modelName || '').trim() && hint.modelName) {
      next.modelName = String(hint.modelName).trim();
    }
    if (!(Array.isArray(next.modelFields) && next.modelFields.length) && Array.isArray(hint.modelFields)) {
      next.modelFields = hint.modelFields;
    }
  }
  return next;
}

function collectionSlugForFlow(flow, name) {
  const { slugify } = require('./nodeNamespace');
  const flowId = String((flow && (flow._id || flow.id)) || 'flow').slice(-8);
  return 'agent-' + slugify(name || 'elements', 'elements') + '-' + flowId;
}

async function ensureCollectionDoc(db, config, flow, entrepriseId) {
  let col = await findCollectionDoc(db, config);
  if (col) return col;
  const fields = modelFieldsToV3(config && config.modelFields);
  if (!fields.length) return null;
  const name = String((config && config.modelName) || 'Éléments').trim() || 'Éléments';
  const slug = String((config && config.collectionNamespace) || '').trim() || collectionSlugForFlow(flow, name);
  col = await db.collection('collections').findOne({ slug });
  if (col) return col;
  const now = new Date();
  const payload = {
    version: '1.0.0',
    dataRevision: 0,
    name,
    slug,
    fields,
    tags: ['agent'],
    entrepriseId,
    createdAt: now,
    updatedAt: now
  };
  const inserted = await db.collection('collections').insertOne(payload);
  return { _id: inserted.insertedId, ...payload };
}

function isJsonCollectionData(node) {
  if (!node || node.brickId !== 'data' || !node.config) return false;
  const p = String(node.config.provider || '').toLowerCase();
  if (p === 'mail' || p === 'facebook' || p === 'http' || p === 'flow' || p === 'flux') return false;
  if (p === 'json' || p === 'collection') return true;
  return looksLikeJsonCollectionData(node.config);
}

function looksLikeJsonCollectionData(config) {
  const cfg = config || {};
  if (String(cfg.collectionId || '').trim()) return true;
  if (String(cfg.collectionNamespace || '').trim()) return true;
  if (String(cfg.presetId || '').trim()) return true;
  if (String(cfg.schemaSlug || '').trim()) return true;
  if (Array.isArray(cfg.modelFields) && cfg.modelFields.length) return true;
  if (Array.isArray(cfg.modelRows) && cfg.modelRows.length) return true;
  return false;
}

function bindCollectionIdOnNodes(nodes, collectionId, collectionNamespace, hint) {
  const id = String(collectionId || '').trim();
  const ns = String(collectionNamespace || '').trim();
  if (!id || !Array.isArray(nodes)) return false;
  let changed = false;
  nodes.forEach((n) => {
    if (!n || !n.config) return;
    const cfg = n.config;
    const isData = isJsonCollectionData(n) && configsShareModel(cfg, hint);
    const isOut = n.brickId === 'output'
      && String(cfg.provider || cfg.connectorId || '').toLowerCase() === 'collection'
      && configsShareModel(cfg, hint);
    if (!isData && !isOut) return;
    if (!String(cfg.collectionId || '').trim()) {
      cfg.collectionId = id;
      changed = true;
    }
    if (ns && !String(cfg.collectionNamespace || '').trim()) {
      cfg.collectionNamespace = ns;
      changed = true;
    }
  });
  return changed;
}

function collectionBindingsOf(flow, collectionId, collectionNamespace, hint) {
  const id = String(collectionId || '').trim();
  const ns = String(collectionNamespace || '').trim();
  const next = { ...((flow && flow.collectionBindings) || {}) };
  if (!id) return next;
  next.default = id;
  next.collection = id;
  if (ns) next[ns] = id;
  const modelName = String((hint && hint.modelName) || '').trim();
  if (modelName) next[modelName] = id;
  return next;
}

function refFromCollectionOutputs(flow, config) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const outs = nodes.filter((n) => n && n.brickId === 'output'
    && String((n.config && (n.config.provider || n.config.connectorId)) || '').toLowerCase() === 'collection');
  const matching = outs.filter((n) => configsShareModel(n.config, config));
  const pick = (matching.length ? matching : outs).find((n) => n && n.config && (
    String(n.config.collectionId || '').trim() || String(n.config.collectionNamespace || '').trim()
  ));
  if (!pick || !pick.config) return { collectionId: '', collectionNamespace: '' };
  return {
    collectionId: String(pick.config.collectionId || '').trim(),
    collectionNamespace: String(pick.config.collectionNamespace || '').trim()
  };
}

function resolveJsonCollectionRef(flow, config) {
  const cfg = config && typeof config === 'object' ? config : {};
  let id = String(cfg.collectionId || '').trim();
  let slug = String(cfg.collectionNamespace || '').trim();
  if (isSeedJsonData(cfg)) {
    return { collectionId: id, collectionNamespace: slug };
  }
  const bindings = (flow && flow.collectionBindings) || {};
  const modelName = String(cfg.modelName || '').trim();
  if (!id && slug && bindings[slug]) id = String(bindings[slug]).trim();
  if (!id && modelName && bindings[modelName]) id = String(bindings[modelName]).trim();
  if (!id) id = String(bindings.default || bindings.collection || '').trim();
  if (!id || !slug) {
    const fromOut = refFromCollectionOutputs(flow, cfg);
    if (!id) id = fromOut.collectionId;
    if (!slug) slug = fromOut.collectionNamespace;
  }
  if (!id && !slug && (modelName || (Array.isArray(cfg.modelFields) && cfg.modelFields.length))) {
    slug = collectionSlugForFlow(flow, modelName || 'Éléments');
  }
  return { collectionId: id, collectionNamespace: slug };
}

function persistCollectionBindingsPatch(flow, collectionId, collectionNamespace, hint) {
  return {
    collectionBindings: collectionBindingsOf(flow, collectionId, collectionNamespace, hint)
  };
}

function collectionPersistSet(doc, collectionId, collectionNamespace, hint) {
  const id = String(collectionId || '').trim();
  const ns = String(collectionNamespace || '').trim();
  const canvasNodes = doc && doc.canvas && Array.isArray(doc.canvas.nodes) ? doc.canvas.nodes : [];
  const stepNodes = Array.isArray(doc && doc.steps) ? doc.steps : [];
  const canvasChanged = bindCollectionIdOnNodes(canvasNodes, id, ns, hint);
  const stepsChanged = bindCollectionIdOnNodes(stepNodes, id, ns, hint);
  const patch = persistCollectionBindingsPatch(doc, id, ns, hint);
  if (canvasChanged && doc && doc.canvas) patch.canvas = doc.canvas;
  if (stepsChanged && doc && Array.isArray(doc.steps)) patch.steps = doc.steps;
  return patch;
}

async function persistCollectionIdOnFlow(executor, flow, collectionId, collectionNamespace, hint) {
  const id = String(collectionId || '').trim();
  if (!id || !flow || !flow._id) return;
  const ns = String(collectionNamespace || '').trim();
  const local = collectionPersistSet(flow, id, ns, hint);
  flow.collectionBindings = local.collectionBindings;
  if (!executor || !executor.database) return;
  try {
    const { AgentFlowService } = require('./AgentFlowService');
    const svc = new AgentFlowService(executor.database);
    if (typeof executor.database.connect === 'function') {
      await executor.database.connect();
    }
    const latest = await svc.getFlowById(flow._id);
    if (!latest) return;
    const patch = collectionPersistSet(latest, id, ns, hint);
    patch.updatedAt = new Date();
    await svc.flowsCol().updateOne({ _id: latest._id }, { $set: patch });
    flow.collectionBindings = patch.collectionBindings;
  } catch (err) {
    console.warn('Collection liée au flux :', err && err.message);
  }
}

async function writeCollectionOutput(executor, flow, config, context) {
  const entrepriseId = flow && flow.entrepriseId;
  if (!entrepriseId) throw new Error('Sortie collection : entreprise manquante');
  const db = await getEntrepriseDb(entrepriseId);
  if (!db) throw new Error('Sortie collection : base client introuvable');

  const cfg = resolveWriteCollectionConfig(flow, config, context);
  const col = await ensureCollectionDoc(db, cfg, flow, entrepriseId);
  if (!col) {
    throw new Error('Sortie collection : choisissez une collection existante, ou créez-en une dans l’éditeur.');
  }
  await persistCollectionIdOnFlow(executor, flow, col._id, col.slug, cfg);

  const parentCol = parentIdOf(col)
    ? await findCollectionDoc(db, { collectionId: parentIdOf(col) })
    : null;
  const fields = fieldsFromCollection(
    parentCol ? { fields: mergeCollectionFields(parentCol.fields, col.fields) } : col,
    cfg
  );
  if (!fields.length) {
    throw new Error('Collection sans champs. Ouvrez l’éditeur pour définir le schéma, puis réessayez.');
  }

  const now = new Date();
  const colId = String(col._id);
  const dataCol = db.collection(`collection_data_${colId}`);
  const writeMode = normalizeWriteMode(cfg.writeMode);
  const matchField = normalizeMatchField(cfg, writeMode);
  const sourceRef = sourceRefOf(executor, context);
  const flowId = String((flow && (flow._id || flow.id)) || '');
  const runId = runIdOf(context);
  const matchValue = writeMode === 'insert'
    ? ''
    : resolveCollectionMatchValue(executor, cfg, context, matchField);

  const entry = {};
  const missing = [];
  if (writeMode !== 'delete') {
    fields.forEach((field) => {
      const value = valueForField(executor, cfg, context, field);
      if (value === undefined) {
        if (field.required && writeMode === 'insert') missing.push(field.label || field.key);
        return;
      }
      entry[field.key] = value;
    });
    if (
      matchField
      && matchField !== 'id'
      && matchField !== 'sourceRef'
      && entry[matchField] === undefined
      && !isBlank(matchValue)
    ) {
      const field = fields.find((f) => f.key === matchField);
      const coerced = field ? coerceValue(field, matchValue) : matchValue;
      if (coerced !== undefined) entry[matchField] = coerced;
    }
  }

  if (writeMode === 'insert' && !Object.keys(entry).length) {
    throw new Error('Sortie collection : aucun champ rempli. Le formulaire n’a pas atteint l’enregistrement.');
  }

  if (writeMode !== 'insert' && writeMode !== 'upsert' && isBlank(matchValue)) {
    throw new Error('Sortie collection : indiquez la clé de la ligne à '
      + (writeMode === 'delete' ? 'supprimer' : 'mettre à jour') + '.');
  }

  const writeSpec = {
    now,
    flowId,
    runId,
    sourceRef: sourceRef || (matchField === 'sourceRef' ? matchValue : '')
  };
  const applied = parentCol
    ? await applySatellitePairWrite({
      db,
      col,
      parent: parentCol,
      writeMode,
      entry,
      matchField,
      matchValue: matchField === 'sourceRef' ? (matchValue || sourceRef) : matchValue,
      applyCollectionWrite,
      findExistingDoc,
      ...writeSpec
    })
    : await applyCollectionWrite(dataCol, {
      writeMode,
      existing: (writeMode === 'insert' || isBlank(matchValue))
        ? null
        : await findExistingDoc(
          dataCol,
          matchField,
          matchField === 'sourceRef' ? (matchValue || sourceRef) : matchValue,
          matchField === 'sourceRef' ? flowId : ''
        ),
      entry,
      ...writeSpec
    });

  try {
    const ids = [colId];
    if (parentCol) ids.push(collectionIdOf(parentCol) || String(parentCol._id || ''));
    for (let i = 0; i < ids.length; i += 1) {
      const oid = asObjectId(ids[i]);
      if (!oid) continue;
      await db.collection('collections').updateOne(
        { _id: oid },
        { $set: { updatedAt: now }, $inc: { dataRevision: 1 } }
      );
    }
  } catch {
    /* la ligne est écrite ; la révision servira au prochain touch */
  }

  const fieldKeys = Object.keys(entry).filter((k) => !META_KEYS.has(k));
  const item = { id: applied.elementId };
  fieldKeys.forEach((k) => {
    const val = entry[k];
    if (val == null || val === '') return;
    item[k] = Array.isArray(val) ? val.join(', ') : val;
  });
  const labelRaw = String(item.name || item.title || item.label || applied.elementId || '').trim();
  const label = labelRaw.indexOf('gdri-agent-nodes') >= 0 ? String(applied.elementId || '') : labelRaw;
  const verb = applied.written === 'delete'
    ? 'supprimé'
    : (applied.written === 'update' ? 'modifié' : (applied.written === 'upsert' ? 'enregistré' : 'créé'));
  Object.keys(item).forEach((k) => {
    if (typeof item[k] === 'string' && item[k].indexOf('gdri-agent-nodes') >= 0) delete item[k];
  });
  return {
    type: 'output-result',
    success: true,
    provider: 'collection',
    collectionId: colId,
    collectionNamespace: String(col.slug || col.name || colId),
    collectionName: String(col.name || col.slug || ''),
    elementId: applied.elementId,
    writeMode: applied.written,
    matchField: matchField || '',
    found: !!applied.found,
    deleted: applied.written === 'delete',
    missingRequired: missing,
    fields: fieldKeys,
    id: applied.elementId,
    name: label,
    values: { ...item },
    items: [item],
    itemsCount: 1,
    body: verb + (label ? ' · ' + label : '')
  };
}

function fieldsFromCollection(col, config) {
  const raw = (col && Array.isArray(col.fields) && col.fields.length)
    ? col.fields
    : (Array.isArray(config && config.modelFields) ? config.modelFields : []);
  return raw.map((f) => ({
    key: String((f && (f.name || f.key)) || '').trim(),
    label: String((f && (f.label || f.name || f.key)) || ''),
    type: String((f && (f.type || f.typeRef || (f.ui && f.ui.uiType) || 'text')) || 'text').toLowerCase(),
    table: !!(f && (f.table || String((f.type || f.typeRef || '')).toLowerCase() === 'array'
      || String((f.type || f.typeRef || '')).toLowerCase() === 'tags')),
    required: !!(f && f.required)
  })).filter((f) => f.key && !META_KEYS.has(f.key));
}

function jsonScalarList(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim();
  if (s.charAt(0) !== '[' || s.charAt(s.length - 1) !== ']') return null;
  try {
    const parsed = JSON.parse(s);
    if (!Array.isArray(parsed)) return null;
    if (parsed.some((v) => v != null && typeof v === 'object')) return null;
    return parsed.map((v) => String(v == null ? '' : v).trim()).filter(Boolean);
  } catch {
    return null;
  }
}

function coerceValue(field, value) {
  if (value === undefined || value === null) return undefined;
  const type = String((field && field.type) || 'text').toLowerCase();
  const asTable = !!(field && field.table) || type === 'array' || type === 'tags';
  if (asTable || Array.isArray(value) || jsonScalarList(value)) {
    const fromJson = jsonScalarList(value);
    const list = Array.isArray(value)
      ? value
      : (fromJson || (typeof value === 'string'
        ? value.split(/[,;\n]+/).map((v) => v.trim()).filter(Boolean)
        : [value]));
    if (!asTable && Array.isArray(value) && value.some((v) => v != null && typeof v === 'object')) {
      /* liste d’objets : laisser le formatScalar plus bas */
    } else {
      return list.map((item) => {
        const inner = { ...(field || {}), table: false, type: type === 'array' || type === 'tags' ? 'text' : type };
        const coerced = coerceValue(inner, item);
        return coerced === undefined ? '' : coerced;
      }).filter((item) => {
        if (item == null) return false;
        if (typeof item === 'string') return item.trim() !== '';
        return true;
      });
    }
  }
  if (type === 'boolean' || type === 'bool') {
    if (typeof value === 'boolean') return value;
    const s = String(value).trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'oui' || s === 'yes') return true;
    if (s === 'false' || s === '0' || s === 'non' || s === 'no' || s === '') return false;
    return Boolean(value);
  }
  if (type === 'number' || type === 'integer' || type === 'currency') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const n = Number(String(value).replace(',', '.'));
    return Number.isFinite(n) ? n : undefined;
  }
  if (type === 'array' || type === 'tags') {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      return value.split(/[,;\n]+/).map((v) => v.trim()).filter(Boolean);
    }
  }
  if (type === 'file' || type === 'image' || type === 'json') {
    if (typeof value === 'object') return value;
  }
  if (typeof value === 'object') {
    const formatted = formatScalar(value);
    return formatted === '' ? undefined : formatted;
  }
  const text = formatScalar(value);
  return text === '' ? undefined : text;
}

function valueForField(executor, config, context, field) {
  const resolved = resolveSlot(executor, config, field.key, context);
  if (resolved.mapped && !isBlank(resolved.value)) {
    return coerceValue(field, resolved.value);
  }
  const fromItem = executor.readContextField(context, `item.${field.key}`);
  if (!isBlank(fromItem)) return coerceValue(field, fromItem);
  const fromValues = executor.readContextField(context, `values.${field.key}`);
  if (!isBlank(fromValues)) return coerceValue(field, fromValues);
  const direct = executor.readContextField(context, field.key);
  if (!isBlank(direct)) return coerceValue(field, direct);
  if (resolved.mapped) return coerceValue(field, resolved.value);
  return undefined;
}

function sourceRefOf(executor, context) {
  const raw = executor.readContextField(context, 'sourceRef')
    || executor.readContextField(context, 'item.sourceRef')
    || executor.readContextField(context, 'messageId')
    || (context && context.message && (context.message.sourceRef || context.message.messageId))
    || '';
  return String(raw || '').trim();
}

function runIdOf(context) {
  if (!context) return '';
  if (context.runId) return String(context.runId);
  if (context.run && (context.run._id || context.run.id)) return String(context.run._id || context.run.id);
  return '';
}

async function findExistingDoc(dataCol, matchField, matchValue, flowId) {
  const field = String(matchField || '').trim();
  if (!field || isBlank(matchValue)) return null;

  if (field === 'id') {
    const oid = asObjectId(matchValue);
    if (oid) {
      const byOid = await dataCol.findOne({ _id: oid });
      if (byOid) return byOid;
    }
    const s = String(matchValue).trim();
    return dataCol.findOne({ $or: [{ id: s }, { _id: s }] });
  }

  if (field === 'sourceRef') {
    const q = { __agentSourceRef: String(matchValue).trim() };
    if (flowId) q.__agentFlowId = flowId;
    return dataCol.findOne(q);
  }

  const exact = await dataCol.findOne({ [field]: matchValue });
  if (exact) return exact;
  const trimmed = typeof matchValue === 'string' ? matchValue.trim() : matchValue;
  if (trimmed !== matchValue) {
    const again = await dataCol.findOne({ [field]: trimmed });
    if (again) return again;
  }
  if (typeof trimmed === 'string' && trimmed) {
    return dataCol.findOne({
      [field]: { $regex: `^${escapeRegex(trimmed)}$`, $options: 'i' }
    });
  }
  return null;
}

function writePayload(entry, now, flowId, runId, sourceRef) {
  const payload = { ...entry };
  delete payload._id;
  delete payload.id;
  delete payload.createdAt;
  const values = {};
  Object.keys(payload).forEach((k) => {
    if (META_KEYS.has(k) || String(k).indexOf('__') === 0) return;
    values[k] = payload[k];
  });
  if (Object.keys(values).length) payload.values = values;
  payload.__agentFlowId = flowId || null;
  payload.__agentRunId = runId || null;
  if (sourceRef) payload.__agentSourceRef = sourceRef;
  payload.updatedAt = now;
  return payload;
}

async function applyCollectionWrite(dataCol, spec) {
  const writeMode = normalizeWriteMode(spec && spec.writeMode);
  const existing = spec && spec.existing;
  const now = (spec && spec.now) || new Date();
  const payload = writePayload(
    (spec && spec.entry) || {},
    now,
    spec && spec.flowId,
    spec && spec.runId,
    spec && spec.sourceRef
  );

  if (writeMode === 'delete') {
    if (!existing || !existing._id) {
      throw new Error('Sortie collection : aucune ligne à supprimer (clé introuvable).');
    }
    await dataCol.deleteOne({ _id: existing._id });
    return { written: 'delete', elementId: String(existing._id), found: true };
  }

  if (writeMode === 'update') {
    if (!existing || !existing._id) {
      throw new Error('Sortie collection : aucune ligne à mettre à jour (clé introuvable).');
    }
    await dataCol.updateOne({ _id: existing._id }, { $set: payload });
    return { written: 'update', elementId: String(existing._id), found: true };
  }

  if (writeMode === 'upsert' && existing && existing._id) {
    await dataCol.updateOne({ _id: existing._id }, { $set: payload });
    return { written: 'update', elementId: String(existing._id), found: true };
  }

  payload.createdAt = now;
  const inserted = await dataCol.insertOne(payload);
  return { written: 'insert', elementId: String(inserted.insertedId), found: false };
}

module.exports = {
  WRITE_MODES,
  META_KEYS,
  writeCollectionOutput,
  findCollectionDoc,
  fieldsFromCollection,
  normalizeWriteMode,
  normalizeReadMode,
  normalizeMatchField,
  rowMatches,
  filterCollectionRows,
  resolveCollectionMatchValue,
  applyCollectionWrite,
  findExistingDoc,
  resolveWriteCollectionConfig,
  collectionHintFromFlow,
  bindCollectionIdOnNodes,
  isSeedJsonData,
  collectionSlugForFlow,
  resolveJsonCollectionRef,
  persistCollectionBindingsPatch,
  collectionPersistSet,
  runningWriteAction,
  mergeIncomingWriteMap
};
