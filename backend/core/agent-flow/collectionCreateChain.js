/**
 * Chaînes collection : créer (insert) et modifier (update).
 * Action = une ligne par champ ; Sortie = mapping champ pour champ.
 */

function collectionFieldsOf(node) {
  const raw = node && node.config && Array.isArray(node.config.modelFields)
    ? node.config.modelFields
    : [];
  return raw.filter((f) => f && f.key).map((f) => {
    const display = String(
      f.display || (f.options && f.options.display && f.options.display.widget) || ''
    ).trim();
    const row = {
      key: String(f.key).trim(),
      label: String(f.label || f.key).trim() || String(f.key),
      type: String(f.type || 'text').trim() || 'text',
      required: !!f.required
    };
    if (display) row.display = display;
    return row;
  }).filter((f) => f.key);
}

function isFieldSchemaSource(node) {
  if (!node || !node.config) return false;
  const slug = String(node.slug || '').trim();
  return !!(node.config.schemaSlug || slug === 'collection_design');
}

function itemRowKeysNotInFields(node) {
  const fieldKeys = {};
  collectionFieldsOf(node).forEach((f) => { fieldKeys[f.key] = true; });
  const rows = Array.isArray(node && node.config && node.config.modelRows)
    ? node.config.modelRows
    : [];
  const keys = [];
  const seen = {};
  rows.forEach((r) => {
    const k = String((r && (r.name || r.key)) || '').trim();
    if (!k || fieldKeys[k] || seen[k]) return;
    seen[k] = true;
    keys.push(k);
  });
  return keys;
}

function dropItemRowsUsedAsFields(variables, values, rowKeys) {
  const drop = {};
  (Array.isArray(rowKeys) ? rowKeys : []).forEach((k) => {
    const key = String(k || '').trim();
    if (key) drop[key] = true;
  });
  const nextVars = (Array.isArray(variables) ? variables : []).filter((v) => v && v.key && !drop[v.key]);
  const nextValues = {};
  if (values && typeof values === 'object' && !Array.isArray(values)) {
    Object.keys(values).forEach((k) => {
      if (!drop[k]) nextValues[k] = values[k];
    });
  }
  return { variables: nextVars, values: nextValues };
}

function proposeWriteActionConfig(fields, collectionSlug, opts) {
  const extra = opts && typeof opts === 'object' ? opts : {};
  const list = (Array.isArray(fields) ? fields : []).slice();
  if (extra.withId && !list.some((f) => f.key === 'id')) {
    list.unshift({ key: 'id', label: 'Id', type: 'text', required: false });
  }
  const values = {};
  list.forEach((f) => {
    values[f.key] = '{{' + f.key + '}}';
  });
  return {
    actionId: 'ia.compose',
    operation: 'ia.compose',
    writeMode: 'merge',
    fieldsFrom: String(collectionSlug || '').trim(),
    variables: list.map((f) => ({
      key: f.key,
      label: f.label,
      type: f.type,
      required: !!f.required
    })),
    values
  };
}

function proposeCreateActionConfig(fields, collectionSlug) {
  return proposeWriteActionConfig(fields, collectionSlug, {});
}

function proposeUpdateActionConfig(fields, collectionSlug) {
  return proposeWriteActionConfig(fields, collectionSlug, { withId: true });
}

function proposeCreateOutputMapping(fields, actionSlug) {
  const mapping = {};
  const slug = String(actionSlug || '').trim();
  (Array.isArray(fields) ? fields : []).forEach((f) => {
    if (!f || !f.key) return;
    mapping[f.key] = slug ? (slug + '.' + f.key) : f.key;
  });
  return mapping;
}

function proposeWriteOutputConfig(fields, actionSlug, collectionNode, writeMode) {
  const mode = String(writeMode || 'insert').trim() || 'insert';
  const cfg = (collectionNode && collectionNode.config) || {};
  const mapping = proposeCreateOutputMapping(fields, actionSlug);
  const out = {
    provider: 'collection',
    connectorId: 'collection',
    writeMode: mode,
    collectionId: String(cfg.collectionId || '').trim(),
    collectionNamespace: String(cfg.collectionNamespace || '').trim(),
    modelName: String(cfg.modelName || '').trim(),
    modelFields: collectionFieldsOf({ config: { modelFields: fields } }),
    mapping
  };
  if (mode === 'update' || mode === 'upsert') {
    const slug = String(actionSlug || '').trim();
    out.matchField = 'id';
    mapping.matchValue = slug ? (slug + '.id') : 'id';
  }
  return out;
}

function proposeCreateOutputConfig(fields, actionSlug, collectionNode) {
  return proposeWriteOutputConfig(fields, actionSlug, collectionNode, 'insert');
}

function proposeUpdateOutputConfig(fields, actionSlug, collectionNode) {
  return proposeWriteOutputConfig(fields, actionSlug, collectionNode, 'update');
}

function proposeDeleteActionConfig(collectionSlug) {
  return proposeWriteActionConfig(
    [{ key: 'id', label: 'Id', type: 'text', required: true }],
    collectionSlug,
    { withId: true }
  );
}

function proposeDeleteOutputConfig(actionSlug, collectionNode) {
  const cfg = (collectionNode && collectionNode.config) || {};
  const slug = String(actionSlug || '').trim();
  return {
    provider: 'collection',
    connectorId: 'collection',
    writeMode: 'delete',
    collectionId: String(cfg.collectionId || '').trim(),
    collectionNamespace: String(cfg.collectionNamespace || '').trim(),
    modelName: String(cfg.modelName || '').trim(),
    matchField: 'id',
    mapping: {
      matchValue: slug ? (slug + '.id') : 'id'
    }
  };
}

module.exports = {
  collectionFieldsOf,
  isFieldSchemaSource,
  itemRowKeysNotInFields,
  dropItemRowsUsedAsFields,
  proposeWriteActionConfig,
  proposeCreateActionConfig,
  proposeUpdateActionConfig,
  proposeCreateOutputMapping,
  proposeWriteOutputConfig,
  proposeCreateOutputConfig,
  proposeUpdateOutputConfig,
  proposeDeleteActionConfig,
  proposeDeleteOutputConfig
};
