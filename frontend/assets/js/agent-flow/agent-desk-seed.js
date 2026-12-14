/**
 * Ouvre l'éditeur au nom de l'agent du pool quand aucun flux n'existe encore.
 * Fichier : frontend/assets/js/agent-flow/agent-desk-seed.js
 */
(function () {
  const params = new URLSearchParams(window.location.search);
  if (params.get('flowId') || !params.get('name')) return;

  function fill(id, value) {
    const field = document.getElementById(id);
    if (!field || !value) return;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  fill('agentName', params.get('name'));
  fill('agentContext', params.get('role'));
}());
