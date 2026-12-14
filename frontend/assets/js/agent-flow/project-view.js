/**
 * Liste des projets. L'éditeur est dans project-code.js.
 * Fichier : frontend/assets/js/agent-flow/project-view.js
 */

(function () {
  const listApp = document.getElementById('projectApp');

  function headers(token, json) {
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

  if (listApp) setupList(listApp);

  function setupList(app) {
    const addButton = document.getElementById('projectAdd');
    const modal = document.getElementById('projectCreateModal');
    const form = modal.querySelector('[data-create]');
    const nameInput = form.querySelector('input[name="name"]');
    const modalMessage = modal.querySelector('[data-modal-message]');
    const message = app.querySelector('[data-message]');
    const api = app.dataset.api;
    const token = app.dataset.token;

    function showMessage(text) {
      message.hidden = !text;
      message.textContent = text || '';
    }

    function openHref(id) {
      const url = new URL(app.dataset.page, window.location.origin);
      url.searchParams.set('id', id);
      url.searchParams.set('at', 'A0');
      return `${url.pathname}${url.search}`;
    }

    function renderProjects(projects) {
      const list = app.querySelector('[data-list]');
      if (!list) return;
      if (!projects.length) {
        list.innerHTML = '<p class="text-muted">Aucun projet pour le moment.</p>';
        return;
      }
      list.innerHTML = `<ul class="project-name-list">${projects.map((project) => (
        `<li class="project-name-row">` +
        `<a href="${openHref(project.id)}">${escapeHtml(project.name)}</a>` +
        `<button type="button" class="project-name-delete" data-delete="${escapeHtml(project.id)}" data-name="${escapeHtml(project.name)}">Supprimer</button>` +
        `</li>`
      )).join('')}</ul>`;
    }

    async function loadList() {
      try {
        const response = await fetch(api, { headers: headers(token, false) });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          showMessage(body.message || 'Liste indisponible');
          return;
        }
        renderProjects(body.projects || []);
      } catch (error) {
        showMessage('Liste indisponible');
      }
    }

    function showModalMessage(text) {
      modalMessage.hidden = !text;
      modalMessage.textContent = text || '';
    }

    function openCreate() {
      showModalMessage('');
      form.reset();
      modal.classList.add('active');
      nameInput.focus();
    }

    function closeCreate() {
      modal.classList.remove('active');
    }

    addButton.addEventListener('click', openCreate);
    modal.querySelector('[data-close]').addEventListener('click', closeCreate);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeCreate();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('active')) closeCreate();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showModalMessage('');
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const response = await fetch(api, {
          method: 'POST',
          headers: headers(token, true),
          body: JSON.stringify({ name: nameInput.value })
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.project) {
          showModalMessage(body.message || 'Création impossible');
          submit.disabled = false;
          return;
        }
        window.location.href = openHref(body.project.id);
      } catch (error) {
        showModalMessage('Création impossible');
        submit.disabled = false;
      }
    });

    const listBox = app.querySelector('[data-list]');
    if (listBox) listBox.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-delete]');
      if (!button) return;
      const name = button.getAttribute('data-name') || 'ce projet';
      if (!window.confirm(`Supprimer le projet « ${name} » ? Le dossier sera effacé.`)) return;
      button.disabled = true;
      showMessage('');
      try {
        const response = await fetch(`${api}/${encodeURIComponent(button.getAttribute('data-delete'))}`, {
          method: 'DELETE',
          headers: headers(token, false)
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          showMessage(body.message || 'Suppression impossible');
          button.disabled = false;
          return;
        }
        await loadList();
      } catch (error) {
        showMessage('Suppression impossible');
        button.disabled = false;
      }
    });

    loadList();
  }

  const editor = document.getElementById('projectEditor');
  if (editor) {
    const deleteButton = editor.querySelector('[data-delete-project]');
    if (deleteButton) {
      deleteButton.addEventListener('click', async () => {
        if (!window.confirm('Supprimer ce projet ? Le dossier sera effacé.')) return;
        deleteButton.disabled = true;
        const message = editor.querySelector('[data-message]');
        try {
          const response = await fetch(`${editor.dataset.api}/${encodeURIComponent(editor.dataset.id)}`, {
            method: 'DELETE',
            headers: headers(editor.dataset.token, false)
          });
          const body = await response.json().catch(() => ({}));
          if (!response.ok) {
            if (message) {
              message.hidden = false;
              message.textContent = body.message || 'Suppression impossible';
            }
            deleteButton.disabled = false;
            return;
          }
          window.location.href = editor.dataset.page;
        } catch (error) {
          if (message) {
            message.hidden = false;
            message.textContent = 'Suppression impossible';
          }
          deleteButton.disabled = false;
        }
      });
    }
  }
}());
