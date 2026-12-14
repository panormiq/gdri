/**
 * RÔLE : ports Stream (analyse) et Réflexion / Affichage (visualisation).
 * EXPOSE : window.AgentFlowVizPorts
 * NE PAS : dessiner le canvas, relier les nœuds.
 */
(function (global) {
  function outputPorts(node) {
    if (!node || node.brickId !== 'ia') return null;
    return [
      { id: 'stream', label: 'Stream', css: 'stream', side: 'right', topPx: 36 },
      { id: 'main', label: 'Suite', css: 'main', side: 'right', topPx: 78 }
    ];
  }

  function inputPorts(node) {
    if (!node || node.brickId !== 'visualization') return null;
    return [
      { id: 'reflexion', label: 'Réflexion', css: 'stream', side: 'left', topPx: 36 },
      { id: 'affichage', label: 'Affichage', css: 'affichage', side: 'left', topPx: 78 }
    ];
  }

  var api = { outputPorts: outputPorts, inputPorts: inputPorts };
  global.AgentFlowVizPorts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
