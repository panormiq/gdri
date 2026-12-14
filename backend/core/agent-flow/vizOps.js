/**
 * Boutons CRUD d’une visualisation collection : sorties câblables, pas d’écriture ici.
 * Clic Créer (liste) = ouvrir la page formulaire (navigation).
 * Enregistrer = déclencheur Créer (insert) + valeurs envoyées.
 * Sauver une fiche existante = déclencheur / port Modifier (update).
 * Sauver sans id (ancien bouton) = même chaîne que Créer, pas Modifier.
 */

const { nodeNextIds, nodeNextPortIds } = require('./flowGraph');

const VIZ_OP_PORTS = [
  { id: 'create', label: 'Créer' },
  { id: 'save', label: 'Modifier' },
  { id: 'delete', label: 'Supprimer' }
];

function isVizOpPort(port) {
  const p = String(port || '').trim();
  return p === 'create' || p === 'save' || p === 'delete';
}

function isCollectionVizTemplate(tid) {
  const id = String(tid || '').trim();
  return id === 'collection-card' || id === 'collection-items' || id === 'collection-tabs' || id === 'collection-form';
}

function canvasNodes(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function vizTemplateIdOf(node) {
  return String((node && node.config && (node.config.visualizationId || node.config.productionTemplateId)) || '').trim();
}

function vizOpPortsOf(node) {
  if (!node || node.brickId !== 'visualization') return [];
  if (!isCollectionVizTemplate(vizTemplateIdOf(node))) return [];
  return VIZ_OP_PORTS.slice();
}

function vizButtonId(node, op) {
  return String((node && node.id) || '').trim() + ':' + String(op || '').trim();
}

function parseVizButtonTarget(raw) {
  const s = String(raw || '').trim();
  const i = s.lastIndexOf(':');
  if (i <= 0) return null;
  const op = s.slice(i + 1).trim();
  const nodeId = s.slice(0, i).trim();
  if (!nodeId || !isVizOpPort(op)) return null;
  return { nodeId, op };
}

function isButtonTriggerNode(node) {
  if (!node) return false;
  const id = String(node.brickId || '');
  if (id === 'manual-trigger') return true;
  if (id === 'cron-trigger') return false;
  if (id !== 'trigger' && node.kind !== 'trigger') return false;
  const mode = String((node.config && node.config.mode) || 'button').toLowerCase();
  return mode === 'button' || mode === 'manual';
}

function buttonTriggerTargetOf(node) {
  if (!isButtonTriggerNode(node)) return null;
  return parseVizButtonTarget(node && node.config && node.config.buttonTarget);
}

function listVizButtons(flow) {
  const out = [];
  canvasNodes(flow).forEach((n) => {
    vizOpPortsOf(n).forEach((p) => {
      const name = String((n && (n.name || n.slug)) || 'Visualisation').trim() || 'Visualisation';
      out.push({
        id: vizButtonId(n, p.id),
        nodeId: String(n.id || ''),
        slug: String(n.slug || ''),
        op: p.id,
        label: p.label,
        nodeName: name,
        title: name + ' · ' + p.label
      });
    });
  });
  return out;
}

function vizButtonMatches(node, target) {
  if (!node || !target) return false;
  const id = String(node.id || '').trim();
  const slug = String(node.slug || '').trim();
  return target.nodeId === id || (!!slug && target.nodeId === slug);
}

function vizButtonTriggers(flow, vizNode, op) {
  const want = String(op || '').trim();
  if (!isVizOpPort(want)) return [];
  return canvasNodes(flow).filter((n) => {
    const target = buttonTriggerTargetOf(n);
    return !!(target && target.op === want && vizButtonMatches(vizNode, target));
  });
}

function vizButtonTriggerTargets(flow, vizNode, op) {
  const seen = {};
  const out = [];
  vizButtonTriggers(flow, vizNode, op).forEach((tr) => {
    nodeNextIds(tr).forEach((id) => {
      const s = String(id || '').trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      out.push(s);
    });
  });
  return out;
}

function createWriteTriggerHasChain(flow, vizNode) {
  return vizButtonTriggers(flow, vizNode, 'create').some((tr) => nodeNextIds(tr).length > 0);
}

function vizOpWired(node, flow) {
  const out = { create: false, save: false, delete: false };
  vizOpPortsOf(node).forEach((p) => {
    const portIds = nodeNextPortIds(node, p.id);
    const triggerWired = flow ? vizButtonTriggers(flow, node, p.id).length > 0 : false;
    if (p.id === 'create') {
      out.create = portIds.length > 0;
      return;
    }
    if (p.id === 'save') {
      out.save = portIds.length > 0
        || (flow ? vizButtonTriggerTargets(flow, node, 'save').length > 0 : false);
      return;
    }
    out[p.id] = portIds.length > 0 || triggerWired;
  });
  return out;
}

function vizOpTargets(node, op) {
  if (!isVizOpPort(op)) return [];
  return nodeNextPortIds(node, op);
}

function hasSubmittedValues(extras) {
  const v = extras && extras.values;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return Object.keys(v).some((k) => {
    if (k === '__vizOp') return false;
    const val = v[k];
    if (val == null || val === '') return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.keys(val).length > 0;
    return String(val).trim() !== '';
  });
}

function isCreateWrite(extras) {
  return !!(extras && extras.submit) || hasSubmittedValues(extras);
}

function isVizFormTarget(flow, id) {
  const want = String(id || '').trim();
  if (!want) return false;
  const n = canvasNodes(flow).find((x) => x && String(x.id || '').trim() === want);
  return !!(n && n.brickId === 'visualization');
}

function vizOpFireTargets(flow, node, op, extras) {
  const seen = {};
  const out = [];
  function push(id) {
    const s = String(id || '').trim();
    if (!s || seen[s]) return;
    seen[s] = true;
    out.push(s);
  }
  if (op === 'create') {
    if (isCreateWrite(extras)) {
      vizButtonTriggerTargets(flow, node, 'create').forEach(push);
      vizOpTargets(node, 'create').forEach((id) => {
        if (!isVizFormTarget(flow, id)) push(id);
      });
      return out;
    }
    vizOpTargets(node, 'create').forEach(push);
    return out;
  }
  if (op === 'save') {
    const hasId = !!(extras && String(extras.itemId || extras.id || '').trim());
    if (!hasId) {
      vizButtonTriggerTargets(flow, node, 'create').forEach(push);
      vizOpTargets(node, 'create').forEach((id) => {
        if (!isVizFormTarget(flow, id)) push(id);
      });
      return out;
    }
    vizOpTargets(node, 'save').forEach(push);
    vizButtonTriggerTargets(flow, node, 'save').forEach(push);
    return out;
  }
  vizOpTargets(node, op).forEach(push);
  vizButtonTriggerTargets(flow, node, op).forEach(push);
  return out;
}

function itemFromVizOp(values, itemId, op) {
  const fields = values && typeof values === 'object' && !Array.isArray(values) ? { ...values } : {};
  const id = String(op === 'create' ? itemId : (itemId || fields.id || fields._id) || '').trim();
  const item = { ...fields };
  if (id) {
    item.id = id;
    item._id = id;
  }
  return {
    __vizOp: String(op || '').trim(),
    values: fields,
    item,
    id: id || undefined
  };
}

function triggerEventOutput(bag, op) {
  const src = bag && typeof bag === 'object' ? bag : {};
  const values = src.values && typeof src.values === 'object' && !Array.isArray(src.values)
    ? { ...src.values }
    : {};
  const item = src.item && typeof src.item === 'object' && !Array.isArray(src.item)
    ? { ...src.item }
    : { ...values };
  const vizOp = String(src.__vizOp || op || '').trim();
  const id = String(src.id || item.id || item._id || values.id || '').trim();
  if (!vizOp && !id && !Object.keys(values).length && !Object.keys(item).length) {
    return { type: 'trigger-event' };
  }
  if (vizOp) {
    item.__vizOp = vizOp;
    if (!values.__vizOp) values.__vizOp = vizOp;
  }
  if (id) {
    if (!item.id) item.id = id;
    if (!values.id) values.id = id;
  }
  const row = { ...item, ...values };
  if (vizOp) row.__vizOp = vizOp;
  if (id) row.id = id;
  return {
    type: 'trigger-event',
    success: true,
    __vizOp: vizOp,
    id,
    item,
    values,
    ...values,
    items: [row],
    itemsCount: 1
  };
}

/**
 * Contrat d’événement d’un déclencheur bouton visualisation.
 * Pas un connecteur d’entrée graphe : le payload arrive au clic (item / champs).
 */
function vizEventContractFields(op, extraFields) {
  const fields = [];
  const seen = {};
  function add(f) {
    const key = String((f && (f.key || f.name)) || '').trim();
    if (!key || seen[key]) return;
    seen[key] = true;
    fields.push({
      key,
      label: String((f && (f.label || f.title)) || key),
      type: String((f && f.type) || 'text'),
      example: f && f.example
    });
  }
  (Array.isArray(extraFields) ? extraFields : []).forEach(add);
  if (String(op || '') === 'save' || String(op || '') === 'delete') {
    add({ key: 'id', label: 'Id de ligne' });
  }
  add({ key: 'item', label: 'Ligne (événement visualisation)' });
  add({ key: 'values', label: 'Champs du formulaire' });
  add({ key: 'id', label: 'Id de ligne' });
  add({ key: '__vizOp', label: 'Bouton', example: String(op || '') });
  return fields;
}

function vizOpForWriteMode(mode) {
  const m = String(mode || '').toLowerCase();
  if (m === 'insert') return 'create';
  if (m === 'update' || m === 'upsert') return 'save';
  if (m === 'delete' || m === 'remove') return 'delete';
  return '';
}

function stampVizTriggerWithWrite(steps) {
  if (!Array.isArray(steps)) return steps;
  let writeIndex = -1;
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const o = steps[i] && steps[i].output;
    if (!o || o.type === 'visualization') continue;
    const mode = String(o.writeMode || '').toLowerCase();
    if (o.provider === 'collection' || o.deleted || o.elementId
      || mode === 'insert' || mode === 'update' || mode === 'upsert'
      || mode === 'delete' || mode === 'remove') {
      writeIndex = i;
      break;
    }
  }
  if (writeIndex < 0) return steps;
  const write = steps[writeIndex].output;
  const wantOp = vizOpForWriteMode(write.writeMode);
  let from = writeIndex;
  for (let i = writeIndex - 1; i >= 0; i -= 1) {
    const o = steps[i] && steps[i].output;
    if (!o || o.type !== 'trigger-event') continue;
    const op = String(o.__vizOp || '').trim();
    if (wantOp && op && op !== wantOp) continue;
    from = i;
    break;
  }
  const patch = {
    provider: 'collection',
    success: write.success !== false,
    writeMode: write.writeMode || null,
    elementId: write.elementId || write.id || null,
    collectionName: write.collectionName || null,
    collectionId: write.collectionId || null,
    deleted: write.deleted,
    found: write.found,
    body: write.body || null,
    values: write.values || null,
    items: write.items || null,
    itemsCount: write.itemsCount
  };
  for (let i = from; i < writeIndex; i += 1) {
    const s = steps[i];
    const o = s && s.output;
    if (!o || o.type === 'visualization') continue;
    const isTrig = o.type === 'trigger-event';
    const isAction = String(s.brickId || '') === 'action';
    if (!isTrig && !isAction) continue;
    if (isTrig) {
      const op = String(o.__vizOp || '').trim();
      if (wantOp && op && op !== wantOp) continue;
    }
    const next = { ...o, ...patch };
    if (write.debug) next.debug = write.debug;
    else delete next.debug;
    steps[i] = { ...s, output: next };
  }
  return steps;
}

module.exports = {
  VIZ_OP_PORTS,
  isVizOpPort,
  isCollectionVizTemplate,
  vizButtonId,
  parseVizButtonTarget,
  isButtonTriggerNode,
  buttonTriggerTargetOf,
  listVizButtons,
  vizButtonTriggers,
  vizButtonTriggerTargets,
  vizOpPortsOf,
  vizOpWired,
  vizOpTargets,
  vizOpFireTargets,
  hasSubmittedValues,
  isCreateWrite,
  itemFromVizOp,
  triggerEventOutput,
  vizEventContractFields,
  stampVizTriggerWithWrite
};
