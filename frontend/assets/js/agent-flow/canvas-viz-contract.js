/**
 * RÔLE : vue de l’app (comment) puis contrat de données (quoi) pour projet et CRUD.
 * EXPOSE : window.AgentFlowVizContract
 * NE PAS : dessiner le canvas, appeler l’API.
 */
(function (global) {
  var ENVELOPE = {
    item: 1,
    items: 1,
    itemsCount: 1,
    itemIndex: 1,
    itemNumber: 1
  };

  function appView(config) {
    var cfg = config || {};
    if (String(cfg.visualizationId || cfg.productionTemplateId || '').trim()) return '';
    if (String(cfg.vizMode || '').trim() === 'agent') return '';
    return String(cfg.displayType || 'parametrique').trim().toLowerCase();
  }

  function isProjetDisplay(config) {
    return appView(config) === 'projet';
  }

  function isCrudDisplay(config) {
    return appView(config) === 'crud';
  }

  function showsUpstreamContract(config) {
    var view = appView(config);
    return view === 'projet' || view === 'crud';
  }

  function promptContractViz(config) {
    return !!appView(config);
  }

  function contractSlots(fields) {
    var seen = {};
    var out = [];
    (fields || []).forEach(function (f) {
      var key = String((f && (f.key || f.name || f.localKey)) || '').trim();
      if (!key || seen[key] || ENVELOPE[key]) return;
      seen[key] = true;
      out.push({
        key: key,
        label: String((f && (f.label || f.key)) || key),
        type: String((f && f.type) || 'text')
      });
    });
    return out;
  }

  function field(key, label) {
    return { key: key, label: label, type: 'text' };
  }

  function fieldsFor(config, dataFields) {
    var cfg = config || {};
    if (showsUpstreamContract(cfg)) return contractSlots(dataFields);
    if (String(cfg.vizMode || '').trim() === 'agent') {
      return [
        field('vizMode', 'Mode'),
        field('popupTitle', 'Titre de la popup'),
        field('popupTemplate', 'Template'),
        field('label', 'Libellé')
      ];
    }
    var display = appView(cfg) || 'parametrique';
    var rows = [
      field('vizMode', 'Mode'),
      field('project', 'Projet'),
      field('displayType', 'Vue de l’app')
    ];
    if (display === 'chat') {
      rows.push(field('chat', 'Chat'));
      return rows;
    }
    rows.push(field('chat', 'Chat'), field('page', 'Page'), field('method', 'Méthode'));
    return rows;
  }

  var api = {
    appView: appView,
    isProjetDisplay: isProjetDisplay,
    isCrudDisplay: isCrudDisplay,
    showsUpstreamContract: showsUpstreamContract,
    promptContractViz: promptContractViz,
    contractSlots: contractSlots,
    fieldsFor: fieldsFor
  };
  global.AgentFlowVizContract = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
