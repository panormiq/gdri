/**
 * Contrat de champs du bloc Action, comme les champs d’une collection. Un prompt n’est qu’un champ possible.
 * Fichier : backend/core/agent-flow/zoneContracts.js
 */

const path = require('path');
const fs = require('fs');
const { catalog, normalizeType } = require('../collection-contract/collectionFields');
const { normalizeTableColumns, tableWhereFromField } = require('./tableProject');

const CONTRACTS_PATH = path.join(__dirname, 'zone-contracts.json');
const ALLOWED_TYPES = new Set(catalog().map((t) => t.id).concat(['file', 'array']));

let cached = null;
let cachedMtime = 0;

function loadZoneContracts() {
  const stat = fs.statSync(CONTRACTS_PATH);
  if (cached && stat.mtimeMs === cachedMtime) return cached;
  cached = JSON.parse(fs.readFileSync(CONTRACTS_PATH, 'utf8'));
  cachedMtime = stat.mtimeMs;
  return cached;
}

function slugKey(raw, fallback) {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return s || fallback || '';
}

function normalizeVariable(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const key = slugKey(raw.key || raw.name || raw.id, `zone_${(index || 0) + 1}`);
  if (!key) return null;
  const given = raw.type || raw.typeRef || raw.uiType || '';
  const rawType = given ? normalizeType(given) : '';
  const type = ALLOWED_TYPES.has(rawType) ? rawType : 'textarea';
  const fill = String(raw.fill || raw.choiceMode || '').trim().toLowerCase() === 'choice'
    ? 'choice'
    : 'manual';
  const choiceRaw = raw.choice && typeof raw.choice === 'object' ? raw.choice : {};
  const place = String(choiceRaw.place || 'panel').trim().toLowerCase();
  return {
    key,
    label: String(raw.label || raw.title || key),
    type,
    required: raw.required === true,
    description: String(raw.description || raw.hint || ''),
    placeholder: String(raw.placeholder || ''),
    table: raw.table === true,
    tableSource: String(raw.tableSource || raw.sourceSlug || '').trim(),
    tableColumns: normalizeTableColumns(raw.tableColumns),
    tableWhere: tableWhereFromField(raw),
    fill,
    choice: {
      sourceId: String(choiceRaw.sourceId || '').trim(),
      sourceSlug: String(choiceRaw.sourceSlug || '').trim(),
      valueKey: String(choiceRaw.valueKey || 'id').trim() || 'id',
      labelKey: String(choiceRaw.labelKey || 'label').trim() || 'label',
      place: place === 'configuration' || place === 'modal' || place === 'tab' || place === 'onglet'
        ? (place === 'onglet' ? 'tab' : place)
        : 'panel',
      tabName: String(choiceRaw.tabName || '').trim(),
      expose: choiceRaw.expose !== false
    }
  };
}

function normalizeVariables(list) {
  const seen = {};
  const out = [];
  (Array.isArray(list) ? list : []).forEach((raw, i) => {
    const v = normalizeVariable(raw, i);
    if (!v || seen[v.key]) return;
    seen[v.key] = true;
    out.push(v);
  });
  return out;
}

function listPresets() {
  const map = (loadZoneContracts().presets) || {};
  return Object.keys(map).map((id) => ({ id, ...map[id] }));
}

function getPreset(presetId) {
  const map = (loadZoneContracts().presets) || {};
  const id = String(presetId || '').trim();
  if (map[id]) return { id, ...map[id], variables: normalizeVariables(map[id].variables) };
  return null;
}

function suggestPresetId(nextNode) {
  if (!nextNode) return null;
  const brickId = String(nextNode.brickId || '');
  const provider = String((nextNode.config && nextNode.config.provider) || '').toLowerCase();
  if (brickId === 'ia') return 'ia';
  if (brickId === 'output' && provider === 'facebook') return 'output.facebook';
  if (brickId === 'output') return 'output.mail';
  return null;
}

