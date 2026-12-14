/**
 * Afficheur en colonnes : une conversation ou un document ouvert par colonne.
 * Fichier : frontend/assets/js/agent-flow/project-stage.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  if (!app) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const id = app.dataset.id;
  const stage = app.querySelector('.project-editor-stage');
  const bars = app.querySelector('[data-stage-bars]');
  const groupsEl = app.querySelector('[data-stage-groups]');
  const columnsEl = app.querySelector('[data-stage-columns]');
  const thread = app.querySelector('[data-thread]');
  const code = app.querySelector('[data-stage-code]');
  const imageBox = app.querySelector('[data-stage-image]');
  const image = app.querySelector('[data-stage-img]');
  const page = app.querySelector('[data-stage-page]');
  const modes = app.querySelector('[data-stage-modes]');
  const title = app.querySelector('[data-subject]');
  const TEXT = new Set(['html', 'htm', 'css', 'js', 'json', 'md', 'txt', 'svg']);
  const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp']);
  const PAGE = new Set(['html', 'htm', 'pdf']);
  const talks = [];
  const codes = [];
  const images = [];
  let activeGroup = '';
  let activeTalk = '';
  let activeCode = '';
  let activeImage = '';
  let ticket = 0;
  let imageToken = 0;
  let cookieReady = null;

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

  function extOf(filePath) {
    const name = String(filePath || '').split('/').pop() || '';
    const dot = name.lastIndexOf('.');
    return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
  }

  function badge(filePath) {
    const ext = extOf(filePath);
    if (ext === 'pdf') return 'PDF';
    if (PAGE.has(ext)) return 'Page';
    if (IMAGE.has(ext)) return 'Image';
    return 'Code';
  }

  function groupFor(filePath) {
    return IMAGE.has(extOf(filePath)) ? 'image' : 'code';
  }

  function facets(filePath) {
    const ext = extOf(filePath);
    const list = [];
    if (PAGE.has(ext)) list.push(['page', ext === 'pdf' ? 'PDF' : 'Page']);
    if (IMAGE.has(ext) && !PAGE.has(ext)) list.push(['image', 'Image']);
    if (TEXT.has(ext)) list.push(['code', 'Code']);
    return list;
  }

  function defaultFacet(filePath) {
    const ext = extOf(filePath);
    if (PAGE.has(ext)) return 'page';
    if (IMAGE.has(ext)) return 'image';
    return 'code';
  }

  function showMessage(text) {
    const message = app.querySelector('[data-message]');
    if (!message) return;
    message.hidden = !text;
    message.textContent = text || '';
  }

  function previewUrl(filePath) {
    const parts = String(filePath || '').split('/').map((part) => encodeURIComponent(part)).join('/');
    return `${api}/${encodeURIComponent(id)}/code/preview/${parts}`;
  }

  function ensureCookie() {
    if (!cookieReady) {
      const auth = api.replace(/\/projects\/?$/, '/auth/set-cookie-from-gdr');
      cookieReady = fetch(auth, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      }).then((response) => {
        if (!response.ok) throw new Error('Aperçu impossible');
      }).catch((error) => {
        cookieReady = null;
        throw error;
      });
    }
    return cookieReady;
  }

  function blankMedia() {
    imageToken += 1;
    if (page) page.src = 'about:blank';
    if (!image) return;
    image.onload = null;
    image.onerror = null;
    image.removeAttribute('src');
  }

  function showImage(url, filePath) {
    const token = ++imageToken;
    image.onload = () => {
      if (token === imageToken) showMessage('');
    };
    image.onerror = () => {
      if (token === imageToken) showMessage('Image illisible');
    };
    image.alt = filePath;
    image.src = url;
    imageBox.hidden = false;
  }

  function paintModes(filePath, facet) {
    const items = facets(filePath);
    if (!modes) return;
    if (items.length < 2) {
      modes.hidden = true;
      modes.innerHTML = '';
      return;
    }
    modes.hidden = false;
    modes.innerHTML = items.map(([name, label]) => (
      `<button type="button" data-stage-facet="${name}" class="${name === facet ? 'is-selected' : ''}">${label}</button>`
    )).join('');
  }

  function markFile(filePath) {
    app.querySelectorAll('[data-file-path]').forEach((button) => {
      button.classList.toggle('is-selected', button.dataset.filePath === filePath);
    });
  }

  function listFor(group) {
    if (group === 'talk') return talks;
    if (group === 'image') return images;
    return codes;
  }

  function selfPerson() {
    return {
      id: app.dataset.userId || '',
      name: app.dataset.userName || 'Toi'
    };
  }

  function columns() {
    const list = [];
    if (activeGroup === 'talk') talks.forEach((item) => {
      const key = item.id || 'draft';
      list.push({
        kind: 'talk',
        key,
        label: item.title || 'Nouvelle conversation',
        kicker: 'Discussion',
        focus: (item.id || '') === (activeTalk || ''),
        messages: item.messages || []
      });
    });
    if (activeGroup === 'code') codes.forEach((item) => {
      list.push({
        kind: 'code',
        key: item.path,
        label: item.path.split('/').pop(),
        kicker: 'Document',
        focus: activeGroup === 'code' && item.path === activeCode,
        text: item.text || ''
      });
    });
    if (activeGroup === 'image') images.forEach((item) => {
      list.push({
        kind: 'image',
        key: item.path,
        label: item.path.split('/').pop(),
        kicker: 'Document',
        focus: activeGroup === 'image' && item.path === activeImage,
        text: ''
      });
    });
    return list;
  }

  function peek(column) {
    if (column.focus) return '';
    if (column.kind === 'talk' && window.ProjectChat) {
      return `<div class="project-code-thread project-stage-talk-peek">${window.ProjectChat.thread({
        messages: column.messages || [],
        self: selfPerson()
      })}</div>`;
    }
    if (column.text) return `<pre class="project-stage-peek">${escapeHtml(column.text.slice(0, 700))}</pre>`;
    return `<p class="project-stage-peek">${escapeHtml(badge(column.key))}</p>`;
  }

  function paint() {
    const live = stage.querySelector('[data-stage-live]');
    if (live && live.parentElement !== stage) stage.appendChild(live);
    const open = columns();
    const groups = [];
    if (talks.length) groups.push(['talk', 'Discussion']);
    if (codes.length) groups.push(['code', 'Code']);
    if (images.length) groups.push(['image', 'Image']);
    stage.classList.toggle('is-empty', !activeGroup);
    stage.classList.toggle('is-file', activeGroup === 'code' || activeGroup === 'image');
    if (bars) bars.hidden = !groups.length;
    if (groupsEl) {
      groupsEl.innerHTML = groups.map(([key, label]) => (
        `<span class="project-stage-group${key === activeGroup ? ' is-selected' : ''}">` +
        `<button type="button" data-stage-group="${key}">${label}</button>` +
        `<button type="button" class="project-stage-x" data-stage-group-close="${key}" aria-label="Fermer">×</button>` +
        `</span>`
      )).join('');
    }
    if (!columnsEl) return;
    columnsEl.innerHTML = open.map((column) => {
      const kind = escapeHtml(column.kind);
      const key = escapeHtml(column.key);
      return `<section class="project-stage-col${column.focus ? ' is-focus' : ''}" data-col-open data-col-kind="${kind}" data-col-key="${key}">` +
        `<header class="project-stage-col-head">` +
        `<button type="button" data-col-open data-col-kind="${kind}" data-col-key="${key}">` +
        `<span>${escapeHtml(column.kicker)}</span><strong>${escapeHtml(column.label)}</strong></button>` +
        `<button type="button" class="project-stage-x" data-col-close data-col-kind="${kind}" data-col-key="${key}" aria-label="Fermer">×</button>` +
        `</header>` +
        `<div class="project-stage-col-body" data-col-body>${peek(column)}</div>` +
        `</section>`;
    }).join('');
    const host = columnsEl.querySelector('.is-focus [data-col-body]');
    if (host && live) {
      host.textContent = '';
      host.appendChild(live);
    }
    const focused = columnsEl.querySelector('.is-focus');
    if (focused && focused.scrollIntoView) focused.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  function focusColumn(kind, key) {
    if (kind === 'talk') {
      const talkId = key === 'draft' ? '' : key;
      if (activeGroup === 'talk' && activeTalk === talkId) return;
      activeTalk = talkId;
      activeGroup = 'talk';
      revealTalk();
      return;
    }
    const current = kind === 'image' ? activeImage : activeCode;
    if (activeGroup === kind && current === key) return;
    activeGroup = kind;
    if (kind === 'image') activeImage = key;
    else activeCode = key;
    const item = listFor(kind).find((entry) => entry.path === key);
    if (item) loadFile(item);
  }

  function revealTalk() {
    ticket += 1;
    blankMedia();
    paint();
    thread.hidden = false;
    code.hidden = true;
    imageBox.hidden = true;
    page.hidden = true;
    if (modes) modes.hidden = true;
    markFile('');
    app.dispatchEvent(new CustomEvent('project-stage-talk', { detail: { id: activeTalk || '' } }));
  }

  function showEmpty() {
    activeGroup = '';
    blankMedia();
    paint();
    thread.hidden = true;
    code.hidden = true;
    imageBox.hidden = true;
    page.hidden = true;
    if (modes) modes.hidden = true;
    markFile('');
  }

  function activateGroup(group) {
    if (!listFor(group).length) return;
    activeGroup = group;
    paint();
    if (group === 'talk') {
      revealTalk();
      return;
    }
    const current = group === 'image' ? activeImage : activeCode;
    const item = listFor(group).find((entry) => entry.path === current) || listFor(group)[0];
    if (group === 'image') activeImage = item.path;
    else activeCode = item.path;
    loadFile(item);
  }

  function closeGroup(group) {
    if (group === 'talk') talks.splice(0, talks.length);
    else listFor(group).splice(0, listFor(group).length);
    if (activeGroup !== group) {
      paint();
      return;
    }
    const next = talks.length ? 'talk' : codes.length ? 'code' : images.length ? 'image' : '';
    if (!next) {
      showEmpty();
      if (group === 'talk') app.dispatchEvent(new CustomEvent('project-stage-talk', { detail: { empty: true } }));
      return;
    }
    activateGroup(next);
  }

  function closeTalk(talkId) {
    const was = activeGroup === 'talk' && activeTalk === talkId;
    const kept = talks.filter((item) => item.id !== talkId);
    talks.splice(0, talks.length, ...kept);
    if (!was) {
      if (!talks.length && activeGroup === 'talk') closeGroup('talk');
      else paint();
      return;
    }
    if (!talks.length) {
      closeGroup('talk');
      return;
    }
    activeTalk = talks[talks.length - 1].id;
    paint();
    revealTalk();
  }

  function closeSub(key) {
    if (activeGroup === 'talk') {
      closeTalk(key === 'draft' ? '' : key);
      return;
    }
    const list = listFor(activeGroup);
    const path = key;
    const was = (activeGroup === 'image' ? activeImage : activeCode) === path;
    const kept = list.filter((item) => item.path !== path);
    list.splice(0, list.length, ...kept);
    if (!was) {
      paint();
      return;
    }
    if (!list.length) {
      closeGroup(activeGroup);
      return;
    }
    const next = list[list.length - 1];
    if (activeGroup === 'image') activeImage = next.path;
    else activeCode = next.path;
    paint();
    loadFile(next);
  }

  function openTalk(card) {
    const talkId = card && card.id ? card.id : '';
    const label = (card && card.title) || 'Nouvelle conversation';
    const found = talks.find((item) => item.id === talkId);
    if (found) found.title = label;
    else talks.push({ id: talkId, title: label });
    activeTalk = talkId;
    activeGroup = 'talk';
    revealTalk();
  }

  function syncTalk(card) {
    const talkId = card && card.id ? card.id : '';
    const label = (card && card.title) || 'Nouvelle conversation';
    const draft = talks.find((item) => item.id === '');
    if (talkId && draft && activeTalk === '' && !talks.some((item) => item.id === talkId)) {
      draft.id = talkId;
      draft.title = label;
      activeTalk = talkId;
    }
    const found = talks.find((item) => item.id === talkId);
    if (found) {
      found.title = label;
      if (Array.isArray(card && card.messages)) found.messages = card.messages;
    }
    if (talks.length && activeGroup === 'talk') paint();
  }

  async function loadFile(item) {
    const mine = ++ticket;
    const facet = item.facet || defaultFacet(item.path);
    item.facet = facet;
    if (title) title.textContent = item.path;
    paint();
    paintModes(item.path, facet);
    markFile(item.path);
    thread.hidden = true;
    code.hidden = true;
    imageBox.hidden = true;
    page.hidden = true;
    blankMedia();
    showMessage('');
    try {
      if (facet === 'code') {
        const response = await fetch(
          `${api}/${encodeURIComponent(id)}/code/file?path=${encodeURIComponent(item.path)}`,
          { headers: headers(false) }
        );
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.message || 'Lecture impossible');
        if (mine !== ticket) return;
        item.text = body.content || '';
        code.hidden = false;
        code.textContent = item.text;
        return;
      }
      await ensureCookie();
      if (mine !== ticket) return;
      if (facet === 'image') {
        showImage(previewUrl(item.path), item.path);
        return;
      }
      page.src = previewUrl(item.path);
      page.hidden = false;
    } catch (error) {
      if (mine !== ticket) return;
      showMessage(error.message || 'Lecture impossible');
    }
  }

  function openFile(filePath, facet) {
    const group = groupFor(filePath);
    const list = listFor(group);
    let item = list.find((entry) => entry.path === filePath);
    if (!item) {
      item = { path: filePath, facet: facet || defaultFacet(filePath) };
      list.push(item);
    } else if (facet) item.facet = facet;
    if (group === 'image') activeImage = filePath;
    else activeCode = filePath;
    activeGroup = group;
    loadFile(item);
  }

  function renderFiles(files) {
    const box = app.querySelector('[data-files]');
    const label = app.querySelector('[data-folder-label]');
    const folder = app.dataset.folder || '';
    if (!box) return;
    if (label) label.textContent = folder || 'src';
    const visible = !folder
      ? (files || []).map((file) => ({ path: file, label: file }))
      : (files || [])
        .filter((file) => file.startsWith(`${folder}/`))
        .map((file) => ({ path: file, label: file.slice(folder.length + 1) }));
    const current = activeGroup === 'image' ? activeImage : activeCode;
    if (!visible.length) {
      box.innerHTML = '<p class="project-code-empty">Aucun fichier dans ce dossier.</p>';
      return;
    }
    box.innerHTML = visible.map((file) => (
      `<button type="button" class="project-code-file${current === file.path ? ' is-selected' : ''}" data-file-path="${escapeHtml(file.path)}">` +
      `<strong>${escapeHtml(file.label)}</strong><span>${badge(file.path)}</span></button>`
    )).join('');
  }

  function closeColumn(kind, key) {
    if (kind === 'talk') {
      closeTalk(key === 'draft' ? '' : key);
      return;
    }
    const list = listFor(kind);
    const was = activeGroup === kind && (kind === 'image' ? activeImage : activeCode) === key;
    const kept = list.filter((item) => item.path !== key);
    list.splice(0, list.length, ...kept);
    if (!was) {
      if (!list.length && activeGroup === kind) closeGroup(kind);
      else paint();
      return;
    }
    if (!list.length) {
      closeGroup(kind);
      return;
    }
    const next = list[list.length - 1];
    if (kind === 'image') activeImage = next.path;
    else activeCode = next.path;
    activeGroup = kind;
    paint();
    loadFile(next);
  }

  if (bars) {
    bars.addEventListener('click', (event) => {
      const shut = event.target.closest('[data-stage-group-close]');
      if (shut) {
        closeGroup(shut.dataset.stageGroupClose);
        return;
      }
      const group = event.target.closest('[data-stage-group]');
      if (group) activateGroup(group.dataset.stageGroup);
    });
  }

  function openDebug(button) {
    const column = button.closest('[data-col-kind="talk"]');
    const key = column ? column.getAttribute('data-col-key') : (activeTalk || 'draft');
    const talkId = !key || key === 'draft' ? '' : key;
    const item = talks.find((entry) => entry.id === talkId);
    const turn = item && item.messages && item.messages[Number(button.getAttribute('data-ia-index'))];
    if (!turn || !window.ProjectPrompts) return;
    const view = ProjectPrompts.viewOf(turn, button.getAttribute('data-ia-debug'));
    ProjectPrompts.open(view.title, view.text);
  }

  if (columnsEl) {
    columnsEl.addEventListener('click', (event) => {
      if (event.target.closest('[data-ia-debug]')) return;
      const shut = event.target.closest('[data-col-close]');
      if (shut) {
        closeColumn(shut.dataset.colKind, shut.dataset.colKey);
        return;
      }
      const open = event.target.closest('[data-col-open]');
      if (open) focusColumn(open.dataset.colKind, open.dataset.colKey);
    });
  }

  if (modes) {
    modes.addEventListener('click', (event) => {
      const button = event.target.closest('[data-stage-facet]');
      const current = activeGroup === 'image' ? activeImage : activeCode;
      if (!button || !current) return;
      openFile(current, button.dataset.stageFacet);
    });
  }

  app.addEventListener('click', (event) => {
    const debug = event.target.closest('[data-ia-debug]');
    if (debug) {
      openDebug(debug);
      return;
    }
    if (event.target.closest('[data-stage-bars]')) return;
    const listed = event.target.closest('[data-file-path]');
    if (listed) {
      openFile(listed.dataset.filePath);
      return;
    }
    const linked = event.target.closest('[data-open-file]');
    if (linked) openFile(linked.dataset.openFile);
  });

  app.addEventListener('project-files', (event) => {
    renderFiles((event.detail && event.detail.files) || []);
  });

  window.ProjectStage = {
    openTalk,
    syncTalk,
    closeTalk,
    showTalk: openTalk,
    showFile: openFile,
    mode: () => (activeGroup === 'talk' ? 'talk' : activeGroup ? 'file' : 'empty'),
    file: () => (activeGroup === 'image' ? activeImage : activeGroup === 'code' ? activeCode : '')
  };
}());
