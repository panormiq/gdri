/**
 * Le schéma de l'agent, la même fenêtre que le Run de l'éditeur.
 * Fichier : frontend/assets/js/agent-flow/eva-run.js
 */
(function (global) {
  let view = 'chat';

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function src(editor, talk, fallback) {
    const run = talk && talk.run;
    const flowId = (run && run.flowId) || fallback || '';
    if (!editor || !flowId) return '';
    const url = new URL(editor, global.location ? global.location.origin : 'http://localhost');
    url.searchParams.set('embed', '1');
    url.searchParams.set('pane', 'canvas');
    url.searchParams.set('flowId', String(flowId));
    if (run && run.runId) url.searchParams.set('runId', String(run.runId));
    return url.toString();
  }

  function html(talk, editor, fallback) {
    const address = src(editor, talk, fallback);
    if (!address) return '<p class="eva-run-empty">Evdakina n\'a pas encore analysé ce message.</p>';
    return `<iframe class="eva-run-frame" title="Schéma de l'agent" src="${escapeHtml(address)}"></iframe>`;
  }

  function sync(app) {
    if (!app) return;
    const thread = app.querySelector('[data-lobby-thread]');
    const form = app.querySelector('[data-lobby-send]');
    const panel = app.querySelector('[data-eva-run]');
    if (!thread || !panel) return;
    const talk = app.__evaTalk || null;
    const address = src(app.dataset.editor || '', talk, app.__evaFlow || '');
    const full = view === 'raisonnement';
    thread.hidden = full;
    if (form) form.hidden = full;
    panel.hidden = full ? false : !address;
    panel.classList.toggle('is-full', full);
    panel.classList.toggle('is-docked', !full && !!address);
    app.querySelectorAll('[data-eva-view]').forEach((button) => {
      const on = button.getAttribute('data-eva-view') === (full ? 'raisonnement' : 'chat');
      button.classList.toggle('is-selected', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (panel.hidden) return;
    const frame = panel.querySelector('iframe');
    if (frame && frame.getAttribute('src') === address) return;
    panel.innerHTML = html(talk, app.dataset.editor || '', app.__evaFlow || '');
  }

  function bind(app) {
    if (!app || app.dataset.evaBound) return;
    app.dataset.evaBound = '1';
    app.addEventListener('click', (event) => {
      const button = event.target.closest('[data-eva-view]');
      if (!button || !app.contains(button)) return;
      view = button.getAttribute('data-eva-view') === 'raisonnement' ? 'raisonnement' : 'chat';
      sync(app);
    });
  }

  function show(app, talk, flowId) {
    if (!app) return;
    app.__evaTalk = talk || null;
    if (flowId) app.__evaFlow = String(flowId);
    bind(app);
    sync(app);
  }

  const api = { show, html, src };
  global.EvaRun = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
