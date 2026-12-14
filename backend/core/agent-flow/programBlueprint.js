/**
 * Modèle pur d'un blueprint de programme.
 * Il valide la hiérarchie et applique uniquement des opérations atomiques
 * connues. La persistance est gérée séparément.
 */

const crypto = require('crypto');
const { OPERATION_TYPES } = require('./programScripts');

const NODE_TYPES = Object.freeze([
  'program',
  'surface',
  'module',
  'folder',
  'file',
  'function',
  'class',
  'component',
  'database',
  'external-service',
  'configuration'
]);

const LINK_TYPES = Object.freeze([
  'http',
  'event',
  'import',
  'function-call',
  'database',
  'ipc',
  'shared-type'
]);

const ALLOWED_PARENTS = Object.freeze({
  program: [],
  surface: ['program'],
  module: ['surface', 'module'],
  folder: ['surface', 'module', 'folder'],
  file: ['surface', 'module', 'folder'],
  function: ['file'],
  class: ['file'],
  component: ['file'],
  database: ['program', 'surface', 'module'],
  'external-service': ['program', 'surface', 'module'],
  configuration: ['program', 'surface', 'module', 'folder']
});

const EDITABLE_NODE_FIELDS = new Set([
  'name',
  'description',
  'responsibility',
  'technology',
  'status',
  'position',
  'metadata'
]);

