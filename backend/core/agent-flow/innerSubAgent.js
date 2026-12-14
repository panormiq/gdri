/**
 * Sous-agent local : même pavé Action insertable, graphe interne (innerOf)
 * sur le canvas parent. Pas de 5e famille.
 */

const {
  allOutgoingIds,
  incomingNodes,
  nodeMightStillRun,
  nodeNextIds,
  nodeNextFalseIds,
  nodeNextPortMap,
  syncNextAliases
} = require('./flowGraph');

function isInnerNode(node) {
  return !!(node && String(node.innerOf || '').trim());
}

function isTriggerNode(node) {
  if (!node) return false;
  const id = String(node.brickId || '');
  if (id === 'manual-trigger' || id === 'cron-trigger') return true;
  return node.kind === 'trigger' || id === 'trigger';
}

function isInsertableNode(node) {
  if (!node || node.brickId !== 'action') return false;
  const cfg = node.config || {};
  return !!(cfg.insertable || cfg.subFlowId || cfg.subTemplateId);
}

function innerKindOf(node) {
  return String((node && node.config && node.config.innerKind) || '').trim().toLowerCase();
}

function isTriggerKindInsertable(node) {
  return isInsertableNode(node) && innerKindOf(node) === 'trigger';
}

function isLocalInsertable(node) {
  if (!isInsertableNode(node)) return false;
  const cfg = node.config || {};
  return !String(cfg.subFlowId || '').trim() && !String(cfg.subTemplateId || '').trim();
}

function innerNodesOf(nodes, insertableId) {
  const want = String(insertableId || '').trim();
  if (!want) return [];
  return (nodes || []).filter((n) => n && String(n.innerOf || '') === want);
}

function rewriteOutgoing(node, mapId) {
  if (!node) return node;
  function mapList(list) {
    const out = [];
    const seen = {};
    (list || []).forEach((id) => {
      const next = mapId(id);
      const s = next == null ? '' : String(next).trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      out.push(s);
    });
    return out;
  }
  node.nextIds = mapList(nodeNextIds(node));
  node.nextFalseIds = mapList(nodeNextFalseIds(node));
  const ports = nodeNextPortMap(node);
  const nextMap = {};
  Object.keys(ports).forEach((port) => {
    const mapped = mapList(ports[port]);
    if (mapped.length) nextMap[port] = mapped;
  });
  node.nextPortIds = nextMap;
  return syncNextAliases(node);
}

function incomingFromSet(nodes, targetId, idSet) {
  const want = String(targetId || '');
  return (nodes || []).some((n) => {
    if (!n || !idSet[String(n.id)]) return false;
    return allOutgoingIds(n).some((id) => String(id) === want);
  });
}

function innerExitIds(nodes, insertableId) {
  const inner = innerNodesOf(nodes, insertableId);
  const innerIds = {};
  inner.forEach((n) => {
    if (n && n.id) innerIds[String(n.id)] = true;
  });
  innerIds[String(insertableId || '')] = true;
  const exits = [];
  inner.forEach((n) => {
    allOutgoingIds(n).forEach((id) => {
      const s = String(id || '').trim();
      if (!s || innerIds[s]) return;
      if (exits.indexOf(s) === -1) exits.push(s);
    });
  });
  return exits;
}

function outerIncomingToEnvelope(nodes, insertableId) {
  const want = String(insertableId || '').trim();
  const innerIds = {};
  innerNodesOf(nodes, want).forEach((n) => {
    if (n && n.id) innerIds[String(n.id)] = true;
  });
  return (nodes || []).filter((n) => {
    if (!n || String(n.id) === want || innerIds[String(n.id)] || isInnerNode(n)) return false;
    return allOutgoingIds(n).some((id) => innerIds[String(id)] || String(id) === want);
  });
}

