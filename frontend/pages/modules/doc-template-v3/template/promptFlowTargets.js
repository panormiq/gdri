/**
 * Contrats des blocs branchés après l’IA, lus depuis le flux et les contrats.
 * Même source que la sortie mail : output-contracts ou inputContract du bloc.
 */

function agentApi(path) {
  const base = String(window.API_BASE_URL || '').replace(/\/$/, '');
  return base + '/agent-flows' + path;
}

function canvasQuery() {
  const q = new URLSearchParams(window.location.search);
  return {
    flowId: String(q.get('flowId') || '').trim(),
    nodeId: String(q.get('nodeId') || '').trim()
  };
}

function portIds(node, port) {
  const ports = node && node.nextPortIds && typeof node.nextPortIds === 'object' ? node.nextPortIds : {};
  const list = ports[port];
  if (Array.isArray(list)) {
    return list.map((id) => String(id || '').trim()).filter(Boolean);
  }
  const one = String(list || '').trim();
  return one ? [one] : [];
}

function outgoingIds(node) {
  const out = [];
  const push = (id) => {
    const value = String(id || '').trim();
    if (value && out.indexOf(value) < 0) out.push(value);
  };
  if (!node) return out;
  (Array.isArray(node.nextIds) ? node.nextIds : []).forEach(push);
  (Array.isArray(node.nextFalseIds) ? node.nextFalseIds : []).forEach(push);
  push(node.nextId);
  push(node.nextFalseId);
  const ports = node.nextPortIds && typeof node.nextPortIds === 'object' ? node.nextPortIds : {};
  Object.keys(ports).forEach((key) => {
    const list = ports[key];
    if (Array.isArray(list)) list.forEach(push);
    else push(list);
  });
  return out;
}

function slugOf(node) {
  const raw = String((node && (node.slug || node.name || node.brickId)) || 'bloc');
  const slug = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return slug || 'bloc';
}

function asFields(list) {
  return (Array.isArray(list) ? list : []).map((field) => {
    const key = String((field && field.key) || '').trim();
    if (!key) return null;
    return {
      key,
      label: String((field && field.label) || key),
      type: String((field && field.type) || 'text')
    };
  }).filter(Boolean);
}

function outputFields(node, outputs) {
  const cfg = (node && node.config) || {};
  let provider = String(cfg.provider || cfg.connectorId || '').trim().toLowerCase();
  if (provider === 'mail-out' || provider === 'mail-in' || provider === 'email') provider = 'mail';
  const providers = (outputs && outputs.providers) || {};
  let group = provider && providers[provider] ? providers[provider] : null;
  if (!group && provider) {
    Object.keys(providers).some((id) => {
      const aliases = (providers[id] && providers[id].aliases) || [];
      if (id === provider || aliases.indexOf(provider) >= 0) {
        group = providers[id];
        return true;
      }
      return false;
    });
  }
  const functions = (group && group.functions) || [];
  const fnId = String(cfg.functionId || cfg.outputFunction || '').trim();
  const fn = functions.find((item) => item && item.id === fnId) || functions[0];
  if (!fn || String(fn.fieldMode || 'static') !== 'static') return [];
  return asFields(fn.fields);
}

function contractFields(node, contracts) {
  const hit = (contracts || []).find((item) => item && item.brickId === node.brickId);
  return asFields(hit && hit.fields);
}

function pushDataField(list, seen, field) {
  const key = String((field && (field.key || field.name)) || '').trim();
  if (!key || seen[key]) return;
  seen[key] = true;
  list.push({
    key,
    label: String((field && (field.label || field.name || field.key)) || key)
  });
}

function fieldsStoredOn(node) {
  const cfg = (node && node.config) || {};
  return []
    .concat(Array.isArray(cfg.modelFields) ? cfg.modelFields : [])
    .concat(Array.isArray(cfg.fields) ? cfg.fields : []);
}

function incomingIds(id, byId) {
  const out = [];
  Object.keys(byId).forEach((nid) => {
    const node = byId[nid];
    if (node && outgoingIds(node).indexOf(id) >= 0 && out.indexOf(nid) < 0) out.push(nid);
  });
  return out;
}

function connectorGroup(contracts, provider) {
  const connectors = (contracts && contracts.connectors) || {};
  const key = String(provider || '').trim().toLowerCase();
  if (!key) return null;
  if (connectors[key]) return { id: key, group: connectors[key] };
  const found = Object.keys(connectors).find((cid) => {
    const group = connectors[cid] || {};
    const names = [cid, group.provider, group.connectorId].concat(group.aliases || []);
    return names.some((name) => String(name || '').toLowerCase() === key);
  });
  return found ? { id: found, group: connectors[found] } : null;
}

function pushInputField(list, seen, field) {
  const key = String((field && (field.key || field.name)) || '').trim();
  const local = key.split('.').pop();
  if (!key || seen[key]) return;
  if (local === 'item' || local === 'items' || local === 'itemsCount' || local === 'itemIndex' || local === 'itemNumber') return;
  seen[key] = true;
  list.push({
    key,
    label: String((field && (field.label || field.name || field.key)) || key),
    type: String((field && field.type) || 'text')
  });
}

