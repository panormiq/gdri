/**
 * Dossier de travail du projet. Les fichiers du programmeur s'écrivent dedans.
 * Fichier : frontend/assets/js/agent-flow/project-folder.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  const box = app && app.querySelector('[data-folder]');
  if (!app || !box) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const id = app.dataset.id;
  const toggle = box.querySelector('[data-folder-toggle]');
  const menu = box.querySelector('[data-folder-menu]');
  const list = box.querySelector('[data-folder-list]');
  const nameNode = box.querySelector('[data-folder-name]');
  const form = box.querySelector('[data-folder-create]');

  function headers(json) {
    const head = { Authorization: `Bearer ${token}` };
    if (json) head['Content-Type'] = 'application/json';
    return head;
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function showMessage(text) {
    const message = app.querySelector('[data-message]');
    if (!message) return;
    message.hidden = !text;
    message.textContent = text || '';
  }

  function paint(state) {
    const current = state.current || { path: '', name: 'src' };
    box.hidden = false;
    app.dataset.folder = current.path || '';
    nameNode.textContent = current.name || 'src';
    const folders = state.folders || [];
    list.innerHTML = folders.map((item) => (
      `<button type="button" class="project-llm-item${item.selected ? ' is-selected' : ''}" data-folder-path="${escapeHtml(item.path)}">` +
      `<strong>${escapeHtml(item.name)}</strong>` +
      `</button>`
    )).join('') || '<p class="project-code-empty">Aucun dossier.</p>';
    app.dispatchEvent(new CustomEvent('project-folder'));
  }

  async function load() {
    const response = await fetch(`${api}/${encodeURIComponent(id)}/folders`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Dossiers indisponibles');
    paint(body);
  }

  async function choose(path) {
    const response = await fetch(`${api}/${encodeURIComponent(id)}/folder`, {
      method: 'PUT',
      headers: headers(true),
      body: JSON.stringify({ path })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Choix impossible');
    paint(body);
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-folder-path]');
    if (!button) return;
    button.disabled = true;
    showMessage('');
    try {
      await choose(button.getAttribute('data-folder-path'));
    } catch (error) {
      showMessage(error.message);
      button.disabled = false;
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = form.querySelector('input[name="path"]');
    const submit = form.querySelector('button');
    submit.disabled = true;
    showMessage('');
    try {
      await choose(input.value.trim());
      input.value = '';
    } catch (error) {
      showMessage(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  document.addEventListener('click', (event) => {
    if (!box.contains(event.target)) {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }
  });

  load().catch((error) => {
    box.hidden = false;
    nameNode.textContent = 'Dossier indisponible';
    showMessage(error.message);
  });
}());
