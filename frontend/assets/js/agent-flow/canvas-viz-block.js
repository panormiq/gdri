/**
 * Ancien panneau. Le formulaire vient du contrat du bloc (flow-node.json).
 * EXPOSE : window.AgentFlowVizBlock
 */
(function (global) {
  function isLegacy(node) {
    var cfg = (node && node.config) || {};
    return !!String(cfg.visualizationId || cfg.productionTemplateId || '').trim();
  }

  global.AgentFlowVizBlock = {
    isLegacy: isLegacy,
    panelHtml: function () { return ''; },
    bind: function () {},
    ensure: function (node) { return node; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
