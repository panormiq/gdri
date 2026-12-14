/**
 * Onglet Agents : liste, contrats d'entrée et de sortie, flux.
 * La spec se met à jour par le rédacteur de spec.
 * Fichier : frontend/assets/js/agent-flow/project-agents.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  const panel = app && app.querySelector('[data-project-panel="agents"]');
  if (!app || !panel) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const projectId = app.dataset.id;
  const list = panel.querySelector('[data-agent-list]');
  const sheet = panel.querySelector('[data-agent-sheet]');
  const flow = panel.querySelector('[data-agent-flow]');
  const form = panel.querySelector('[data-spec]');
  const field = form.querySelector('[name="text"]');
  const reply = panel.querySelector('[data-spec-reply]');
  const message = panel.querySelector('[data-spec-message]');
  let payload = { agents: [], flow: [] };
  let selected = '';
  let draft = '';
  let busy = false;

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
    message.hidden = !text;
    message.textContent = text || '';
  }

  function showReply(text) {
    reply.hidden = !text;
    reply.textContent = text || '';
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
    if (mode === 'agents') load();
  }

  const folders = {
    pilotage: 'Pilotage',
    architecture: 'Architecture',
    'front/ux': 'Front · UX',
    'front/css': 'Front · CSS',
    'front/js': 'Front · JS',
    'back/api': 'Back · API',
    'back/donnees': 'Back · Données',
    'back/lien': 'Back · Lien',
    code: 'Code',
    qualite: 'Qualité',
    livraison: 'Livraison',
    ajoute: 'Ajouté'
  };

  function folderLabel(folder) {
    return folders[folder] || folder || 'Ajouté';
  }

  function originLabel(origin) {
    if (origin === 'projet') return 'Projet';
    if (origin === 'ajoute') return 'Ajouté';
    return 'Pool';
  }

  function contractHint(agent) {
    if (agent.input && agent.output) return `${agent.input} → ${agent.output}`;
    return 'Contrat à écrire';
  }

  function lines(items, empty) {
    const listItems = items && items.length ? items : [empty];
    const muted = !(items && items.length);
    return `<ul>${listItems.map((item) => (
      `<li${muted ? ' class="is-muted"' : ''}>${escapeHtml(item)}</li>`
    )).join('')}</ul>`;
  }

  function paintList(agents) {
    const groups = [];
    agents.forEach((agent) => {
      const folder = agent.folder || 'ajoute';
      let group = groups.find((item) => item.folder === folder);
      if (!group) {
        group = { folder, agents: [] };
        groups.push(group);
      }
      group.agents.push(agent);
    });
    list.innerHTML = groups.map((group) => (
      `<section class="project-agent-group"><h3>${escapeHtml(folderLabel(group.folder))}</h3>` +
      group.agents.map((agent) => (
        `<button type="button" class="project-agent-row${agent.id === selected ? ' is-selected' : ''}" data-agent-pick="${escapeHtml(agent.id)}">` +
        `<strong>${escapeHtml(agent.title)}</strong>` +
        `<span>${escapeHtml(originLabel(agent.origin))}</span>` +
        `<em>${escapeHtml(contractHint(agent))}</em>` +
        `</button>`
      )).join('') +
      `</section>`
    )).join('');
  }

  function paintSheet(agent) {
    if (!agent) {
      sheet.innerHTML = '<p class="project-agent-empty">Choisis un agent pour lire son contrat.</p>';
      form.hidden = true;
      return;
    }
    form.hidden = false;
    const written = agent.input || agent.output || (agent.does && agent.does.length);
    sheet.innerHTML = `<p class="project-agent-kicker">${escapeHtml(originLabel(agent.origin))} · ${escapeHtml(folderLabel(agent.folder))}</p>` +
      `<h2>${escapeHtml(agent.title)}</h2>` +
      `<p class="project-agent-role">${escapeHtml(agent.role || 'Rôle pas encore écrit.')}</p>` +
      `<section><h3>Fait</h3>${lines(agent.does, 'Pas encore écrit.')}</section>` +
      `<section><h3>Ne fait pas</h3>${lines(agent.doesNot, 'Pas encore écrit.')}</section>` +
      `<div class="project-agent-contracts">` +
      `<p><span>Entrée</span><strong>${escapeHtml(agent.input || 'Pas encore écrit.')}</strong></p>` +
      `<p><span>Sortie</span><strong>${escapeHtml(agent.output || 'Pas encore écrit.')}</strong></p>` +
      `</div>` +
      (written ? '' : '<p class="project-agent-empty">Le rédacteur de spec peut écrire ce contrat.</p>');
    if (document.activeElement !== field) field.value = draft;
    field.placeholder = agent.input
      ? 'Ce qu\'il faut changer dans le contrat'
      : 'Écris l\'entrée, la sortie, et ce que l\'agent fait';
  }

  function paintFlow(steps, agents) {
    const chain = steps.length
      ? `<ol class="project-agent-chain">${steps.map((step) => (
        `<li><button type="button" data-agent-pick="${escapeHtml(step.id)}" class="${step.id === selected ? 'is-selected' : ''}">` +
        `<span>${escapeHtml(step.input)}</span>` +
        `<strong>${escapeHtml(step.title)}</strong>` +
        `<em>${escapeHtml(step.output)}</em>` +
        `</button></li>`
      )).join('')}</ol>`
      : '<p class="project-agent-empty">Le flux apparaît quand une sortie devient l\'entrée de l\'agent suivant.</p>';
    const inFlow = new Set(steps.map((step) => step.id));
    const open = agents.filter((agent) => !inFlow.has(agent.id));
    const rest = open.length
      ? `<h3>Hors du flux</h3><div class="project-agent-open">${open.map((agent) => (
        `<button type="button" class="${agent.id === selected ? 'is-selected' : ''}" data-agent-pick="${escapeHtml(agent.id)}">${escapeHtml(agent.title)}</button>`
      )).join('')}</div>`
      : '';
    flow.innerHTML = `<h2>Flux d'exécution</h2>${chain}${rest}`;
  }

  function paint() {
    const agents = payload.agents || [];
    if (selected && !agents.some((agent) => agent.id === selected)) selected = '';
    paintList(agents);
    paintSheet(agents.find((agent) => agent.id === selected) || null);
    paintFlow(payload.flow || [], agents);
  }

  function pick(id) {
    if (id === selected) return;
    selected = id;
    draft = '';
    showReply('');
    showMessage('');
    paint();
    field.focus();
  }

  async function load() {
    showMessage('');
    try {
      const response = await fetch(`${api}/${encodeURIComponent(projectId)}/agents`, { headers: headers(false) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Agents indisponibles');
      payload = body;
      paint();
    } catch (error) {
      showMessage(error.message || 'Agents indisponibles');
    }
  }

  app.querySelectorAll('[data-project-mode]').forEach((button) => {
    button.addEventListener('click', () => showMode(button.getAttribute('data-project-mode')));
  });

  if (new URLSearchParams(window.location.search).get('vue') === 'agents') showMode('agents');

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('[data-agent-pick]');
    if (!button) return;
    pick(button.getAttribute('data-agent-pick'));
  });

  field.addEventListener('input', () => {
    draft = field.value;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!selected || busy) return;
    const text = field.value.trim();
    if (!text) return;
    busy = true;
    form.querySelector('button').disabled = true;
    showMessage('');
    showReply('');
    try {
      const response = await fetch(`${api}/${encodeURIComponent(projectId)}/spec`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({ id: selected, text })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Mise à jour impossible');
      payload = body;
      draft = '';
      field.value = '';
      showReply(body.reply || 'Spec mise à jour.');
      paint();
    } catch (error) {
      showMessage(error.message || 'Mise à jour impossible');
    } finally {
      busy = false;
      form.querySelector('button').disabled = false;
    }
  });
}());