function envelopeParentsReady(nodeId, nodes, pendingIds, completed, byId) {
  const node = byId && byId[nodeId];
  let parents = incomingNodes(nodes, nodeId);
  if (isInsertableNode(node)) {
    outerIncomingToEnvelope(nodes, nodeId).forEach((p) => {
      if (p && !parents.some((x) => x && String(x.id) === String(p.id))) parents = parents.concat([p]);
    });
  }
  parents = parents.filter((p) => p && !isInnerNode(p));
  for (let i = 0; i < parents.length; i += 1) {
    const pid = parents[i] && parents[i].id;
    if (!pid) continue;
    if (completed && Object.prototype.hasOwnProperty.call(completed, pid)) continue;
    if (nodeMightStillRun(pid, pendingIds, completed, byId)) return false;
  }
  return true;
}

function continueInnerChain(node, byId, completed) {
  if (!isInnerNode(node)) return false;
  const envId = String(node.innerOf || '').trim();
  if (!envId) return false;
  return Object.keys(completed || {}).some((id) => {
    const n = byId && byId[id];
    return n && String(n.innerOf || '') === envId;
  });
}

function innerEntryNodeIds(innerNodes) {
  const idSet = {};
  (innerNodes || []).forEach((n) => {
    if (n && n.id) idSet[String(n.id)] = true;
  });
  const triggers = (innerNodes || []).filter(isTriggerNode);
  if (triggers.length) return triggers.map((n) => String(n.id));
  return (innerNodes || [])
    .filter((n) => n && n.id && !incomingFromSet(innerNodes, n.id, idSet))
    .map((n) => String(n.id));
}

function collectChainIds(nodes, startId) {
  const byId = {};
  (nodes || []).forEach((n) => {
    if (n && n.id) byId[String(n.id)] = n;
  });
  const out = [];
  const seen = {};
  const q = [String(startId || '')];
  while (q.length) {
    const id = String(q.shift() || '').trim();
    if (!id || seen[id]) continue;
    const n = byId[id];
    if (!n || isInnerNode(n)) continue;
    seen[id] = true;
    out.push(id);
    allOutgoingIds(n).forEach((next) => q.push(String(next)));
  }
  return out;
}

function wrapSelection(nodes, selectedIds, createId, opts = {}) {
  const selected = {};
  (selectedIds || []).forEach((id) => {
    const s = String(id || '').trim();
    if (s) selected[s] = true;
  });
  const inner = (nodes || []).filter((n) => n && selected[String(n.id)]);
  if (inner.length < 1) {
    return { ok: false, message: 'Sélection vide.' };
  }
  if (inner.some((n) => isInnerNode(n))) {
    return { ok: false, message: 'Impossible d’encapsuler des blocs déjà dans un sous-agent.' };
  }
  if (inner.some((n) => isInsertableNode(n))) {
    return { ok: false, message: 'Retirez le pavé sous-agent de la sélection.' };
  }

  const hasTrigger = inner.some(isTriggerNode);
  const kind = hasTrigger ? 'trigger' : 'through';
  let x = 0;
  let y = 0;
  inner.forEach((n) => {
    x += Number(n.x) || 0;
    y += Number(n.y) || 0;
  });
  x = Math.round(x / inner.length);
  y = Math.round(y / inner.length) - 70;

  const makeId = typeof createId === 'function' ? createId : () => `node-${Math.random().toString(36).slice(2, 9)}`;
  const insertable = {
    id: makeId(),
    brickId: 'action',
    kind: 'action',
    operation: 'action.run',
    name: String(opts.name || 'Sous-agent').trim() || 'Sous-agent',
    slug: '',
    config: {
      insertable: true,
      innerKind: kind,
      innerComment: String(opts.comment || '').trim(),
      innerExpanded: false,
      actionId: 'ia.compose',
      operation: 'ia.compose'
    },
    x,
    y,
    nextIds: [],
    nextFalseIds: [],
    nextPortIds: {},
    nextId: null,
    nextFalseId: null
  };

  const innerIds = {};
  inner.forEach((n) => { innerIds[String(n.id)] = true; });

  const exits = [];
  (nodes || []).forEach((n) => {
    if (!n) return;
    if (innerIds[String(n.id)]) {
      rewriteOutgoing(n, (tid) => {
        if (innerIds[String(tid)]) return tid;
        const s = String(tid || '').trim();
        if (s && exits.indexOf(s) === -1) exits.push(s);
        return insertable.id;
      });
      n.innerOf = insertable.id;
      return;
    }
    rewriteOutgoing(n, (tid) => (innerIds[String(tid)] ? insertable.id : tid));
  });
  if (kind === 'trigger') {
    (nodes || []).forEach((n) => {
      if (!n || innerIds[String(n.id)] || String(n.id) === String(insertable.id)) return;
      rewriteOutgoing(n, (tid) => (String(tid) === String(insertable.id) ? null : tid));
    });
  }
  insertable.nextIds = exits.slice();
  syncNextAliases(insertable);

  return {
    ok: true,
    nodes: (nodes || []).concat([insertable]),
    insertable,
    kind
  };
}

