/**
 * LLM de la conversation ouverte.
 * Fichier : frontend/assets/js/agent-flow/project-llm.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  const box = app && app.querySelector('[data-llm]');
  if (!app || !box) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const id = app.dataset.id;
  const toggle = box.querySelector('[data-llm-toggle]');
  const menu = box.querySelector('[data-llm-menu]');
  const nameNode = box.querySelector('[data-llm-name]');
  const specsNode = box.querySelector('[data-llm-specs]');
  let conversationId = '';
  let catalog = [];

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

  function specHtml(items) {
    return (items || []).map((item) => (
      `<span class="project-spec is-${escapeHtml(item.id)}">${escapeHtml(item.label)}</span>`
    )).join('');
  }

  function paint(state) {
    const current = state.current;
    box.hidden = false;
    catalog = state.llms || [];
    app.dataset.conversationLlm = current ? current.id : '';
    nameNode.textContent = '';
    specsNode.innerHTML = current ? specHtml(current.specialties) : '';
    app.dispatchEvent(new CustomEvent('project-llms', { detail: { current, llms: catalog } }));
    if (!catalog.length) {
      menu.innerHTML = '<p class="project-code-empty">Aucun LLM disponible.</p>';
      return;
    }
    menu.innerHTML = catalog.map((item) => (
      `<button type="button" class="project-llm-item${item.selected ? ' is-selected' : ''}" data-llm-id="${escapeHtml(item.id)}">` +
      `<span><strong>${escapeHtml(item.name)}</strong>` +
      (item.serverName ? `<span class="project-llm-server">${escapeHtml(item.serverName)}</span>` : '') +
      `</span>` +
      `<span class="project-llm-item-specs">${specHtml(item.specialties)}</span>` +
      `</button>`
    )).join('');
  }

  async function load(nextId) {
    conversationId = nextId || '';
    const query = conversationId ? `?conversation=${encodeURIComponent(conversationId)}` : '';
    const response = await fetch(`${api}/${encodeURIComponent(id)}/llms${query}`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || `Liste des LLM indisponible (${response.status})`);
    paint(body);
  }

  function closeMenu() {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  async function choose(llmId) {
    if (!conversationId) {
      paint({
        current: catalog.find((item) => item.id === llmId) || null,
        llms: catalog.map((item) => ({ ...item, selected: item.id === llmId }))
      });
      return;
    }
    const response = await fetch(
      `${api}/${encodeURIComponent(id)}/code/conversations/${encodeURIComponent(conversationId)}/llm`,
      {
        method: 'PUT',
        headers: headers(true),
        body: JSON.stringify({ id: llmId })
      }
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Choix impossible');
    paint(body);
    app.dispatchEvent(new CustomEvent('project-llm-changed'));
  }

  menu.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-llm-id]');
    if (!button) return;
    button.disabled = true;
    try {
      await choose(button.getAttribute('data-llm-id'));
      closeMenu();
    } catch (error) {
      nameNode.textContent = error.message || 'Choix impossible';
      button.disabled = false;
    }
  });

  app.addEventListener('project-llm-select', (event) => {
    const llmId = event.detail && event.detail.id;
    if (!llmId) return;
    choose(llmId).catch((error) => {
      nameNode.textContent = error.message || 'Choix impossible';
    });
  });

  document.addEventListener('click', (event) => {
    if (!box.contains(event.target)) closeMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  app.addEventListener('project-conversation', (event) => {
    const nextId = event.detail && event.detail.id ? event.detail.id : '';
    if (nextId === conversationId && nameNode.textContent !== '…') return;
    load(nextId).catch((error) => {
      box.hidden = false;
      nameNode.textContent = error.message || 'Liste des LLM indisponible';
    });
  });
}());
