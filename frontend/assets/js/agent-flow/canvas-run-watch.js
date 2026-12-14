/**
 * Si l'éditeur s'ouvre avec ?runId=, il affiche ce run sur le canvas déjà là.
 * Fichier : frontend/assets/js/agent-flow/canvas-run-watch.js
 */
window.AgentCanvasRunWatch = {
  follow: function (poll) {
    const params = new URLSearchParams(window.location.search || '');
    const runId = String(params.get('runId') || '').trim();
    if (!runId || typeof poll !== 'function') return;
    poll(runId);
  }
};
