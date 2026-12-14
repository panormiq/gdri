/**
 * Onglet workflow du projet : pose des blocs et lecture de leur contrat.
 * Fichier : frontend/assets/js/agent-flow/project-workflow.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  const panel = app && app.querySelector('[data-project-panel="workflow"]');
  if (!app || !panel || !window.ProjectFlowCanvas) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const projectId = app.dataset.id;
  const message = panel.querySelector('[data-work-message]');
  const source = panel.querySelector('[data-work-source]');
  const saveButton = panel.querySelector('[data-work-save]');
  const canvas = window.ProjectFlowCanvas.mount(panel);
  let workflow = null;
  let busy = false;
  let bricksLoaded = false;

  function headers(json) {
    const head = { Authorization: `Bearer ${token}` };
    if (json) head['Content-Type'] = 'application/json';
    return head;
  }

  function showMessage(text, ok) {
    message.hidden = !text;
    message.textContent = text || '';
    message.classList.toggle('is-ok', !!ok);
  }

  function showMode(mode) {
    app.querySelectorAll('[data-project-mode]').forEach((button) => {
      const on = button.getAttribute('data-project-mode') === mode;
      button.classList.toggle('is-selected', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    app.querySelectorAll('[data-project-panel]').forEach((node) => {
      node.hidden = node.getAttribute('data-project-panel') !== mode;
    });
    if (mode === 'workflow') load();
  }

  async function loadBricks() {
    if (bricksLoaded) return;
    const url = api.replace(/\/projects\/?$/, '/agent-flows/bricks');
    const response = await fetch(url, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Familles indisponibles');
    canvas.setBricks(body.bricks || []);
    bricksLoaded = true;
  }

  async function load() {
    showMessage('');
    try {
      await loadBricks();
      const response = await fetch(`${api}/${encodeURIComponent(projectId)}/workflow`, { headers: headers(false) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Schéma indisponible');
      workflow = body.workflow;
      source.textContent = body.source === 'projet' ? 'Copie du projet' : 'Modèle';
      canvas.setBlocks(workflow.blocks || []);
    } catch (error) {
      showMessage(error.message || 'Schéma indisponible', false);
    }
  }

  app.querySelectorAll('[data-project-mode]').forEach((button) => {
    button.addEventListener('click', () => showMode(button.getAttribute('data-project-mode')));
  });

  if (new URLSearchParams(window.location.search).get('vue') === 'workflow') showMode('workflow');

  saveButton.addEventListener('click', async () => {
    if (!workflow || busy) return;
    busy = true;
    saveButton.disabled = true;
    showMessage('');
    try {
      const response = await fetch(`${api}/${encodeURIComponent(projectId)}/workflow`, {
        method: 'PUT',
        headers: headers(true),
        body: JSON.stringify({ steps: workflow.steps, blocks: canvas.blocks() })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Enregistrement impossible');
      workflow = body.workflow;
      source.textContent = 'Copie du projet';
      canvas.setBlocks(workflow.blocks || []);
      const names = (body.specs || []).map((item) => item.title).filter(Boolean);
      showMessage(names.length ? `Enregistré. Specs réécrites : ${names.join(', ')}.` : 'Enregistré.', true);
    } catch (error) {
      showMessage(error.message || 'Enregistrement impossible', false);
    } finally {
      busy = false;
      saveButton.disabled = false;
    }
  });
}());