function fieldsForDataNode(node, contracts) {
  const list = [];
  const seen = {};
  const stored = fieldsStoredOn(node);
  if (stored.length) {
    stored.forEach((field) => pushInputField(list, seen, field));
    return list;
  }
  const provider = String((node.config && (node.config.provider || node.config.connectorId)) || '').trim().toLowerCase();
  if (provider === 'flow' || provider === 'flux') {
    [
      { key: 'text', label: 'Texte' },
      { key: 'html', label: 'HTML' },
      { key: 'css', label: 'CSS' },
      { key: 'surface', label: 'Surface' },
      { key: 'label', label: 'Libellé' },
      { key: 'response', label: 'Réponse' }
    ].forEach((field) => pushInputField(list, seen, field));
    return list;
  }
  const hit = connectorGroup(contracts, provider);
  if (!hit) return list;
  const selected = Array.isArray(node.config && node.config.kinds) ? node.config.kinds.map(String) : [];
  const kinds = (hit.group.kinds || []).filter((kind) => !selected.length || selected.indexOf(String(kind.id)) >= 0);
  const exclusive = kinds.length > 0 && kinds.every((kind) => kind && kind.schemaExclusive);
  if (!exclusive) {
    ((contracts.envelope && contracts.envelope.fields) || []).forEach((field) => {
      const allowed = (field && field.connectors) || [];
      if (!allowed.length || allowed.indexOf(hit.id) >= 0 || allowed.indexOf(hit.group.provider) >= 0) {
        pushInputField(list, seen, field);
      }
    });
  }
  kinds.forEach((kind) => ((kind && kind.fields) || []).forEach((field) => pushInputField(list, seen, field)));
  return list;
}

function collectInputs(start, byId, contracts) {
  const inputs = [];
  const seen = {};
  function walk(id, depth) {
    if (!id || depth > 6 || seen[id]) return;
    seen[id] = true;
    incomingIds(id, byId).forEach((nid) => {
      const node = byId[nid];
      if (!node) return;
      if (node.brickId === 'data' && !inputs.some((item) => item.id === 'flow:' + node.id)) {
        const fields = fieldsForDataNode(node, contracts);
        if (fields.length) {
          inputs.push({
            id: 'flow:' + node.id,
            label: String(node.name || 'Entrées'),
            slug: slugOf(node),
            provider: String((node.config && node.config.provider) || ''),
            type: 'flow',
            fromFlow: true,
            mapFields: false,
            fields
          });
        }
      }
      const mode = String((node.config && node.config.mode) || '').trim().toLowerCase();
      if (node.brickId === 'trigger' && (mode === 'chat' || mode === 'message')
        && !inputs.some((item) => item.id === 'flow:' + node.id)) {
        inputs.push({
          id: 'flow:' + node.id,
          label: String(node.name || 'Message du chat'),
          slug: slugOf(node),
          provider: 'chat',
          type: 'flow',
          fromFlow: true,
          simple: true,
          mapFields: false,
          fields: [{ key: 'text', label: 'Texte' }]
        });
      }
      walk(node.id, depth + 1);
    });
  }
  walk(start.id, 0);
  return inputs;
}

function dataFieldsBefore(nodeId, byId) {
  const list = [];
  const seen = {};
  const visited = {};
  function walk(id, depth) {
    if (!id || depth > 6 || visited[id]) return;
    visited[id] = true;
    Object.keys(byId).forEach((nid) => {
      const node = byId[nid];
      if (!node || outgoingIds(node).indexOf(id) < 0) return;
      if (node.brickId === 'data') fieldsStoredOn(node).forEach((field) => pushDataField(list, seen, field));
      walk(node.id, depth + 1);
    });
  }
  walk(nodeId, 0);
  const self = byId[nodeId];
  if (self) fieldsStoredOn(self).forEach((field) => pushDataField(list, seen, field));
  return list;
}

function emptyPromptFlow() {
  return { targets: [], reasoning: false, inputs: [] };
}

export async function loadPromptTargets() {
  const ctx = canvasQuery();
  if (!ctx.flowId || !ctx.nodeId) return emptyPromptFlow();
  const [flowRes, blocksRes, actionsRes, dataRes] = await Promise.all([
    fetch(agentApi('/flows/' + encodeURIComponent(ctx.flowId)), { credentials: 'include' }).then((r) => r.json()),
    fetch(agentApi('/block-contracts'), { credentials: 'include' }).then((r) => r.json()),
    fetch(agentApi('/action-contracts'), { credentials: 'include' }).then((r) => r.json()),
    fetch(agentApi('/data-contracts'), { credentials: 'include' }).then((r) => r.json())
  ]);
  const nodes = (flowRes && flowRes.flow && flowRes.flow.canvas && flowRes.flow.canvas.nodes) || [];
  const byId = {};
  nodes.forEach((node) => {
    if (node && node.id) byId[node.id] = node;
  });
  const start = byId[ctx.nodeId];
  if (!start) return emptyPromptFlow();
  const contracts = (blocksRes && blocksRes.contracts) || [];
  const outputs = (actionsRes && actionsRes.outputs) || {};
  const targets = [];
  const seen = {};
  seen[start.id] = true;

  function visit(id, depth) {
    if (!id || depth > 6 || seen[id]) return;
    const node = byId[id];
    if (!node) return;
    seen[id] = true;
    let fields = node.brickId === 'output' ? outputFields(node, outputs) : [];
    if (!fields.length && node.brickId !== 'ia') fields = contractFields(node, contracts);
    fields = fields.filter((field) => field.key !== 'reflexion');
    if (fields.length && node.brickId !== 'ia') {
      targets.push({
        id: node.id,
        brickId: node.brickId,
        label: String(node.name || node.brickId || 'Bloc'),
        slug: slugOf(node),
        displayType: String((node.config && node.config.displayType) || '').trim().toLowerCase(),
        dataFields: node.brickId === 'visualization' ? dataFieldsBefore(node.id, byId) : [],
        fields
      });
    }
    outgoingIds(node).forEach((next) => visit(next, depth + 1));
  }

  outgoingIds(start).forEach((id) => visit(id, 0));
  const dataContracts = (dataRes && dataRes.contracts) || {};
  return {
    targets,
    reasoning: portIds(start, 'stream').length > 0,
    inputs: collectInputs(start, byId, dataContracts)
  };
}
