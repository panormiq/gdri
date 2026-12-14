/**
 * Action : chaque champ est manuel (tapé) ou choix (source du flux, valeur
 * enregistrée comme un champ tapé). L’exécution lit la valeur déjà choisie.
 * Elle ne recharge pas la liste. Un mode unique sur tout le bloc n’est pas
 * assez général — on traite champ par champ.
 */

const PLACES = ['panel', 'configuration', 'modal', 'tab'];

function canvasNodes(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function isInsertableConfig(config) {
  return !!(config && (config.insertable || config.subFlowId || config.subTemplateId));
}

function normalizePlace(raw) {
  const place = String(raw || 'panel').trim().toLowerCase();
  if (place === 'onglet') return 'tab';
  return PLACES.indexOf(place) !== -1 ? place : 'panel';
}

function normalizeStoredChoice(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    sourceId: String(src.sourceId || '').trim(),
    sourceSlug: String(src.sourceSlug || '').trim(),
    valueKey: String(src.valueKey || 'id').trim() || 'id',
    labelKey: String(src.labelKey || 'label').trim() || 'label',
    place: normalizePlace(src.place),
    tabName: String(src.tabName || '').trim(),
    expose: src.expose !== false,
    value: src.value != null ? src.value : '',
    label: String(src.label || '').trim()
  };
}

function normalizeActionChoice(config) {
  const raw = config && config.choice && typeof config.choice === 'object' ? config.choice : {};
  const mode = String(raw.mode || (config && config.choiceMode) || 'manual').trim().toLowerCase();
  return {
    mode: mode === 'choice' ? 'choice' : 'manual',
    ...normalizeStoredChoice(raw)
  };
}

function fieldFillOf(variable) {
  if (!variable || typeof variable !== 'object') return 'manual';
  if (String(variable.fill || variable.choiceMode || '').trim().toLowerCase() === 'choice') {
    return 'choice';
  }
  return 'manual';
}

function normalizeFieldChoice(variable, values) {
  const key = String((variable && variable.key) || '').trim();
  const stored = normalizeStoredChoice(variable && variable.choice);
  const fromValues = values && key && values[key] != null ? values[key] : '';
  const value = fromValues !== '' && fromValues != null ? fromValues : stored.value;
  return {
    key,
    fieldKey: key,
    fieldLabel: String((variable && (variable.label || variable.title)) || key),
    fill: fieldFillOf(variable),
    ...stored,
    value
  };
}

function fieldChoicesFromConfig(config) {
  if (!config || typeof config !== 'object' || isInsertableConfig(config)) return [];
  const values = config.values && typeof config.values === 'object' ? config.values : {};
  const vars = Array.isArray(config.variables) ? config.variables : [];
  const fields = vars
    .map((v) => normalizeFieldChoice(v, values))
    .filter((f) => f.fill === 'choice' && f.key);
  if (fields.length) return fields;
  const block = normalizeActionChoice(config);
  if (block.mode !== 'choice') return [];
  return [{
    key: 'chosen',
    fieldKey: 'chosen',
    fieldLabel: 'Choix',
    fill: 'choice',
    ...block
  }];
}

function isChoiceAction(config) {
  return fieldChoicesFromConfig(config).length > 0;
}

function choiceValueMissing(config) {
  return fieldChoicesFromConfig(config).some((c) => {
    if (!c.sourceId && !c.sourceSlug) return true;
    return c.value === '' || c.value == null;
  });
}

function applyChoiceToResult(result, config) {
  const fields = fieldChoicesFromConfig(config);
  if (!fields.length) return result;
  const out = result && typeof result === 'object' ? { ...result } : {};
  const values = { ...(out.values && typeof out.values === 'object' ? out.values : {}) };
  const zones = { ...(out.zones && typeof out.zones === 'object' ? out.zones : {}) };
  fields.forEach((f) => {
    if (f.value !== '' && f.value != null) {
      values[f.key] = f.value;
      zones[f.key] = f.value;
    }
    if (f.label) values[`${f.key}Label`] = f.label;
  });
  out.values = values;
  if (out.zones || Object.keys(zones).length) out.zones = { ...zones, ...(out.zones || {}) };
  const first = fields[0];
  out.choice = {
    value: first.value,
    label: first.label,
    place: first.place,
    fields: fields.map((f) => ({ key: f.key, value: f.value, label: f.label, place: f.place }))
  };
  out.chosen = first.value;
  out.chosenLabel = first.label;
  return out;
}

function actionChoiceOf(node) {
  if (!node || node.brickId !== 'action') return null;
  if (isInsertableConfig(node.config)) return null;
  const fields = fieldChoicesFromConfig(node.config);
  if (!fields.length) return null;
  const first = fields[0];
  return {
    ...first,
    nodeId: String(node.id || ''),
    nodeName: String(node.name || node.slug || 'Action'),
    slug: String(node.slug || '')
  };
}

