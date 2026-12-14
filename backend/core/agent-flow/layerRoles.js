/**
 * Application des couches agent (quoi / comment / où).
 * La loi de chaque famille est le roleContract dans bricks/<id>/flow-node.json.
 * Ici : Action = quoi, Validation = comment/quand, Visualisation = où.
 * Pas de 2e graphe de configuration.
 */

const { incomingNodes, ancestorNodeIds, allOutgoingIds } = require('./flowGraph');

const ROLE = {
  action: 'quoi',
  validation: 'comment',
  visualization: 'ou'
};

const CONFIG_SURFACES = new Set(['configuration', 'config']);

const PUBLISH_SURFACES = [
  { surface: 'palette', label: 'Palette du parent', description: 'Bouton (nom + image) dans la palette du flux parent.' },
  { surface: 'panel', label: 'Panneau droit du parent', description: 'Accroche dans le panneau de config du bloc parent.' },
  { surface: 'config', label: 'Onglet Configuration du parent', description: 'Accroche dans l’onglet Configuration du parent.' },
  { surface: 'tab', label: 'Onglet éditeur du parent', description: 'Accroche dans un onglet de l’éditeur parent.' },
  { surface: 'modal', label: 'Modal du parent', description: 'Accroche dans une fenêtre du parent.' },
  { surface: 'menu', label: 'Barre de menu du parent', description: 'Accroche dans la barre d’actions du parent.' }
];

const FIELD_TYPES = ['text', 'textarea', 'number', 'boolean', 'enum', 'checkbox', 'date', 'datetime', 'url', 'image', 'file', 'color', 'array'];
const COMMIT_WHEN = ['change', 'finish'];