function mergePresetVariables(existing, presetVars) {
  const current = normalizeVariables(existing);
  const seen = {};
  current.forEach((v) => { seen[v.key] = true; });
  const added = [];
  (presetVars || []).forEach((raw, i) => {
    const v = normalizeVariable(raw, i);
    if (!v || seen[v.key]) return;
    seen[v.key] = true;
    current.push(v);
    added.push(v);
  });
  return { variables: current, added };
}

function outputMapSlotColumnsFromMap(map) {
  const { slotColumnsForSource, driverSource } = require('./mailMapRows');
  return slotColumnsForSource(map, driverSource(map));
}

function foldOutputMapTables(config) {
  const maps = config && config.outputMaps;
  if (!maps || typeof maps !== 'object' || Array.isArray(maps)) return;
  if (!Array.isArray(config.variables)) config.variables = [];
  if (!config.values || typeof config.values !== 'object') config.values = {};
  const seen = {};
  config.variables.forEach((v) => {
    const k = String((v && (v.key || v.name)) || '').trim();
    if (k) seen[k] = true;
  });
  Object.keys(maps).forEach((id) => {
    const map = maps[id];
    if (!map || typeof map !== 'object') return;
    const fields = map.fields && typeof map.fields === 'object' && !Array.isArray(map.fields)
      ? map.fields
      : {};
    map.fields = fields;
    if (!map.values || typeof map.values !== 'object') map.values = {};
    const mapValues = map.values;
    if (map.table === true) {
      const { driverSource } = require('./mailMapRows');
      const tableKey = String(map.tableKey || 'to').trim() || 'to';
      const prev = fields[tableKey] && typeof fields[tableKey] === 'object' ? fields[tableKey] : {};
      const slotCols = outputMapSlotColumnsFromMap(map);
      const tableSource = String(
        map.tableSource || prev.tableSource || driverSource(map) || ''
      ).trim();
      fields[tableKey] = {
        ...prev,
        table: true,
        tableSource,
        tableColumns: tableSource
          ? (slotCols.length ? slotCols : (prev.tableColumns || map.tableColumns || []))
          : [],
        tableWhere: map.tableWhere || prev.tableWhere || { key: '', from: '', value: '' }
      };
      if (Array.isArray(map.rows) && map.rows.length && !tableSource) {
        mapValues[tableKey] = map.rows;
        config.values[tableKey] = map.rows;
      }
    }
    Object.keys(fields).forEach((key) => {
      const raw = fields[key];
      if (!raw || raw.table !== true) return;
      if (!seen[key]) {
        seen[key] = true;
        config.variables.push({ ...raw, key, table: true });
      } else {
        const existing = config.variables.find((v) => v && String(v.key || v.name || '') === key);
        if (existing) {
          existing.table = true;
          if (raw.tableSource) existing.tableSource = raw.tableSource;
          if (raw.tableColumns) existing.tableColumns = raw.tableColumns;
          if (raw.tableWhere) existing.tableWhere = raw.tableWhere;
        }
      }
      if (config.values[key] == null && mapValues[key] != null) {
        config.values[key] = mapValues[key];
      }
    });
  });
}

function migrateComposeConfig(config = {}) {
  const out = { ...(config || {}) };
  if (!out.values || typeof out.values !== 'object') out.values = {};
  foldOutputMapTables(out);
  let variables = normalizeVariables(out.variables);

  const legacyPrompt = String(out.prompt || '').trim();
  if (legacyPrompt && !String(out.values.prompt || '').trim()) {
    out.values.prompt = String(out.prompt);
  }
  if ((legacyPrompt || out.values.prompt) && !variables.some((v) => v.key === 'prompt')) {
    variables.unshift({
      key: 'prompt',
      label: 'Prompt',
      type: 'textarea',
      required: false,
      description: 'Instruction envoyée au modèle (si un bloc IA suit)',
      placeholder: ''
    });
  }

  out.variables = variables;
  return out;
}

module.exports = {
  loadZoneContracts,
  slugKey,
  normalizeVariable,
  normalizeVariables,
  listPresets,
  getPreset,
  suggestPresetId,
  mergePresetVariables,
  foldOutputMapTables,
  migrateComposeConfig
};
