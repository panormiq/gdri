/**
 * Préviens la liste Agent quand l'éditeur, ouvert à côté, enregistre.
 * Fichier : frontend/assets/js/agent-flow/agent-desk-bridge.js
 */
window.AgentDeskBridge = {
  saved: function (flowId, name) {
    if (!window.parent || window.parent === window) return;
    window.parent.postMessage({
      type: 'gdri-agent-saved',
      flowId: String(flowId || ''),
      name: String(name || '')
    }, window.location.origin);
  }
};