function canvasNodes(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function isConfigSurface(surface) {
  return CONFIG_SURFACES.has(String(surface || '').trim().toLowerCase());
}

function normalizeFieldType(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (t === 'list' || t === 'select') return 'enum';
  if (t === 'checks' || t === 'checkboxes') return 'checkbox';
  if (t === 'bool') return 'boolean';
  if (FIELD_TYPES.indexOf(t) !== -1) return t;
  return 'text';
}

function normalizeCommitWhen(raw) {
  const t = String(raw || '').trim().toLowerCase();
  return t === 'finish' ? 'finish' : 'change';
}

function vizSurfaceOf(node) {
  if (!node || !node.config) return '';
  return String(node.config.executionSurface || node.config.surface || '').trim();
}

function isVisualization(node) {
  return !!(node && node.brickId === 'visualization');
}

function isAction(node) {
  return !!(node && node.brickId === 'action');
}

function isValidation(node) {
  return !!(node && (node.brickId === 'validation' || node.brickId === 'human-doc-review'));
}

function hasSubAgent(node) {
  const cfg = (node && node.config) || {};
  return !!(String(cfg.subFlowId || '').trim() || String(cfg.subTemplateId || '').trim());
}

function hasValidationHow(config) {
  if (!config || typeof config !== 'object') return false;
  return !!(String(config.fieldType || '').trim() || String(config.commitWhen || '').trim());
}

function configVizNodes(flow) {
  return canvasNodes(flow).filter((n) => isVisualization(n) && isConfigSurface(vizSurfaceOf(n)));
}

function upstreamOf(flow, nodeId) {
  const nodes = canvasNodes(flow);
  const ids = ancestorNodeIds(nodeId, nodes);
  const byId = {};
  nodes.forEach((n) => {
    if (n && n.id) byId[n.id] = n;
  });
  return ids.map((id) => byId[id]).filter(Boolean);
}

function actionFieldsOf(node) {
  if (!isAction(node) || hasSubAgent(node)) return [];
  const cfg = node.config || {};
  const values = cfg.values && typeof cfg.values === 'object' ? cfg.values : {};
  const vars = Array.isArray(cfg.variables) ? cfg.variables : [];
  return vars.filter((v) => v && v.key).map((v) => ({
    key: String(v.key),
    label: String(v.label || v.title || v.key),
    type: normalizeFieldType(v.type),
    required: !!v.required,
    description: String(v.description || ''),
    value: values[v.key] != null ? values[v.key] : (v.default != null ? v.default : ''),
    sourceSlug: String(node.slug || node.id || ''),
    sourceId: String(node.id || ''),
    sourceName: String(node.name || 'Action'),
    role: ROLE.action
  }));
}

function validationHowOf(node) {
  const cfg = (node && node.config) || {};
  return {
    fieldType: normalizeFieldType(cfg.fieldType || cfg.vizWidget || 'text'),
    commitWhen: normalizeCommitWhen(cfg.commitWhen),
    sourceId: String((node && node.id) || ''),
    sourceName: String((node && node.name) || 'Validation'),
    role: ROLE.validation
  };
}

function outgoingOf(flow, node) {
  if (!node) return [];
  const byId = {};
  canvasNodes(flow).forEach((n) => {
    if (n && n.id) byId[n.id] = n;
  });
  return allOutgoingIds(node).map((id) => byId[id]).filter(Boolean);
}

function collectActionFields(flow, vizNode) {
  if (!vizNode) return [];
  const seen = {};
  const out = [];
  function addFrom(n) {
    actionFieldsOf(n).forEach((f) => {
      if (!f.key || seen[f.key]) return;
      seen[f.key] = true;
      out.push(f);
    });
  }
  upstreamOf(flow, vizNode.id).forEach(addFrom);
  outgoingOf(flow, vizNode).forEach(addFrom);
  return out;
}

function collectValidationHow(flow, vizNode) {
  if (!vizNode) return { fieldType: 'text', commitWhen: 'change', role: ROLE.validation };
  const found = upstreamOf(flow, vizNode.id).find((n) => isValidation(n) && hasValidationHow(n.config));
  if (found) return validationHowOf(found);
  return { fieldType: 'text', commitWhen: 'change', role: ROLE.validation };
}

function applyHowToFields(fields, how) {
  const type = how && how.fieldType ? normalizeFieldType(how.fieldType) : '';
  const when = how && how.commitWhen ? normalizeCommitWhen(how.commitWhen) : 'change';
  return (fields || []).map((f) => ({
    ...f,
    type: type && type !== 'text' ? type : f.type,
    commitWhen: when,
    how: how || null
  }));
}

function configTabFromFlow(flow) {
  const vizList = configVizNodes(flow);
  const fields = [];
  const seen = {};
  vizList.forEach((viz) => {
    const how = collectValidationHow(flow, viz);
    applyHowToFields(collectActionFields(flow, viz), how).forEach((f) => {
      if (!f.key || seen[f.key]) return;
      seen[f.key] = true;
      fields.push({
        ...f,
        vizSlug: String((viz.slug || viz.id) || ''),
        vizName: String(viz.name || 'Visualisation')
      });
    });
  });
  return {
    active: vizList.length > 0,
    surfaces: vizList.map((v) => ({
      id: v.id,
      slug: v.slug || '',
      name: v.name || 'Visualisation',
      surface: vizSurfaceOf(v)
    })),
    fields,
    publishSurface: publicationOu(flow)
  };
}

function publicationOu(flow) {
  const pal = (flow && flow.palette) || {};
  const cfg = (flow && flow.configuration) || {};
  const raw = String(cfg.publishSurface || pal.hookSurface || 'palette').trim() || 'palette';
  const known = PUBLISH_SURFACES.find((s) => s.surface === raw);
  return {
    surface: raw,
    label: known ? known.label : raw,
    options: PUBLISH_SURFACES.slice()
  };
}

function readSelectedValues(flow) {
  const tab = configTabFromFlow(flow);
  const values = {};
  tab.fields.forEach((f) => {
    values[f.key] = f.value;
  });
  return values;
}

function incomingActions(flow, nodeId) {
  return incomingNodes(canvasNodes(flow), nodeId).filter(isAction);
}

module.exports = {
  ROLE,
  CONFIG_SURFACES,
  PUBLISH_SURFACES,
  FIELD_TYPES,
  COMMIT_WHEN,
  isConfigSurface,
  normalizeFieldType,
  normalizeCommitWhen,
  vizSurfaceOf,
  isVisualization,
  isAction,
  isValidation,
  hasSubAgent,
  hasValidationHow,
  configVizNodes,
  configTabFromFlow,
  collectActionFields,
  collectValidationHow,
  applyHowToFields,
  publicationOu,
  readSelectedValues,
  incomingActions,
  canvasNodes
};