function stripInnerMeta(node) {
  if (!node || typeof node !== 'object') return node;
  const copy = JSON.parse(JSON.stringify(node));
  delete copy.innerOf;
  delete copy.innerBorrowed;
  delete copy.innerSourceId;
  delete copy.innerBorrowOx;
  delete copy.innerBorrowOy;
  return copy;
}

function buildSyntheticSubFlow(parent, envelope, innerNodes) {
  const nodes = (innerNodes || []).map(stripInnerMeta);
  const envId = envelope && envelope.id;
  if (envId) {
    nodes.forEach((n) => rewriteOutgoing(n, (tid) => (String(tid) === String(envId) ? null : tid)));
  }
  const entries = innerEntryNodeIds(innerNodes);
  const ordered = [];
  const seen = {};
  entries.forEach((id) => {
    const n = nodes.find((x) => String(x.id) === String(id));
    if (n && !seen[n.id]) {
      seen[n.id] = true;
      ordered.push(n);
    }
  });
  nodes.forEach((n) => {
    if (n && !seen[n.id]) {
      seen[n.id] = true;
      ordered.push(n);
    }
  });
  return {
    _id: parent && parent._id,
    entrepriseId: parent && parent.entrepriseId,
    name: (envelope && envelope.name) || (parent && parent.name) || 'Sous-agent',
    enabled: true,
    hooks: (parent && parent.hooks) || [],
    exports: {},
    canvas: { nodes: ordered }
  };
}

function extractPublishedCanvas(nodes, insertableId) {
  const inner = innerNodesOf(nodes, insertableId).filter((n) => !n.innerBorrowed);
  const canvasNodes = inner.map(stripInnerMeta);
  canvasNodes.forEach((n) => rewriteOutgoing(n, (tid) => (String(tid) === String(insertableId) ? null : tid)));
  return {
    innerIds: inner.map((n) => String(n.id)),
    canvas: {
      nodes: canvasNodes
    }
  };
}

function proxyTriggerNodes(nodes) {
  const list = nodes || [];
  const out = [];
  list.forEach((env) => {
    if (!isTriggerKindInsertable(env) || isInnerNode(env)) return;
    const innerTriggers = innerNodesOf(list, env.id).filter(isTriggerNode);
    if (innerTriggers.length) {
      innerTriggers.forEach((t) => {
        out.push({
          id: env.id,
          brickId: t.brickId || 'trigger',
          kind: 'trigger',
          config: t.config || {},
          name: env.name,
          _insertableId: env.id
        });
      });
      return;
    }
    if (String((env.config || {}).subFlowId || '').trim()) {
      out.push({
        id: env.id,
        brickId: 'trigger',
        kind: 'trigger',
        config: { mode: 'button' },
        name: env.name,
        _insertableId: env.id
      });
    }
  });
  return out;
}

module.exports = {
  isInnerNode,
  isTriggerNode,
  isInsertableNode,
  isTriggerKindInsertable,
  isLocalInsertable,
  innerKindOf,
  innerNodesOf,
  rewriteOutgoing,
  innerEntryNodeIds,
  innerExitIds,
  outerIncomingToEnvelope,
  envelopeParentsReady,
  continueInnerChain,
  collectChainIds,
  wrapSelection,
  stripInnerMeta,
  buildSyntheticSubFlow,
  extractPublishedCanvas,
  proxyTriggerNodes
};
