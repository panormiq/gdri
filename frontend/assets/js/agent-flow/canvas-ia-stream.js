/**
 * Panneau de raisonnement IA pendant un run du canvas.
 * Fichier : frontend/assets/js/agent-flow/canvas-ia-stream.js
 */
window.AgentIaStream = (function () {
  var dismissedFor = '';
  var bound = false;

  function byId(id) {
    return document.getElementById(id);
  }

  function bind() {
    if (bound) return;
    bound = true;
    var btn = byId('btnIaStreamClose');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var box = byId('agentIaStream');
      var runId = box ? String(box.getAttribute('data-run-id') || '') : '';
      if (runId) dismissedFor = runId;
      hide();
    });
  }

  function hide() {
    var box = byId('agentIaStream');
    if (box) box.hidden = true;
  }

  function stripStatus(text) {
    return String(text || '').replace(/Connexion au modèle…\s*/g, '').trim();
  }

  function savedOf(progress) {
    var items = (progress && progress.items) || [];
    var text = '';
    var reply = '';
    var error = '';
    var name = '';
    var running = false;
    items.forEach(function (it) {
      if (!it || it.brickId !== 'ia') return;
      if (it.name) name = it.name;
      if (it.status === 'running') running = true;
      if (it.preview && it.preview.stream) text = it.preview.stream;
      if (it.preview && it.preview.reply) reply = it.preview.reply;
      if (it.status === 'failed' && it.error) error = it.error;
    });
    return { text: text, reply: reply, error: error, name: name, running: running };
  }

  function followWrite(el, next) {
    if (!el || el.textContent === next) return;
    var follow = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    el.textContent = next;
    if (follow) el.scrollTop = el.scrollHeight;
  }

  function paint(run, progress, opts) {
    bind();
    var box = byId('agentIaStream');
    var thinkEl = byId('agentIaStreamThink');
    var answerEl = byId('agentIaStreamAnswer');
    var meta = byId('agentIaStreamMeta');
    if (!box || !thinkEl || !answerEl) return;
    var saved = savedOf(progress);
    var hasIa = !!(opts && opts.hasIa) || !!saved.name;
    if (!hasIa) return;
    var runId = run && run._id ? String(run._id) : '';
    if (runId && dismissedFor === runId) return;
    var ia = run && run.iaStream;
    var st = (run && run.status) || '';
    var active = st === 'running' || saved.running || !!(ia && ia.live);
    var thought = stripStatus(ia && ia.thinking) || stripStatus(saved.text);
    var answer = stripStatus(ia && ia.text) || String(saved.reply || '').trim();
    if (!answer && saved.error && !active) answer = saved.error;
    if (!thought && !answer && !active) {
      hide();
      return;
    }
    if (!thought) thought = active ? '…' : 'Pas de raisonnement pour ce modèle.';
    if (!answer) answer = active ? 'Connexion au modèle…' : '—';
    box.hidden = false;
    if (runId) box.setAttribute('data-run-id', runId);
    box.classList.toggle('is-failed', st === 'failed');
    box.classList.toggle('is-running', active);
    if (meta) {
      var name = (ia && ia.name) || saved.name || 'IA';
      meta.textContent = name + (active ? ' · en cours' : '');
    }
    followWrite(thinkEl, thought);
    followWrite(answerEl, answer);
  }

  function reset() {
    dismissedFor = '';
    hide();
    var thinkEl = byId('agentIaStreamThink');
    var answerEl = byId('agentIaStreamAnswer');
    var meta = byId('agentIaStreamMeta');
    var box = byId('agentIaStream');
    if (thinkEl) thinkEl.textContent = '—';
    if (answerEl) answerEl.textContent = 'Connexion au modèle…';
    if (meta) meta.textContent = '';
    if (box) {
      box.removeAttribute('data-run-id');
      box.classList.remove('is-failed', 'is-running');
    }
  }

  return { paint: paint, reset: reset };
}());