function collectActionChoices(flow, opts) {
  const onlyExposed = !!(opts && opts.exposeOnly);
  const out = [];
  canvasNodes(flow).forEach((n) => {
    if (!n || n.brickId !== 'action' || isInsertableConfig(n.config)) return;
    fieldChoicesFromConfig(n.config).forEach((c) => {
      if (onlyExposed && !c.expose) return;
      out.push({
        ...c,
        nodeId: String(n.id || ''),
        nodeName: String(n.name || n.slug || 'Action'),
        slug: String(n.slug || ''),
        fieldKey: c.key,
        fieldLabel: c.fieldLabel || c.key
      });
    });
  });
  return out;
}

function groupChoicesByPlace(choices) {
  const bag = { panel: [], configuration: [], modal: [], tab: [] };
  (choices || []).forEach((c) => {
    if (!c || !bag[c.place]) return;
    bag[c.place].push(c);
  });
  return bag;
}

function familyChoices(flow, children) {
  const own = collectActionChoices(flow).map((c) => ({ ...c, owner: 'self' }));
  const fromKids = [];
  (Array.isArray(children) ? children : []).forEach((child) => {
    collectActionChoices(child, { exposeOnly: true }).forEach((c) => {
      fromKids.push({
        ...c,
        owner: 'child',
        flowId: String((child && (child._id || child.id)) || ''),
        flowName: String((child && child.name) || '')
      });
    });
  });
  return own.concat(fromKids);
}

function applyPickedField(node, key, picked) {
  if (!node || !key || !picked || typeof picked !== 'object') return;
  if (!node.config || typeof node.config !== 'object') node.config = {};
  if (!node.config.values || typeof node.config.values !== 'object') node.config.values = {};
  if (picked.value != null) node.config.values[key] = picked.value;
  if (!Array.isArray(node.config.variables)) node.config.variables = [];
  let variable = node.config.variables.find((v) => v && v.key === key);
  if (!variable) {
    variable = { key, label: key, type: 'text', fill: 'choice' };
    node.config.variables.push(variable);
  }
  variable.fill = 'choice';
  const prev = variable.choice && typeof variable.choice === 'object' ? variable.choice : {};
  variable.choice = {
    ...prev,
    value: picked.value != null ? picked.value : prev.value,
    label: picked.label != null ? picked.label : (prev.label || '')
  };
}

function applyChildChoices(subFlow, childChoices) {
  if (!subFlow || !childChoices || typeof childChoices !== 'object') return subFlow;
  canvasNodes(subFlow).forEach((n) => {
    if (!n) return;
    const bag = childChoices[n.id] || (n.slug && childChoices[n.slug]);
    if (!bag || typeof bag !== 'object') return;
    if (bag.fields && typeof bag.fields === 'object') {
      Object.keys(bag.fields).forEach((key) => applyPickedField(n, key, bag.fields[key]));
      return;
    }
    if (!n.config || typeof n.config !== 'object') n.config = {};
    if (!n.config.choice || typeof n.config.choice !== 'object') n.config.choice = { mode: 'choice' };
    n.config.choice.mode = 'choice';
    if (bag.value != null) n.config.choice.value = bag.value;
    if (bag.label != null) n.config.choice.label = bag.label;
    const fields = fieldChoicesFromConfig(n.config).filter((f) => f.key !== 'chosen');
    if (fields.length === 1) applyPickedField(n, fields[0].key, bag);
  });
  return subFlow;
}

function choiceWarnings(flow, children) {
  return familyChoices(flow, children)
    .filter((c) => choiceValueMissing({
      variables: [{
        key: c.key,
        label: c.fieldLabel,
        fill: 'choice',
        choice: c
      }],
      values: { [c.key]: c.value }
    }))
    .map((c) => ({
      nodeId: c.nodeId,
      nodeName: c.nodeName,
      owner: c.owner || 'self',
      flowName: c.flowName || '',
      place: c.place,
      label: c.fieldLabel || c.nodeName,
      reason: !c.sourceId && !c.sourceSlug ? 'source non choisie' : 'choix non fait'
    }));
}

module.exports = {
  PLACES,
  normalizePlace,
  normalizeActionChoice,
  normalizeFieldChoice,
  fieldChoicesFromConfig,
  fieldFillOf,
  isChoiceAction,
  choiceValueMissing,
  applyChoiceToResult,
  actionChoiceOf,
  collectActionChoices,
  groupChoicesByPlace,
  familyChoices,
  choiceWarnings,
  applyChildChoices
};
