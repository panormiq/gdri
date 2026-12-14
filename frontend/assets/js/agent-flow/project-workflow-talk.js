/**
 * Zone de dialogue du concepteur de workflow.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-talk.js
 */

(function () {
  const app = document.getElementById('globalWorkflow');
  const zone = app && app.querySelector('[data-workflow-talk]');
  if (!app || !zone) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const thread = zone.querySelector('[data-talk-thread]');
  const form = zone.querySelector('[data-talk-send]');
  const field = form.querySelector('[name="text"]');
  const button = form.querySelector('[type="submit"]');
  const message = zone.querySelector('[data-talk-message]');
  let workflowId = '';
  let ready = false;
  let busy = false;
  let agentTitle = 'Concepteur de workflow';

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

  function showMessage(text, ok) {
    message.hidden = !text;
    message.textContent = text || '';
    message.classList.toggle('is-ok', !!ok);
  }

  function setReady(on) {
    ready = on;
    field.disabled = !on || busy;
    button.disabled = !on || busy;
  }

  function paint(messages) {
    if (!workflowId) {
      thread.innerHTML = '<p class="project-workflow-note">Choisis un workflow.</p>';
      return;
    }
    if (!ready) {
      thread.innerHTML = '<p class="project-workflow-note">Écris d\'abord ce workflow.</p>';
      return;
    }
    if (!messages.length) {
      thread.innerHTML = '<p class="project-workflow-note">Dis ce que ce workflow doit faire.</p>';
      return;
    }
    thread.innerHTML = messages.map((turn) => {
      const mine = turn.role === 'user';
      const who = mine ? 'Toi' : agentTitle;
      return `<p class="project-workflow-bubble ${mine ? 'is-mine' : 'is-theirs'}">` +
        `<strong>${escapeHtml(who)}</strong><br>${escapeHtml(turn.text)}</p>`;
    }).join('');
    thread.scrollTop = thread.scrollHeight;
  }

  async function load(id, isReady) {
    workflowId = id || '';
    setReady(!!isReady);
    showMessage('');
    if (!workflowId || !ready) {
      paint([]);
      return;
    }
    try {
      const response = await fetch(`${api}/workflows/${encodeURIComponent(workflowId)}/talk`, { headers: headers(false) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Dialogue indisponible');
      if (body.agent && body.agent.title) agentTitle = body.agent.title;
      paint(body.messages || []);
    } catch (error) {
      paint([]);
      showMessage(error.message || 'Dialogue indisponible', false);
    }
  }

  app.addEventListener('workflow-open', (event) => {
    const detail = event.detail || {};
    load(detail.id, detail.ready);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (!ready || !workflowId || busy || !text) return;
    busy = true;
    setReady(true);
    showMessage('');
    try {
      const response = await fetch(`${api}/workflows/${encodeURIComponent(workflowId)}/talk`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({ text })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Envoi impossible');
      field.value = '';
      if (body.agent && body.agent.title) agentTitle = body.agent.title;
      paint(body.messages || []);
      if (body.workflow) {
        app.dispatchEvent(new CustomEvent('workflow-graph', {
          detail: { id: workflowId, workflow: body.workflow }
        }));
      }
    } catch (error) {
      showMessage(error.message || 'Envoi impossible', false);
    } finally {
      busy = false;
      setReady(ready);
      field.focus();
    }
  });
}());
