/**
 * Liste des discussions à gauche.
 * Un chat simple ouvre sa zone. Une discussion de projet ouvre la zone du projet.
 * Une autre discussion du même projet devient un onglet de cette zone.
 * Fichier : frontend/assets/js/agent-flow/project-lobby.js
 */

(function () {
  const app = document.getElementById('projectApp');
  const stage = app && app.querySelector('[data-lobby-stage]');
  const zonesBox = app && app.querySelector('[data-lobby-zones]');
  const talksBox = app && app.querySelector('[data-lobby-talks]');
  const live = app && app.querySelector('[data-lobby-live]');
  if (!app || !stage || !zonesBox || !talksBox || !live) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const page = app.dataset.page;
  const thread = app.querySelector('[data-lobby-thread]');
  const title = app.querySelector('[data-lobby-title]');
  const side = app.querySelector('[data-lobby-side]');
  const sideHead = app.querySelector('[data-lobby-side-head]');
  const people = app.querySelector('[data-lobby-people]');
  const form = app.querySelector('[data-lobby-send]');
  const field = form.querySelector('[name="text"]');
  const message = app.querySelector('[data-message]');
  let projects = [];
  let talks = [];
  let opened = {};
  let zones = [];
  let focusKey = '';
  let flows = {};
  let bricks = [];
  let where = {};
  let pickedProject = '';
  let sideTab = 'projets';
  let busy = false;
  let draft = '';
  let liveReasoning = '';
  let agentFlowId = '';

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

  function projectHref(id, vue) {
    const url = new URL(page, window.location.origin);
    url.searchParams.set('id', id);
    url.searchParams.set('at', 'A0');
    if (vue) url.searchParams.set('vue', vue);
    return `${url.pathname}${url.search}`;
  }

  function projectName(id) {
    const found = projects.find((item) => item.id === id);
    return found ? found.name : 'Projet';
  }

  function focused() {
    return zones.find((zone) => zone.key === focusKey) || null;
  }

  function activeId() {
    const zone = focused();
    return zone ? zone.active : '';
  }

  function paintPeople() {
    if (!people || !window.ProjectChat) return;
    people.innerHTML = ProjectChat.chips([
      { name: ProjectChat.assistant.name, detail: ProjectChat.assistant.role },
      { name: app.dataset.userName || 'Toi', detail: 'Toi' }
    ]);
  }

  function paintThread() {
    const talk = opened[activeId()];
    const messages = (talk && talk.messages) || [];
    thread.innerHTML = window.ProjectChat
      ? ProjectChat.thread({
        messages,
        self: { id: app.dataset.userId || '', name: app.dataset.userName || 'Toi' },
        agentName: ProjectChat.assistant.name,
        pending: draft,
        liveReasoning,
        writing: false
      })
      : '';
    if (title) title.textContent = talk ? talk.title : 'Discussion';
    thread.scrollTop = thread.scrollHeight;
    const flowId = (talk && talk.run && talk.run.flowId) || agentFlowId;
    if (window.EvaRun) EvaRun.show(app, talk, flowId);
  }

  function modeBar(zone) {
    if (zone.kind !== 'projet') return '';
    const id = zone.projectId;
    return '<div class="project-mode-bar" role="tablist">' +
      '<span class="is-selected" role="tab" aria-selected="true">Discussion</span>' +
      `<a role="tab" href="${escapeHtml(projectHref(id, 'agents'))}">Agents</a>` +
      `<a role="tab" href="${escapeHtml(projectHref(id, 'agent'))}">Agent</a></div>`;
  }

  function talkTabs(zone) {
    if (zone.kind !== 'projet') return '';
    const tabs = zone.tabs.map((id) => {
      const card = talks.find((item) => item.id === id);
      const on = id === zone.active ? ' is-selected' : '';
      return `<span class="project-stage-sub${on}">` +
        `<button type="button" data-lobby-tab="${escapeHtml(id)}">${escapeHtml(card ? card.title : 'Discussion')}</button></span>`;
    }).join('');
    return `<div class="project-stage-subs">${tabs}` +
      `<button type="button" class="project-editor-ghost" data-lobby-new-project="${escapeHtml(zone.projectId)}">Nouvelle</button></div>`;
  }

  function peek(zone) {
    const talk = opened[zone.active];
    const messages = (talk && talk.messages) || [];
    const last = messages[messages.length - 1];
    return `<p class="project-lobby-peek">${escapeHtml(last ? last.text : 'Discussion ouverte.')}</p>`;
  }

  function paintZones() {
    live.hidden = true;
    app.appendChild(live);
    stage.classList.toggle('is-empty', !zones.length);
    zonesBox.innerHTML = zones.map((zone) => {
      const on = zone.key === focusKey;
      const key = escapeHtml(zone.key);
      return `<section class="project-stage-col${on ? ' is-focus' : ''}" data-lobby-zone="${key}">` +
        `<header class="project-stage-col-head">` +
        `<button type="button" class="project-lobby-drag" data-lobby-drag draggable="true" aria-label="Déplacer" title="Déplacer"></button>` +
        `<button type="button" data-lobby-focus="${key}">` +
        `<span>${zone.kind === 'projet' ? 'Projet' : 'Chat'}</span><strong>${escapeHtml(zone.name)}</strong></button>` +
        `${zoneAction(zone, key)}` +
        `</header>${modeBar(zone)}${talkTabs(zone)}` +
        `<div class="project-stage-col-body" data-lobby-host="${key}">${on ? '' : peek(zone)}</div></section>`;
    }).join('');
    const host = [...zonesBox.querySelectorAll('.is-focus [data-lobby-host]')]
      .find((node) => node.dataset.lobbyHost === focusKey);
    if (host) {
      host.textContent = '';
      live.hidden = false;
      host.appendChild(live);
    }
    const focusedColumn = zonesBox.querySelector('.is-focus');
    if (focusedColumn && focusedColumn.scrollIntoView) {
      focusedColumn.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
    if (window.ProjectLobbyCards) ProjectLobbyCards.fit(zonesBox);
    paintPeople();
  }

  function glyph(name) {
    const paths = {
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M7 7l1 13h8l1-13"/><path d="M10 11v6M14 11v6"/>',
      archive: '<path d="M4 7h16v3H4z"/><path d="M6 10v8h12v-8"/><path d="M10 14h4"/>',
      reopen: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
  }

  function zoneAction(zone, key) {
    if (zone.kind !== 'projet') {
      return `<button type="button" class="project-stage-x" data-lobby-close="${key}" aria-label="Fermer">×</button>`;
    }
    return `<button type="button" class="project-stage-x project-lobby-trash" data-lobby-delete-project="${escapeHtml(zone.projectId)}" data-name="${escapeHtml(zone.name)}" aria-label="Supprimer" title="Supprimer">${glyph('trash')}</button>`;
  }

  function talkAction(item) {
    const id = escapeHtml(item.id);
    if (!item.projectId) {
      return `<button type="button" class="project-talk-archive" data-lobby-dismiss="${id}" aria-label="Fermer" title="Fermer">${glyph('close')}</button>`;
    }
    if (item.status === 'archived') {
      return `<button type="button" class="project-talk-archive" data-lobby-reopen="${id}" aria-label="Réouvrir" title="Réouvrir">${glyph('reopen')}</button>`;
    }
    return `<button type="button" class="project-talk-archive" data-lobby-archive="${id}" aria-label="Archiver" title="Archiver">${glyph('archive')}</button>`;
  }

  function paintTalks() {
    const current = activeId();
    if (!talks.length) {
      talksBox.innerHTML = '<p class="project-code-empty">Aucune discussion.</p>';
      return;
    }
    talksBox.innerHTML = talks.map((item) => {
      const selected = item.id === current ? ' is-selected' : '';
      const detail = item.projectId
        ? `${projectName(item.projectId)}${item.status === 'archived' ? ' · Archivée' : ''}`
        : 'Chat';
      const faces = window.ProjectChat ? ProjectChat.chips([{ name: item.title, detail }]) : '';
      return `<div class="project-code-card${selected}">` +
        `<div class="project-code-item">` +
        `<button type="button" class="project-code-open" data-lobby-pick="${escapeHtml(item.id)}">` +
        `<span class="project-chat-person-text"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(detail)}</span></span>` +
        `<span class="project-chat-chips">${faces}</span></button>` +
        `${talkAction(item)}</div></div>`;
    }).join('');
  }

  function selectedProjectId() {
    const zone = focused();
    if (zone && zone.kind === 'projet') return zone.projectId;
    return pickedProject;
  }

  function paintProjects(selectedId) {
    if (!projects.length) {
      side.innerHTML = '<p class="project-code-empty">Aucun projet.</p>';
      return;
    }
    side.innerHTML = projects.map((item) => {
      const on = item.id === selectedId ? ' is-selected' : '';
      const id = escapeHtml(item.id);
      const name = escapeHtml(item.name);
      return `<div class="project-lobby-project">` +
        `<button type="button" class="project-code-file${on}" data-side-project="${id}">` +
        `<strong>${name}</strong><span>Projet</span></button>` +
        `<button type="button" class="project-talk-archive project-lobby-trash" data-lobby-delete-project="${id}" data-name="${name}" aria-label="Supprimer" title="Supprimer">${glyph('trash')}</button>` +
        `</div>`;
    }).join('');
  }

  function paintSteps(id) {
    const flow = flows[id];
    if (!flow) {
      side.innerHTML = '<p class="project-code-empty">Chargement…</p>';
      return;
    }
    side.innerHTML = window.ProjectFlowWhere
      ? window.ProjectFlowWhere.html(flow, where[id], projectHref(id, 'workflow'), bricks)
      : '<p class="project-code-empty">Aucune étape.</p>';
    const current = side.querySelector('.is-run-running, .is-run-failed');
    if (current && current.scrollIntoView) current.scrollIntoView({ block: 'nearest' });
  }

  function markWhere(id, status) {
    const items = window.ProjectFlowWhere ? window.ProjectFlowWhere.itemsOf(flows[id] || {}) : [];
    const first = items[0];
    if (!first) return;
    const current = where[id] && items.some((item) => item.id === where[id].id) ? where[id].id : first.id;
    where[id] = { id: current, status };
  }

  function paintSide() {
    const id = selectedProjectId();
    if (!id) {
      if (sideHead) sideHead.innerHTML = '<h2>Projets</h2>';
      paintProjects('');
      return;
    }
    if (sideHead) {
      sideHead.innerHTML = '<div class="project-mode-bar" role="tablist">' +
        `<button type="button" data-side-tab="projets" class="${sideTab === 'projets' ? 'is-selected' : ''}" role="tab" aria-selected="${sideTab === 'projets'}">Projet</button>` +
        `<button type="button" data-side-tab="etapes" class="${sideTab === 'etapes' ? 'is-selected' : ''}" role="tab" aria-selected="${sideTab === 'etapes'}">Étapes</button>` +
        '</div>';
    }
    if (sideTab === 'projets') paintProjects(id);
    else paintSteps(id);
  }

  function paint() {
    paintZones();
    paintThread();
    paintTalks();
    paintSide();
  }

  function openCard(card) {
    const key = card.projectId ? `projet:${card.projectId}` : `chat:${card.id}`;
    let zone = zones.find((item) => item.key === key);
    if (!zone) {
      zone = {
        key,
        kind: card.projectId ? 'projet' : 'chat',
        name: card.projectId ? projectName(card.projectId) : card.title,
        projectId: card.projectId || '',
        tabs: [],
        active: ''
      };
      zones.push(zone);
    }
    if (zone.kind === 'chat') {
      zone.name = card.title;
      zone.tabs = [card.id];
    } else if (!zone.tabs.includes(card.id)) zone.tabs.push(card.id);
    zone.active = card.id;
    focusKey = key;
    if (zone.kind === 'projet') {
      pickedProject = zone.projectId;
      sideTab = 'etapes';
    } else {
      pickedProject = '';
    }
  }

  async function loadBricks() {
    if (bricks.length) return;
    const url = api.replace(/\/projects\/?$/, '/agent-flows/bricks');
    const response = await fetch(url, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (response.ok) bricks = body.bricks || [];
  }

  async function loadSteps(id) {
    if (!id || flows[id]) return;
    await loadBricks();
    const response = await fetch(`${api}/${encodeURIComponent(id)}/workflow`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    flows[id] = response.ok && body.workflow ? body.workflow : { steps: [], blocks: [] };
  }

  async function ensureTalk(id) {
    if (opened[id]) return opened[id];
    const response = await fetch(`${api}/lobby/conversations/${encodeURIComponent(id)}`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Discussion indisponible');
    opened[id] = body.conversation;
    return opened[id];
  }

  async function pick(id) {
    if (busy) return;
    busy = true;
    showMessage('');
    try {
      const talk = await ensureTalk(id);
      openCard(talk);
      if (talk.projectId) await loadSteps(talk.projectId);
      paint();
    } catch (error) {
      showMessage(error.message || 'Discussion indisponible');
    } finally {
      busy = false;
    }
  }

  async function createTalk(projectId) {
    if (busy) return;
    busy = true;
    showMessage('');
    try {
      const response = await fetch(`${api}/lobby/conversations`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({ projectId: projectId || '' })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Discussion impossible');
      talks = body.conversations || talks;
      if (Array.isArray(body.projects)) projects = body.projects;
      opened[body.conversation.id] = body.conversation;
      openCard(body.conversation);
      if (body.conversation.projectId) await loadSteps(body.conversation.projectId);
      paint();
    } catch (error) {
      showMessage(error.message || 'Discussion impossible');
    } finally {
      busy = false;
    }
  }

  function forgetTalk(id) {
    delete opened[id];
    zones.forEach((zone) => {
      zone.tabs = zone.tabs.filter((item) => item !== id);
      if (zone.active === id) zone.active = zone.tabs[zone.tabs.length - 1] || '';
    });
    zones = zones.filter((zone) => zone.tabs.length);
    if (!zones.some((zone) => zone.key === focusKey)) {
      focusKey = zones.length ? zones[zones.length - 1].key : '';
    }
  }

  async function changeTalk(id, action) {
    if (busy) return;
    busy = true;
    showMessage('');
    try {
      const response = await fetch(`${api}/lobby/conversations/${encodeURIComponent(id)}${action}`, {
        method: action ? 'POST' : 'DELETE',
        headers: headers(false)
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Discussion indisponible');
      talks = body.conversations || talks;
      if (body.conversation) opened[id] = body.conversation;
      if (action === '/reopen' && body.conversation) openCard(body.conversation);
      else forgetTalk(id);
      paint();
    } catch (error) {
      showMessage(error.message || 'Discussion indisponible');
    } finally {
      busy = false;
    }
  }

  function focusZone(key) {
    if (!key || key === focusKey) return;
    focusKey = key;
    const zone = focused();
    const show = () => {
      paint();
      if (field) field.focus();
    };
    const ready = zone && zone.active
      ? ensureTalk(zone.active).catch(() => null)
      : Promise.resolve(null);
    if (zone && zone.kind === 'projet') {
      pickedProject = zone.projectId;
      sideTab = 'etapes';
      Promise.all([ready, loadSteps(zone.projectId).catch(() => null)]).then(show);
      return;
    }
    pickedProject = '';
    ready.then(show);
  }

  function moveZone(fromKey, toKey) {
    const from = zones.findIndex((zone) => zone.key === fromKey);
    const to = zones.findIndex((zone) => zone.key === toKey);
    if (from < 0 || to < 0 || from === to) return;
    const [item] = zones.splice(from, 1);
    zones.splice(to, 0, item);
    paint();
  }

  function closeZone(key) {
    const closing = zones.find((zone) => zone.key === key);
    zones = zones.filter((zone) => zone.key !== key);
    if (focusKey === key) focusKey = zones.length ? zones[zones.length - 1].key : '';
    const zone = focused();
    if (!zone || zone.kind !== 'projet') {
      if (!closing || closing.projectId === pickedProject) pickedProject = '';
    }
    paint();
  }

  function dropProject(id) {
    projects = projects.filter((item) => item.id !== id);
    talks = talks.filter((item) => item.projectId !== id);
    Object.keys(opened).forEach((talkId) => {
      if (opened[talkId] && opened[talkId].projectId === id) delete opened[talkId];
    });
    zones = zones.filter((zone) => zone.projectId !== id);
    if (!zones.some((zone) => zone.key === focusKey)) {
      focusKey = zones.length ? zones[zones.length - 1].key : '';
    }
    if (pickedProject === id) pickedProject = '';
    delete flows[id];
    delete where[id];
    paint();
  }

  async function deleteProject(id, name) {
    if (!id || busy) return;
    if (!window.confirm(`Supprimer le projet « ${name || 'ce projet'} » ? Le dossier sera effacé.`)) return;
    busy = true;
    showMessage('');
    try {
      const response = await fetch(`${api}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: headers(false)
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Suppression impossible');
      dropProject(id);
    } catch (error) {
      showMessage(error.message || 'Suppression impossible');
    } finally {
      busy = false;
    }
  }

  async function loadAgentFlow() {
    const url = `${api.replace(/\/projects\/?$/, '/agent-flows/flows')}?scope=pool`;
    const response = await fetch(url, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return;
    const found = (body.flows || []).find((flow) => String(flow.templateId || '') === 'pool:evdakina');
    if (found && found._id) agentFlowId = String(found._id);
  }

  async function load() {
    const response = await fetch(`${api}/lobby`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Discussion indisponible');
    projects = body.projects || [];
    talks = body.conversations || [];
    await loadAgentFlow();
    await createTalk('');
  }

  function appendReasoning(piece) {
    liveReasoning += piece;
    const box = thread.querySelector('[data-reasoning]');
    if (!box) {
      paintThread();
      return;
    }
    box.textContent = liveReasoning;
    thread.scrollTop = thread.scrollHeight;
  }

  async function readStream(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let done = null;
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: !step.done });
      let cut;
      while ((cut = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const line = block.split('\n').map((item) => item.trim()).find((item) => item.startsWith('data:'));
        if (!line) continue;
        const event = JSON.parse(line.slice(5).trim());
        if (event.error) throw new Error(event.error);
        if (event.thinking) appendReasoning(event.thinking);
        if (event.runId && window.EvaRun) {
          EvaRun.show(app, { run: { flowId: event.flowId || '', runId: event.runId } }, event.flowId || '');
        }
        if (event.conversation) done = event;
      }
    }
    if (!done) throw new Error('Envoi impossible');
    return done;
  }

  function claimOf(index, id) {
    const talk = opened[activeId()];
    const turn = talk && talk.messages && talk.messages[index];
    return turn && (turn.claims || []).find((item) => item.id === id);
  }

  let claimTimer = 0;

  function saveClaim(index, claim) {
    const id = activeId();
    if (!id || !claim) return;
    fetch(`${api}/lobby/conversations/${encodeURIComponent(id)}/claims`, {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify({
        index,
        id: claim.id,
        ok: claim.ok !== false,
        note: claim.note || ''
      })
    }).catch(() => showMessage('Affirmation non enregistrée'));
  }

  app.addEventListener('change', (event) => {
    const box = event.target.closest('[data-claim-ok]');
    if (!box) return;
    const index = Number(box.getAttribute('data-ia-index'));
    const claim = claimOf(index, box.getAttribute('data-claim-ok'));
    if (!claim) return;
    claim.ok = box.checked;
    if (claim.ok) claim.note = '';
    paintThread();
    saveClaim(index, claim);
  });

  app.addEventListener('input', (event) => {
    const area = event.target.closest('[data-claim-note]');
    if (!area) return;
    const index = Number(area.getAttribute('data-ia-index'));
    const claim = claimOf(index, area.getAttribute('data-claim-note'));
    if (!claim) return;
    claim.note = area.value;
    window.clearTimeout(claimTimer);
    claimTimer = window.setTimeout(() => saveClaim(index, claim), 400);
  });

  async function chooseProject(id) {
    if (!id || busy) return;
    const existing = talks.find((item) => item.projectId === id && item.status !== 'archived');
    if (existing) {
      await pick(existing.id);
      return;
    }
    pickedProject = id;
    sideTab = 'etapes';
    await loadSteps(id);
    paintSide();
  }

  app.addEventListener('click', (event) => {
    const sideTabButton = event.target.closest('[data-side-tab]');
    if (sideTabButton) {
      sideTab = sideTabButton.getAttribute('data-side-tab') === 'etapes' ? 'etapes' : 'projets';
      const id = selectedProjectId();
      if (sideTab === 'etapes' && id) loadSteps(id).then(() => paintSide());
      else paintSide();
      return;
    }
    const eraser = event.target.closest('[data-lobby-delete-project]');
    if (eraser) {
      deleteProject(eraser.getAttribute('data-lobby-delete-project'), eraser.getAttribute('data-name'));
      return;
    }
    const sideProject = event.target.closest('[data-side-project]');
    if (sideProject) {
      chooseProject(sideProject.getAttribute('data-side-project'));
      return;
    }
    const debug = event.target.closest('[data-ia-debug]');
    if (debug && window.ProjectPrompts) {
      const talk = opened[activeId()];
      const turn = talk && talk.messages && talk.messages[Number(debug.getAttribute('data-ia-index'))];
      if (turn) {
        const view = ProjectPrompts.viewOf(turn, debug.getAttribute('data-ia-debug'));
        ProjectPrompts.open(view.title, view.text);
      }
      return;
    }
    const closer = event.target.closest('[data-lobby-close]');
    if (closer) {
      closeZone(closer.getAttribute('data-lobby-close'));
      return;
    }
    const tab = event.target.closest('[data-lobby-tab]');
    if (tab) {
      const zone = zones.find((item) => item.key === tab.closest('[data-lobby-zone]').dataset.lobbyZone);
      if (!zone) return;
      zone.active = tab.getAttribute('data-lobby-tab');
      focusKey = zone.key;
      ensureTalk(zone.active).then(() => paint()).catch((error) => {
        showMessage(error.message || 'Discussion indisponible');
      });
      return;
    }
    const zoneHit = event.target.closest('[data-lobby-zone]');
    if (
      zoneHit
      && !event.target.closest('[data-lobby-close], [data-lobby-drag], [data-lobby-new-project], [data-lobby-tab], a[href]')
    ) {
      const key = zoneHit.getAttribute('data-lobby-zone');
      if (key && key !== focusKey) {
        focusZone(key);
        return;
      }
    }
    const newerProject = event.target.closest('[data-lobby-new-project]');
    if (newerProject) {
      createTalk(newerProject.getAttribute('data-lobby-new-project'));
      return;
    }
    if (event.target.closest('[data-lobby-new]')) {
      createTalk('');
      return;
    }
    const dismiss = event.target.closest('[data-lobby-dismiss]');
    if (dismiss) {
      changeTalk(dismiss.getAttribute('data-lobby-dismiss'), '');
      return;
    }
    const archive = event.target.closest('[data-lobby-archive]');
    if (archive) {
      changeTalk(archive.getAttribute('data-lobby-archive'), '/archive');
      return;
    }
    const reopen = event.target.closest('[data-lobby-reopen]');
    if (reopen) {
      changeTalk(reopen.getAttribute('data-lobby-reopen'), '/reopen');
      return;
    }
    const choice = event.target.closest('[data-lobby-pick]');
    if (choice) pick(choice.getAttribute('data-lobby-pick'));
  });

  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = field.value.trim();
    const id = activeId();
    if (!text || !id || busy) return;
    if (opened[id] && opened[id].status === 'archived') {
      showMessage('Discussion archivée');
      return;
    }
    busy = true;
    draft = text;
    liveReasoning = '';
    field.value = '';
    form.querySelector('button').disabled = true;
    showMessage('');
    const projectId = opened[id] && opened[id].projectId;
    if (projectId) {
      await loadSteps(projectId);
      markWhere(projectId, 'running');
      sideTab = 'etapes';
      paintSide();
    }
    paintThread();
    try {
      const response = await fetch(`${api}/lobby/messages`, {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify({ text, conversationId: id })
      });
      const type = response.headers.get('content-type') || '';
      let body;
      if (response.ok && type.includes('text/event-stream') && response.body) {
        body = await readStream(response);
      } else {
        body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || 'Envoi impossible');
      }
      const previous = opened[id] ? opened[id].projectId : '';
      opened[id] = body.conversation;
      talks = body.conversations || talks;
      projects = body.projects || projects;
      if (!previous && body.conversation.projectId) {
        zones = zones.filter((zone) => zone.key !== `chat:${id}`);
        openCard(body.conversation);
        await loadSteps(body.conversation.projectId);
        markWhere(body.conversation.projectId, 'completed');
      } else {
        if (body.conversation.projectId) markWhere(body.conversation.projectId, 'completed');
        const zone = zones.find((item) => item.kind === 'chat' && item.active === id);
        if (zone) zone.name = body.conversation.title;
      }
      draft = '';
      liveReasoning = '';
      paint();
    } catch (error) {
      draft = '';
      liveReasoning = '';
      field.value = text;
      const failedId = opened[id] && opened[id].projectId;
      if (failedId && flows[failedId]) {
        markWhere(failedId, 'failed');
        paintSide();
      }
      paintThread();
      showMessage(error.message || 'Envoi impossible');
    } finally {
      busy = false;
      form.querySelector('button').disabled = false;
    }
  });

  if (window.ProjectLobbyCards) ProjectLobbyCards.watch(zonesBox, moveZone);
  load().catch((error) => showMessage(error.message || 'Discussion indisponible'));
}());
