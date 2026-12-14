/**
 * Discussion du chef de projet. À gauche les sujets, au centre les bulles, à droite les fichiers.
 * Fichier : frontend/assets/js/agent-flow/project-code.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  if (!app) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const id = app.dataset.id;
  const message = app.querySelector('[data-message]');
  const form = app.querySelector('[data-reply]');
  const input = form.querySelector('[name="text"]');
  let current = null;
  let pending = '';
  let liveReasoning = '';
  let announced = null;
  let openTimer = 0;
  let landed = false;
  let landing = null;

  function selfPerson() {
    return {
      id: app.dataset.userId || '',
      name: app.dataset.userName || 'Toi'
    };
  }

  function participantChips(conversation, listed) {
    if (!window.ProjectChat) return '';
    const people = conversation
      ? window.ProjectChat.participants(conversation, selfPerson())
      : (listed || [{ name: 'Cindy Proford', detail: 'Chef de projet' }]);
    return window.ProjectChat.chips(people);
  }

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

  async function apiGet(url) {
    const response = await fetch(url, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Lecture impossible');
    return body;
  }

  function talkUrl(conversationId, action) {
    const url = `${api}/${encodeURIComponent(id)}/code/conversations/${encodeURIComponent(conversationId)}`;
    return action ? `${url}/${action}` : url;
  }

  async function apiSend(method, url, payload) {
    const response = await fetch(url, {
      method,
      headers: headers(payload !== undefined),
      body: payload !== undefined ? JSON.stringify(payload) : undefined
    });
    const raw = await response.text();
    let body = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch (error) {
      body = {};
    }
    if (!response.ok) throw new Error(body.message || `Envoi impossible (${response.status})`);
    return body;
  }

  async function apiPost(url, payload) {
    return apiSend('POST', url, payload || {});
  }

  function beginRename(conversationId, label, draft) {
    if (!label || label.hidden) return;
    closeRenameForms();
    const form = document.createElement('form');
    form.className = 'project-code-rename';
    form.dataset.renameForm = conversationId;
    const field = document.createElement('input');
    field.name = 'title';
    field.maxLength = 80;
    field.required = true;
    const name = label.querySelector('strong');
    const previous = (name ? name.textContent : label.textContent).trim();
    field.value = draft && draft.value != null ? draft.value : previous;
    form.appendChild(field);
    label.hidden = true;
    label.after(form);
    field.focus();
    if (draft && Number.isInteger(draft.start)) field.setSelectionRange(draft.start, draft.end);
    else field.select();
    const finish = () => {
      form.dataset.done = '1';
      if (form.isConnected) form.remove();
      label.hidden = false;
    };
    field.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      finish();
    });
    field.addEventListener('blur', () => {
      if (!form.isConnected || form.dataset.done) return;
      const next = field.value.trim();
      if (!next || next === previous) {
        finish();
        return;
      }
      form.dataset.done = '1';
      form.requestSubmit();
    });
  }

  function closeRenameForms() {
    app.querySelectorAll('[data-rename-form]').forEach((form) => {
      form.dataset.done = '1';
      const label = form.previousElementSibling;
      form.remove();
      if (label) label.hidden = false;
    });
  }

  function editingTitle() {
    const form = app.querySelector('[data-rename-form]');
    if (!form) return null;
    const field = form.querySelector('input');
    const label = form.previousElementSibling;
    return {
      id: form.dataset.renameForm,
      value: field.value,
      start: field.selectionStart,
      end: field.selectionEnd,
      where: label && label.matches('[data-subject]') ? 'subject' : 'list'
    };
  }

  function restoreTitle(editing) {
    if (!editing || editing.where === 'subject') return;
    const safe = window.CSS && CSS.escape ? CSS.escape(editing.id) : editing.id;
    const open = app.querySelector(`[data-row="${safe}"] [data-open]`);
    if (open) beginRename(editing.id, open, editing);
  }

  async function applyTalk(conversationId, method, action, payload) {
    const body = await apiSend(method, talkUrl(conversationId, action), payload);
    if (method === 'DELETE') {
      if (current && current.id === conversationId) current = null;
      if (window.ProjectStage) ProjectStage.closeTalk(conversationId);
      return null;
    }
    if (current && current.id === conversationId) current = body.conversation;
    return body.conversation;
  }

  async function moveTalk(conversationId, action) {
    showMessage('');
    await applyTalk(conversationId, 'POST', action);
    await refresh();
  }

  function appendReasoning(piece) {
    liveReasoning += piece;
    if (!app.querySelector('[data-reason-kicker]')) renderThread();
    const box = app.querySelector('[data-reasoning]');
    if (box) box.textContent = liveReasoning;
    const thread = app.querySelector('[data-thread]');
    if (thread) thread.scrollTop = thread.scrollHeight;
  }

  async function readEvents(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let conversation = null;
    while (true) {
      const step = await reader.read();
      if (step.done) break;
      buffer += decoder.decode(step.value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const line = block.split('\n').map((item) => item.trim()).find((item) => item.startsWith('data:'));
        if (!line) continue;
        const event = JSON.parse(line.slice(5).trim());
        if (event.error) throw new Error(event.error);
        if (event.thinking) appendReasoning(event.thinking);
        if (event.conversation) conversation = event.conversation;
      }
    }
    if (!conversation) throw new Error('Envoi impossible');
    return conversation;
  }

  function agentName(conversation) {
    if (conversation && conversation.agent !== 'chef-de-projet') return 'Programmeur';
    return 'Cindy Proford';
  }

  function agentRole(conversation) {
    if (conversation && conversation.agent !== 'chef-de-projet') return 'Programmeur';
    return 'Chef de projet';
  }

  async function sendTalk(text) {
    const response = await fetch(`${api}/${encodeURIComponent(id)}/code/messages`, {
      method: 'POST',
      headers: headers(true),
      body: JSON.stringify({
        conversationId: current && current.id,
        llmId: app.dataset.conversationLlm || '',
        text
      })
    });
    const type = response.headers.get('content-type') || '';
    if (!response.ok || !type.includes('text/event-stream') || !response.body) {
      const raw = await response.text();
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch (error) { body = {}; }
      if (!response.ok) throw new Error(body.message || `Envoi impossible (${response.status})`);
      if (!body.conversation) throw new Error('Envoi impossible');
      return body.conversation;
    }
    return readEvents(response);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || pending) return;
    showMessage('');
    pending = text;
    liveReasoning = '';
    input.value = '';
    renderThread();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      current = await sendTalk(text);
      pending = '';
      liveReasoning = '';
      renderThread();
    } catch (error) {
      pending = '';
      liveReasoning = '';
      input.value = text;
      renderThread();
      showMessage(error.message || 'Envoi impossible');
      return;
    } finally {
      button.disabled = false;
      input.focus();
    }
    try {
      await refresh();
    } catch (error) {
      showMessage(error.message || 'Lecture impossible');
    }
  });

  app.querySelector('[data-new]').addEventListener('click', () => {
    current = null;
    if (window.ProjectStage) ProjectStage.openTalk({ id: '', title: 'Nouvelle conversation' });
    else renderThread();
    input.focus();
  });

  app.querySelector('[data-archive]').addEventListener('click', () => {
    if (current && current.status !== 'archived') moveTalk(current.id, 'archive').catch((error) => showMessage(error.message));
  });

  app.querySelector('[data-reopen]').addEventListener('click', () => {
    if (current && current.status === 'archived') moveTalk(current.id, 'reopen').catch((error) => showMessage(error.message));
  });

  app.querySelector('[data-subject]').addEventListener('dblclick', () => {
    if (!current || !current.id) return;
    if (window.ProjectStage && ProjectStage.mode() === 'file') return;
    beginRename(current.id, app.querySelector('[data-subject]'));
  });

  app.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-rename-form]');
    if (!form) return;
    event.preventDefault();
    form.dataset.done = '1';
    showMessage('');
    applyTalk(form.dataset.renameForm, 'PUT', '', { title: form.querySelector('input').value })
      .then(() => refresh())
      .catch((error) => showMessage(error.message));
  });

  app.querySelector('[data-conversations]').addEventListener('dblclick', (event) => {
    const name = event.target.closest('strong');
    const open = name && name.closest('[data-open]');
    if (!open) return;
    event.preventDefault();
    window.clearTimeout(openTimer);
    beginRename(open.dataset.open, open);
  });

  app.querySelector('[data-conversations]').addEventListener('click', (event) => {
    const archive = event.target.closest('[data-archive-id]');
    if (archive) {
      moveTalk(archive.dataset.archiveId, 'archive').catch((error) => showMessage(error.message));
      return;
    }
    const reopen = event.target.closest('[data-reopen-id]');
    if (reopen) {
      moveTalk(reopen.dataset.reopenId, 'reopen').catch((error) => showMessage(error.message));
      return;
    }
    const open = event.target.closest('[data-open]');
    if (!open) return;
    window.clearTimeout(openTimer);
    const conversationId = open.dataset.open;
    openTimer = window.setTimeout(() => {
      apiGet(talkUrl(conversationId))
        .then((opened) => {
          current = opened.conversation;
          if (window.ProjectStage) {
            ProjectStage.openTalk({
              id: current.id,
              title: current.title || current.subject || 'Conversation'
            });
          }
          return refresh();
        })
        .catch((error) => showMessage(error.message));
    }, 280);
  });

  function showTalk(conversation) {
    if (!conversation || !window.ProjectStage) return;
    ProjectStage.openTalk({
      id: conversation.id,
      title: conversation.title || conversation.subject || 'Définition du projet'
    });
  }

  async function openFirstTalk(listed) {
    const conversations = listed.conversations || [];
    const open = conversations.find((item) => item.status !== 'archived');
    if (open) {
      const opened = await apiGet(talkUrl(open.id));
      current = opened.conversation;
    } else {
      const created = await apiPost(`${api}/${encodeURIComponent(id)}/code/conversations`, {});
      current = created.conversation;
      listed = await apiGet(`${api}/${encodeURIComponent(id)}/code/conversations`);
    }
    showTalk(current);
    return listed;
  }

  function landOnTalk(listed) {
    if (landed || (current && current.id)) return Promise.resolve(listed);
    if (landing) return landing;
    landing = openFirstTalk(listed).then((next) => {
      landed = true;
      landing = null;
      return next;
    }).catch((error) => {
      landing = null;
      throw error;
    });
    return landing;
  }

  async function refresh() {
    let listed = await apiGet(`${api}/${encodeURIComponent(id)}/code/conversations`);
    listed = await landOnTalk(listed);
    if (current && current.id) {
      const opened = await apiGet(`${api}/${encodeURIComponent(id)}/code/conversations/${encodeURIComponent(current.id)}`);
      current = opened.conversation;
    }
    const editing = editingTitle();
    if (editing && editing.where === 'list') {
      const form = app.querySelector('[data-rename-form]');
      if (form) form.dataset.done = '1';
    }
    renderConversations(listed.conversations || []);
    renderThread();
    restoreTitle(editing);
    const files = await apiGet(`${api}/${encodeURIComponent(id)}/code/files`);
    app.dispatchEvent(new CustomEvent('project-files', { detail: { files: files.files || [] } }));
  }

  function renderConversations(conversations) {
    const box = app.querySelector('[data-conversations]');
    if (!conversations.length) {
      box.innerHTML = '<p class="project-code-empty">Aucune conversation.</p>';
      return;
    }
    box.innerHTML = conversations.map((item) => {
      const title = escapeHtml(item.title || 'Conversation');
      const idAttr = escapeHtml(item.id);
      const selected = current && current.id === item.id ? ' is-selected' : '';
      const archived = item.status === 'archived';
      const action = archived
        ? `<button type="button" class="project-talk-archive" data-reopen-id="${idAttr}" aria-label="Réouvrir" title="Réouvrir">${talkGlyph('reopen')}</button>`
        : `<button type="button" class="project-talk-archive" data-archive-id="${idAttr}" aria-label="Archiver" title="Archiver">${talkGlyph('archive')}</button>`;
      const agent = (item.people || []).find((person) => person.detail === 'Agent');
      const who = escapeHtml((agent && agent.name) || 'Cindy Proford');
      const faces = participantChips(current && current.id === item.id ? current : null, item.people);
      return `<div class="project-code-card${selected}" data-row="${idAttr}">` +
        `<div class="project-code-item">` +
        `<button type="button" class="project-code-open" data-open="${idAttr}">` +
        `<span class="project-chat-person-text"><strong title="Double-clic pour renommer">${title}</strong><span>${who}</span><span>${archived ? 'Archivée' : 'En cours'}</span></span>` +
        `<span class="project-chat-chips">${faces}</span></button>` +
        `${action}</div></div>`;
    }).join('');
  }

  function talkGlyph(name) {
    const paths = {
      archive: '<path d="M4 7h16v3H4z"/><path d="M6 10v8h12v-8"/><path d="M10 14h4"/>',
      reopen: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>'
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
  }

  function renderThread() {
    const thread = app.querySelector('[data-thread]');
    const split = app.querySelector('[data-split]');
    const subject = app.querySelector('[data-subject]');
    const archived = current && current.status === 'archived';
    const fileMode = window.ProjectStage && ProjectStage.mode() === 'file';
    const subjectForm = subject.nextElementSibling && subject.nextElementSibling.matches('[data-rename-form]')
      ? subject.nextElementSibling
      : null;
    const keepingSubject = Boolean(subjectForm && current && subjectForm.dataset.renameForm === current.id && !fileMode);
    if (subjectForm && !keepingSubject) {
      subjectForm.dataset.done = '1';
      subjectForm.remove();
      subject.hidden = false;
    }
    if (!keepingSubject && !fileMode) {
      subject.textContent = (current && (current.title || current.subject)) || 'Nouvelle conversation';
      subject.title = current && current.id ? 'Double-clic pour renommer' : '';
    }
    if (window.ProjectStage) {
      ProjectStage.syncTalk({
        id: (current && current.id) || '',
        title: (current && (current.title || current.subject)) || 'Nouvelle conversation',
        messages: (current && current.messages) || []
      });
    }
    const nextId = current && current.id ? current.id : '';
    if (announced !== nextId) {
      announced = nextId;
      app.dispatchEvent(new CustomEvent('project-conversation', { detail: { id: nextId } }));
    }
    form.hidden = Boolean(archived);
    app.querySelector('[data-archive]').hidden = !current || archived;
    app.querySelector('[data-reopen]').hidden = !archived;
    const participants = app.querySelector('[data-participants]');
    const talking = agentName(current);
    const withNode = app.querySelector('[data-talk-with]');
    const roleNode = app.querySelector('[data-talk-role]');
    if (withNode) withNode.textContent = talking;
    if (roleNode) roleNode.textContent = agentRole(current);
    if (participants) participants.innerHTML = participantChips(current, [{ name: talking, detail: agentRole(current) }]);
    const empty = talking === 'Cindy Proford'
      ? 'Dis à Cindy Proford ce qu\'il y a à faire.'
      : 'Décris le code à écrire.';
    thread.innerHTML = window.ProjectChat
      ? window.ProjectChat.thread({
        messages: (current && current.messages) || [],
        pending,
        liveReasoning,
        agentName: talking,
        self: selfPerson()
      })
      : `<p class="project-code-empty">${empty}</p>`;
    thread.scrollTop = thread.scrollHeight;
    const splitSubject = current && current.pendingSplit && current.pendingSplit.subject;
    split.hidden = !splitSubject;
    split.innerHTML = splitSubject
      ? `<p>Nouveau sujet : ${escapeHtml(splitSubject)}. Le séparer ?</p><button type="button" data-split-yes>Séparer</button>`
      : '';
    const yes = split.querySelector('[data-split-yes]');
    if (yes) {
      yes.addEventListener('click', async () => {
        try {
          const body = await apiPost(`${api}/${encodeURIComponent(id)}/code/conversations/${encodeURIComponent(current.id)}/split`);
          current = body.conversation;
          if (window.ProjectStage) {
            ProjectStage.openTalk({
              id: current.id,
              title: current.title || current.subject || 'Conversation'
            });
          }
          await refresh();
        } catch (error) {
          showMessage(error.message);
        }
      });
    }
  }

  app.addEventListener('project-stage-talk', (event) => {
    const detail = event.detail || {};
    if (detail.empty) {
      current = null;
      app.querySelectorAll('.project-code-card.is-selected').forEach((card) => card.classList.remove('is-selected'));
      renderThread();
      return;
    }
    const talkId = detail.id || '';
    if (talkId === ((current && current.id) || '')) {
      renderThread();
      return;
    }
    if (!talkId) {
      current = null;
      renderThread();
      input.focus();
      return;
    }
    apiGet(talkUrl(talkId))
      .then((opened) => {
        current = opened.conversation;
        return refresh();
      })
      .catch((error) => showMessage(error.message));
  });

  app.addEventListener('project-llm-changed', () => {
    refresh().catch((error) => showMessage(error.message));
  });

  app.addEventListener('project-folder', () => {
    refresh().catch((error) => showMessage(error.message));
  });

  refresh().catch((error) => showMessage(error.message));
}());
