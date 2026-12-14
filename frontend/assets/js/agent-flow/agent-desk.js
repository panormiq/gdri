/**
 * Liste du pool à gauche, éditeur déjà construit à côté.
 * Fichier : frontend/assets/js/agent-flow/agent-desk.js
 */
(function () {
  const app = document.getElementById('agentDesk');
  const list = app && app.querySelector('[data-agent-list]');
  const frame = app && app.querySelector('[data-agent-editor]');
  if (!app || !list || !frame) return;

  const poolApi = app.dataset.pool;
  const flowsApi = app.dataset.flows;
  const token = app.dataset.token;
  const editor = app.dataset.editor;
  const folders = {
    assistant: 'Assistant',
    pilotage: 'Pilotage',
    architecture: 'Architecture',
    'front/ux': 'Front · UX',
    'front/css': 'Front · CSS',
    'front/js': 'Front · JS',
    'back/donnees': 'Back · Données',
    'back/api': 'Back · API',
    'back/lien': 'Back · Lien',
    code: 'Code',
    workflow: 'Workflow',
    qualite: 'Qualité',
    livraison: 'Livraison'
  };
  let agents = [];
  let flows = [];
  let selected = app.dataset.agent || '';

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

  function current() {
    return agents.find((agent) => agent.id === selected) || null;
  }

  const pinnedKey = 'gdri.agentDesk.flow';

  function flowKey(flow) {
    const raw = flow && flow._id;
    if (raw && typeof raw === 'object') return String(raw.$oid || '');
    return String(raw || '');
  }

  function pinned() {
    try {
      const bag = JSON.parse(sessionStorage.getItem(pinnedKey) || '{}');
      return bag && typeof bag === 'object' ? bag : {};
    } catch (error) {
      return {};
    }
  }

  function pin(agentId, flowId) {
    if (!agentId || !flowId) return;
    const bag = pinned();
    bag[agentId] = flowId;
    try {
      sessionStorage.setItem(pinnedKey, JSON.stringify(bag));
    } catch (error) {
      void error;
    }
  }

  function flowFor(agent) {
    if (!agent) return null;
    const remembered = pinned()[agent.id];
    if (remembered) {
      const hit = flows.find((flow) => flowKey(flow) === remembered);
      if (hit) return hit;
    }
    const tag = `pool:${agent.id}`;
    return flows.find((flow) => String(flow.templateId || '') === tag)
      || flows.find((flow) => String(flow.name || '') === agent.title)
      || null;
  }

  function editorSrc(agent) {
    const url = new URL(editor, window.location.origin);
    const flow = flowFor(agent);
    url.searchParams.delete('flowId');
    url.searchParams.delete('name');
    url.searchParams.delete('role');
    url.searchParams.delete('pool');
    if (agent && agent.id) url.searchParams.set('pool', agent.id);
    const id = flowKey(flow);
    if (id) url.searchParams.set('flowId', id);
    else if (agent) {
      url.searchParams.set('name', agent.title);
      if (agent.role) url.searchParams.set('role', agent.role);
    }
    return url.toString();
  }

  function remember(id) {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('agent', id);
    else url.searchParams.delete('agent');
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  }

  function paint() {
    if (!agents.length) {
      list.innerHTML = '<p class="agent-desk-note">Aucun agent.</p>';
      return;
    }
    const groups = [];
    agents.forEach((agent) => {
      const folder = agent.folder || 'pilotage';
      let group = groups.find((item) => item.folder === folder);
      if (!group) {
        group = { folder, agents: [] };
        groups.push(group);
      }
      group.agents.push(agent);
    });
    list.innerHTML = groups.map((group) => (
      `<section class="agent-desk-group"><h3>${escapeHtml(folders[group.folder] || group.folder)}</h3>` +
      group.agents.map((agent) => (
        `<button type="button" class="agent-desk-pick${agent.id === selected ? ' is-selected' : ''}" data-agent-pick="${escapeHtml(agent.id)}">` +
        `<strong>${escapeHtml(agent.title)}</strong>` +
        `<em>${escapeHtml(agent.role || '')}</em></button>`
      )).join('') +
      `</section>`
    )).join('');
  }

  function show(id) {
    selected = id || '';
    remember(selected);
    paint();
    const text = app.querySelector('[data-text-app]');
    if (selected === 'evdakina' && text) {
      frame.hidden = true;
      text.hidden = false;
      return;
    }
    if (text) text.hidden = true;
    frame.hidden = false;
    const next = editorSrc(current());
    if (frame.dataset.open === next) return;
    frame.dataset.open = next;
    frame.src = next;
  }

  function flowsUrl() {
    const join = flowsApi.indexOf('?') >= 0 ? '&' : '?';
    return `${flowsApi}${join}scope=pool`;
  }

  async function readJson(url) {
    const response = await fetch(url, { headers: headers() });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      throw new Error(body.message || 'Liste indisponible');
    }
    return body;
  }

  async function ensureFlows() {
    const url = flowsApi.replace(/\/flows\/?$/, '/pool-flows');
    const response = await fetch(url, { method: 'POST', headers: headers(true), body: '{}' });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      throw new Error(body.message || 'Flux indisponibles');
    }
  }

  async function load(prefer) {
    try {
      await ensureFlows();
    } catch (flowError) {
      void flowError;
    }
    const [poolBody, flowBody] = await Promise.all([
      readJson(poolApi),
      readJson(flowsUrl())
    ]);
    agents = Array.isArray(poolBody.agents) ? poolBody.agents : [];
    flows = Array.isArray(flowBody.flows) ? flowBody.flows : [];
    const wanted = prefer || selected;
    const found = agents.some((agent) => agent.id === wanted);
    show(found ? wanted : (agents[0] ? agents[0].id : ''));
  }

  list.addEventListener('click', (event) => {
    const pick = event.target.closest('[data-agent-pick]');
    if (!pick) return;
    show(pick.getAttribute('data-agent-pick') || '');
  });

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    const data = event.data || {};
    if (data.type !== 'gdri-agent-saved') return;
    pin(selected, data.flowId);
    readJson(flowsUrl()).then((body) => {
      flows = Array.isArray(body.flows) ? body.flows : [];
      frame.dataset.open = editorSrc(current());
      paint();
    }).catch(() => {});
  });

  load(selected).catch((error) => {
    list.innerHTML = `<p class="agent-desk-note">${escapeHtml(error.message || 'Liste indisponible')}</p>`;
  });
}());
