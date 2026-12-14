/**
 * Mapping visualisation → champs interpolés de l’action.
 * Les trous (titre, logo, collection) sont sur le bloc Visualisation ;
 * l’action les prépare dans le flux, comme un onglet Sortie.
 */

function canvasNodesOf(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function vizNodesForAction(flow, config, extras) {
  const ids = Array.isArray(config && config.mappedVizIds) ? config.mappedVizIds.slice() : [];
  const extra = extras && Array.isArray(extras.nextNodes) ? extras.nextNodes : [];
  extra.forEach((n) => {
    if (n && n.brickId === 'visualization' && n.id && ids.indexOf(n.id) < 0) ids.push(n.id);
  });
  const byId = {};
  canvasNodesOf(flow).concat(extra).forEach((n) => {
    if (n && n.id) byId[n.id] = n;
  });
  const out = [];
  const seen = {};
  ids.forEach((id) => {
    const n = byId[id];
    if (!n || n.brickId !== 'visualization' || seen[n.id]) return;
    seen[n.id] = true;
    out.push(n);
  });
  return out;
}

function composeValueFromMap(raw, literal) {
  const src = String(raw || '').trim();
  if (src && src !== '__literal__') {
    if (src.indexOf('{{') >= 0) return src;
    if (/\s/.test(src)) return src;
    return '{{' + src + '}}';
  }
  return String(literal || '').trim();
}

function foldVizMapsIntoCompose(config, vizNodes) {
  const cfg = { ...(config || {}) };
  cfg.variables = Array.isArray(cfg.variables) ? cfg.variables.slice() : [];
  cfg.values = { ...(cfg.values && typeof cfg.values === 'object' ? cfg.values : {}) };
  const have = {};
  cfg.variables.forEach((v) => {
    const k = String((v && v.key) || '').trim();
    if (k) have[k] = true;
  });
  function addSlot(key, from, literal) {
    const k = String(key || '').trim();
    if (!k || have[k]) return;
    const value = composeValueFromMap(from, literal);
    if (!value) return;
    have[k] = true;
    cfg.variables.push({ key: k, label: k, type: 'text' });
    if (cfg.values[k] == null || String(cfg.values[k]).trim() === '') cfg.values[k] = value;
  }
  (Array.isArray(vizNodes) ? vizNodes : []).forEach((viz) => {
    const vc = (viz && viz.config) || {};
    const map = vc.map && typeof vc.map === 'object' && !Array.isArray(vc.map) ? vc.map : {};
    addSlot('title', map.title || vc.labelField, vc.label);
    addSlot('logo', map.logo || vc.logoField, '');
    addSlot('collection', map.collection || vc.collectionSourceSlug, '');
    addSlot('value', map.value || vc.valueField, '');
    Object.keys(map).forEach((k) => {
      if (k === 'title' || k === 'logo' || k === 'collection' || k === 'value') return;
      addSlot(k, map[k], '');
    });
  });
  return cfg;
}

module.exports = {
  vizNodesForAction,
  foldVizMapsIntoCompose,
  composeValueFromMap
};