function id(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function text(value, max = 500) {
  return String(value || '').trim().slice(0, max);
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function normalizeNode(value) {
  const src = plainObject(value);
  const type = NODE_TYPES.includes(src.type) ? src.type : 'module';
  return {
    id: text(src.id, 120) || id('node'),
    type,
    parentId: src.parentId == null ? null : text(src.parentId, 120),
    name: text(src.name, 160) || type,
    description: text(src.description, 1000),
    responsibility: text(src.responsibility, 1000),
    technology: text(src.technology, 160),
    status: ['proposed', 'reviewed', 'approved', 'ready-for-generation'].includes(src.status)
      ? src.status
      : 'proposed',
    position: {
      x: Number(src.position && src.position.x) || 0,
      y: Number(src.position && src.position.y) || 0
    },
    contracts: plainObject(src.contracts),
    metadata: plainObject(src.metadata)
  };
}

function normalizeLink(value) {
  const src = plainObject(value);
  return {
    id: text(src.id, 120) || id('link'),
    from: text(src.from, 120),
    to: text(src.to, 120),
    kind: LINK_TYPES.includes(src.kind) ? src.kind : 'http',
    name: text(src.name, 160),
    contract: plainObject(src.contract),
    status: ['proposed', 'reviewed', 'approved'].includes(src.status)
      ? src.status
      : 'proposed'
  };
}

function createProgramBlueprint(payload = {}) {
  const name = text(payload.name, 160) || 'Nouveau programme';
  const root = normalizeNode({
    id: payload.rootNodeId || id('program'),
    type: 'program',
    name,
    responsibility: payload.purpose || '',
    status: 'proposed'
  });
  return {
    name,
    description: text(payload.description, 1000),
    kind: 'program-blueprint',
    schemaVersion: 1,
    revision: 1,
    phase: 'product',
    status: 'draft',
    brief: plainObject(payload.brief),
    canvas: { nodes: [root], links: [] },
    decisions: [],
    generationPlan: [],
    activeScript: null
  };
}

function normalizeProgramBlueprint(value) {
  const src = plainObject(value);
  const canvas = plainObject(src.canvas);
  return {
    ...src,
    name: text(src.name, 160) || 'Nouveau programme',
    description: text(src.description, 1000),
    kind: 'program-blueprint',
    schemaVersion: 1,
    revision: Math.max(1, Number(src.revision) || 1),
    phase: text(src.phase, 80) || 'product',
    status: ['draft', 'reviewed', 'approved', 'ready-for-generation'].includes(src.status)
      ? src.status
      : 'draft',
    brief: plainObject(src.brief),
    canvas: {
      nodes: (Array.isArray(canvas.nodes) ? canvas.nodes : []).map(normalizeNode),
      links: (Array.isArray(canvas.links) ? canvas.links : []).map(normalizeLink)
    },
    decisions: Array.isArray(src.decisions) ? src.decisions.slice(0, 500) : [],
    generationPlan: Array.isArray(src.generationPlan) ? src.generationPlan.slice(0, 1000) : [],
    activeScript: src.activeScript && typeof src.activeScript === 'object'
      ? src.activeScript
      : null
  };
}

function validateProgramBlueprint(value) {
  const blueprint = normalizeProgramBlueprint(value);
  const errors = [];
  const nodes = blueprint.canvas.nodes;
  const byId = new Map();

  nodes.forEach((node) => {
    if (byId.has(node.id)) errors.push(`Nœud dupliqué: ${node.id}`);
    byId.set(node.id, node);
  });

  const roots = nodes.filter((node) => node.type === 'program' && !node.parentId);
  if (roots.length !== 1) errors.push('Le blueprint doit contenir exactement un nœud program racine');

  nodes.forEach((node) => {
    if (!NODE_TYPES.includes(node.type)) errors.push(`Type de nœud invalide: ${node.type}`);
    if (node.type === 'program' && node.parentId) errors.push('Un nœud program ne peut pas avoir de parent');
    if (node.type !== 'program') {
      const parent = byId.get(node.parentId);
      if (!parent) {
        errors.push(`Parent introuvable pour ${node.id}`);
      } else if (!ALLOWED_PARENTS[node.type].includes(parent.type)) {
        errors.push(`${node.type} ne peut pas être enfant de ${parent.type}`);
      }
    }

    const visited = new Set([node.id]);
    let parentId = node.parentId;
    while (parentId) {
      if (visited.has(parentId)) {
        errors.push(`Cycle de parenté détecté pour ${node.id}`);
        break;
      }
      visited.add(parentId);
      const parent = byId.get(parentId);
      parentId = parent ? parent.parentId : null;
    }
  });

  const linkIds = new Set();
  blueprint.canvas.links.forEach((link) => {
    if (linkIds.has(link.id)) errors.push(`Liaison dupliquée: ${link.id}`);
    linkIds.add(link.id);
    if (!LINK_TYPES.includes(link.kind)) errors.push(`Type de liaison invalide: ${link.kind}`);
    if (!byId.has(link.from)) errors.push(`Source de liaison introuvable: ${link.from}`);
    if (!byId.has(link.to)) errors.push(`Cible de liaison introuvable: ${link.to}`);
    if (link.from && link.from === link.to) errors.push(`Auto-liaison interdite: ${link.id}`);
  });

  return { valid: errors.length === 0, errors, blueprint };
}

function requireNode(blueprint, nodeId) {
  const node = blueprint.canvas.nodes.find((item) => item.id === String(nodeId || ''));
  if (!node) throw new Error(`Nœud introuvable: ${nodeId}`);
  return node;
}

function addNode(blueprint, rawNode, forcedParentId) {
  const node = normalizeNode({
    ...plainObject(rawNode),
    parentId: forcedParentId !== undefined ? forcedParentId : rawNode && rawNode.parentId
  });
  if (blueprint.canvas.nodes.some((item) => item.id === node.id)) {
    throw new Error(`Nœud déjà présent: ${node.id}`);
  }
  blueprint.canvas.nodes.push(node);
  return node;
}

function deleteNodeTree(blueprint, nodeId) {
  const remove = new Set([String(nodeId || '')]);
  let changed = true;
  while (changed) {
    changed = false;
    blueprint.canvas.nodes.forEach((node) => {
      if (node.parentId && remove.has(node.parentId) && !remove.has(node.id)) {
        remove.add(node.id);
        changed = true;
      }
    });
  }
  if (blueprint.canvas.nodes.some((node) => remove.has(node.id) && node.type === 'program')) {
    throw new Error('Le nœud program racine ne peut pas être supprimé');
  }
  blueprint.canvas.nodes = blueprint.canvas.nodes.filter((node) => !remove.has(node.id));
  blueprint.canvas.links = blueprint.canvas.links.filter(
    (link) => !remove.has(link.from) && !remove.has(link.to)
  );
}

function applyOne(blueprint, operation) {
  const op = plainObject(operation);
  if (!OPERATION_TYPES.includes(op.operation)) {
    throw new Error(`Opération interdite: ${op.operation || '(vide)'}`);
  }
  if (op.operation === 'createNode') return addNode(blueprint, op.node || op);
  if (op.operation === 'createChildren') {
    requireNode(blueprint, op.parentId);
    return (Array.isArray(op.nodes) ? op.nodes : []).map(
      (node) => addNode(blueprint, node, op.parentId)
    );
  }
  if (op.operation === 'updateNode') {
    const node = requireNode(blueprint, op.nodeId);
    const changes = plainObject(op.changes);
    Object.keys(changes).forEach((key) => {
      if (EDITABLE_NODE_FIELDS.has(key)) node[key] = normalizeNode({ ...node, [key]: changes[key] })[key];
    });
    if (node.type === 'program') blueprint.name = node.name;
    return node;
  }
  if (op.operation === 'deleteNode') return deleteNodeTree(blueprint, op.nodeId);
  if (op.operation === 'moveNode') {
    const node = requireNode(blueprint, op.nodeId);
    node.parentId = op.parentId == null ? null : text(op.parentId, 120);
    if (op.position) node.position = normalizeNode({ ...node, position: op.position }).position;
    return node;
  }
  if (op.operation === 'connectNodes') {
    requireNode(blueprint, op.link && op.link.from);
    requireNode(blueprint, op.link && op.link.to);
    const link = normalizeLink(op.link);
    blueprint.canvas.links.push(link);
    return link;
  }
  if (op.operation === 'setTechnology') {
    const node = requireNode(blueprint, op.nodeId);
    node.technology = text(op.technology, 160);
    return node;
  }
  if (op.operation === 'setContract') {
    if (op.linkId) {
      const link = blueprint.canvas.links.find((item) => item.id === op.linkId);
      if (!link) throw new Error(`Liaison introuvable: ${op.linkId}`);
      link.contract = plainObject(op.contract);
      return link;
    }
    const node = requireNode(blueprint, op.nodeId);
    node.contracts = plainObject(op.contract);
    return node;
  }
  if (op.operation === 'recordDecision') {
    const decision = {
      id: text(op.id, 120) || id('decision'),
      subject: text(op.subject, 160),
      value: op.value,
      reason: text(op.reason, 1000),
      createdAt: new Date().toISOString()
    };
    blueprint.decisions.push(decision);
    return decision;
  }
  if (op.operation === 'proposeFileTree') {
    requireNode(blueprint, op.parentId);
    return (Array.isArray(op.nodes) ? op.nodes : []).map(
      (node) => addNode(blueprint, node, op.parentId)
    );
  }
  if (op.operation === 'prepareGenerationPrompt') {
    const item = {
      id: text(op.id, 120) || id('generation'),
      nodeId: text(op.nodeId, 120),
      prompt: text(op.prompt, 10000),
      status: 'proposed'
    };
    if (item.nodeId) requireNode(blueprint, item.nodeId);
    blueprint.generationPlan.push(item);
    return item;
  }
  throw new Error(`Opération non implémentée: ${op.operation}`);
}

function applyProgramOperations(value, operations) {
  const before = normalizeProgramBlueprint(value);
  const blueprint = normalizeProgramBlueprint(JSON.parse(JSON.stringify(before)));
  const results = (Array.isArray(operations) ? operations : []).map(
    (operation) => applyOne(blueprint, operation)
  );
  const validation = validateProgramBlueprint(blueprint);
  if (!validation.valid) throw new Error(validation.errors.join('; '));
  validation.blueprint.revision = before.revision + 1;
  return { blueprint: validation.blueprint, results };
}

module.exports = {
  NODE_TYPES,
  LINK_TYPES,
  ALLOWED_PARENTS,
  createProgramBlueprint,
  normalizeProgramBlueprint,
  validateProgramBlueprint,
  applyProgramOperations
};
