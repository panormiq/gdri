<?php
/**
 * Console plateforme — Déploiement TEST + sync données.
 * ADMIN_GDRI ou DEV. Pas de mise à jour PROD (manuel uniquement).
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requireDeployConsoleAccess();

$page_title = 'Déploiement';
$api_base_url = getApiBaseUrl();
$isDevOnly = canAccessDeployConsoleOnly();
require_once __DIR__ . '/../includes/header.php';
renderConsolePageOpen(
    'Déploiement',
    'Serveur TEST, serveur de modules, modules au choix, et données de test. La production reste en déploiement manuel.'
);
?>

<style>
  .deploy-server-row {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: center;
    justify-content: space-between;
  }
  .deploy-server-state {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    font-size: 1.05rem;
  }
  .deploy-dot {
    width: 0.85rem;
    height: 0.85rem;
    border-radius: 50%;
    background: #9ca3af;
    box-shadow: 0 0 0 3px rgba(156, 163, 175, 0.2);
  }
  .deploy-dot.is-on {
    background: #16a34a;
    box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.18);
  }
  .deploy-dot.is-off {
    background: #9ca3af;
    box-shadow: 0 0 0 3px rgba(156, 163, 175, 0.2);
  }
  .deploy-dot.is-error {
    background: #dc2626;
    box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.16);
  }
  .deploy-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    align-items: center;
  }
  .deploy-mod-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .deploy-mod-actions .btn {
    white-space: nowrap;
  }
</style>

<div class="alert alert-light border small" style="margin-bottom: 1.25rem;" role="note">
    <strong>Qui peut quoi ?</strong>
    <ul style="margin: 0.5rem 0 0; padding-left: 1.2rem;">
        <li><strong>Console (ici)</strong> — rôle <code>DEV</code> ou <code>ADMIN_GDRI</code> :
            allumer ou éteindre le serveur TEST et le serveur de modules, mettre à jour le CMS, installer ou mettre à jour un module,
            reset du site de test, et sync Mongo prod → test.</li>
        <li><strong>PROD</strong> — manuel uniquement (merge GitHub + <code>git pull</code> dans <code>htdocs/gdri</code>).</li>
        <?php if ($isDevOnly): ?>
        <li>Ton compte <code>DEV</code> n’a accès qu’à cette page sur la prod.</li>
        <?php endif; ?>
    </ul>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Serveur TEST</h3>
    <div class="deploy-server-row" style="margin-bottom: 1rem;">
        <div>
            <div class="deploy-server-state">
                <span id="server-dot" class="deploy-dot" aria-hidden="true"></span>
                <strong id="server-state">Lecture…</strong>
            </div>
            <p class="small text-muted" style="margin: 0.35rem 0 0;">
                <code>test.gdri.fr</code> · backend port <code>3001</code> · dossier <code>gdri-dev</code>
            </p>
            <p id="server-detail" class="small text-muted" style="margin: 0.25rem 0 0;"></p>
        </div>
        <div class="deploy-actions">
            <button type="button" id="btn-server-toggle" class="btn btn-primary">Allumer</button>
            <button type="button" id="btn-update-test" class="btn btn-secondary">Mettre à jour</button>
        </div>
    </div>
    <label class="small" style="display:flex;align-items:center;gap:0.35rem;margin-bottom:0.75rem;">
        <input type="checkbox" id="opt-force">
        Force (stash temporaire des fichiers locaux non commités)
    </label>
    <pre id="deploy-git" class="small" style="background:#f6f8fa;padding:0.75rem;border-radius:6px;overflow:auto;min-height:4rem;">Chargement…</pre>
    <p id="deploy-last" class="small text-muted" style="margin-bottom:0;"></p>
    <p class="small text-muted" style="margin:0.6rem 0 0;">
        <strong>Mettre à jour</strong> fait le pull <code>origin/develop</code> du CMS, puis relance le serveur TEST (port 3001) s’il est allumé.
        Les modules déjà installés se mettent à jour un par un dans la liste ci-dessous.
    </p>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Serveur de modules</h3>
    <div class="deploy-server-row" style="margin-bottom: 1rem;">
        <div>
            <div class="deploy-server-state">
                <span id="module-server-dot" class="deploy-dot" aria-hidden="true"></span>
                <strong id="module-server-state">Lecture…</strong>
            </div>
            <p class="small text-muted" style="margin: 0.35rem 0 0;">
                licences et téléchargement · port <code>3002</code> · dossier <code>module-server</code>
            </p>
            <p id="module-server-detail" class="small text-muted" style="margin: 0.25rem 0 0;"></p>
        </div>
        <div class="deploy-actions">
            <button type="button" id="btn-module-server-toggle" class="btn btn-primary">Allumer</button>
            <button type="button" id="btn-module-server-update" class="btn btn-secondary">Mettre à jour</button>
        </div>
    </div>
    <p class="small text-muted" style="margin:0;">
        <strong>Mettre à jour</strong> installe les dépendances du serveur de modules, puis le relance.
        Le code de ce serveur arrive avec le pull CMS du bloc <strong>Serveur TEST</strong>.
    </p>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Modules TEST</h3>
    <p id="cms-version" class="small" style="margin-top:0;">Chargement des versions…</p>
    <div id="missing-modules" class="alert alert-warning small" style="display:none;margin-bottom:0.75rem;"></div>
    <div style="overflow:auto;">
        <table class="table table-sm" id="module-table" style="margin-bottom:0.75rem;">
            <thead>
                <tr>
                    <th>Module</th>
                    <th>Installé</th>
                    <th>develop</th>
                    <th>Fichiers</th>
                    <th>Serveur</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>
    </div>
    <div class="deploy-actions">
        <button type="button" id="btn-modules-refresh" class="btn btn-outline-secondary btn-sm">Actualiser les versions</button>
        <button type="button" id="btn-reset-test" class="btn btn-outline-danger btn-sm">Reset TEST</button>
    </div>
    <p class="small text-muted" style="margin:0.75rem 0 0;">
        Un module installé et sous licence est chargé automatiquement, au démarrage comme après installation.
        <strong>Installer</strong> / <strong>Mettre à jour</strong> télécharge ce module depuis le serveur de modules, seulement si la licence l’autorise.
        <strong>Charger</strong> n’apparaît que si le chargement a échoué.
        Après un reset, seuls les modules par défaut (Annuaire / contacts, IA, Prompt) sont réinstallés.
        Les comptes de <code>GDR-INNOVATION-TEST</code> restent. Les bases <code>GDR-ENTREPRISE-*</code> et la production ne sont pas touchées.
    </p>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Données TEST</h3>
    <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;margin-bottom:1rem;">
        <button type="button" id="btn-sync-data" class="btn btn-secondary">
            Synchroniser données prod → test
        </button>
    </div>
    <p class="small text-muted" style="margin:0;">
        Clone <code>GDR-INNOVATION</code> → <code>GDR-INNOVATION-TEST</code> (écrase la base test plateforme).
        Les bases entreprise <code>GDR-ENTREPRISE-*</code> restent partagées — ne pas faire de tests destructifs dessus.
    </p>
</div>

<div class="card" id="deploy-error-card" style="display:none;margin-bottom: 1.25rem; padding: 1rem 1.25rem; border-color:#dc2626;">
    <div class="deploy-server-row" style="margin-bottom: 0.75rem;">
        <h3 style="margin: 0;">Erreur</h3>
        <button type="button" id="btn-copy-error" class="btn btn-outline-danger btn-sm">Copier l’erreur</button>
    </div>
    <pre id="deploy-error" class="small" style="background:#fef2f2;color:#7f1d1d;padding:0.75rem;border-radius:6px;overflow:auto;min-height:4rem;white-space:pre-wrap;margin:0;"></pre>
</div>

<div class="card" style="padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Journal</h3>
    <pre id="deploy-log" class="small" style="background:#0d1117;color:#e6edf3;padding:0.75rem;border-radius:6px;overflow:auto;min-height:10rem;max-height:24rem;white-space:pre-wrap;"></pre>
</div>

<script>
(function () {
  const API = <?= json_encode(rtrim($api_base_url, '/'), JSON_UNESCAPED_SLASHES) ?>;
  const token = <?= json_encode($_SESSION['jwt_token'] ?? '', JSON_UNESCAPED_UNICODE) ?>;

  const elGit = document.getElementById('deploy-git');
  const elLast = document.getElementById('deploy-last');
  const elLog = document.getElementById('deploy-log');
  const elServerState = document.getElementById('server-state');
  const elServerDot = document.getElementById('server-dot');
  const elServerDetail = document.getElementById('server-detail');
  const elErrorCard = document.getElementById('deploy-error-card');
  const elError = document.getElementById('deploy-error');
  const btnCopyError = document.getElementById('btn-copy-error');
  const btnToggle = document.getElementById('btn-server-toggle');
  const btnTest = document.getElementById('btn-update-test');
  const elModuleServerState = document.getElementById('module-server-state');
  const elModuleServerDot = document.getElementById('module-server-dot');
  const elModuleServerDetail = document.getElementById('module-server-detail');
  const btnModuleToggle = document.getElementById('btn-module-server-toggle');
  const btnModuleUpdate = document.getElementById('btn-module-server-update');
  const btnSync = document.getElementById('btn-sync-data');
  const btnRefresh = document.getElementById('btn-modules-refresh');
  const btnReset = document.getElementById('btn-reset-test');
  const elCms = document.getElementById('cms-version');
  const elMissing = document.getElementById('missing-modules');
  const moduleBody = document.querySelector('#module-table tbody');
  const optForce = document.getElementById('opt-force');

  let serverRunning = false;
  let moduleServerRunning = false;
  let busy = false;
  let lastError = '';
  let lastGit = '';

  function authHeaders() {
    return {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    };
  }

  async function readApiJson(res) {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (err) {
      const compact = String(text || '').replace(/\s+/g, ' ').trim();
      const snippet = compact.slice(0, 280);
      if (res.status === 404 || /Cannot (GET|POST)/i.test(compact)) {
        throw new Error('HTTP ' + res.status + ' — le backend TEST n’a pas encore cette commande. Relance le serveur TEST depuis gdri-dev (port 3001), puis réessaie.'
          + (snippet ? '\nRéponse: ' + snippet : ''));
      }
      if (res.status === 503 || compact.charAt(0) === '<') {
        throw new Error('HTTP ' + res.status + ' — le backend TEST ne répond pas (page Apache au lieu de l’API). Vérifie le port 3001.'
          + (snippet ? '\nRéponse: ' + snippet : ''));
      }
      throw new Error('HTTP ' + res.status + ' — réponse illisible du serveur.'
        + (snippet ? '\nRéponse: ' + snippet : ''));
    }
  }

  function setDot(el, state) {
    el.classList.toggle('is-on', state === 'ok');
    el.classList.toggle('is-off', state === 'off' || state === 'pending');
    el.classList.toggle('is-error', state === 'error');
  }

  function showError(message) {
    lastError = [
      'Date: ' + new Date().toISOString(),
      'API: ' + API,
      lastGit ? ('Git:\n' + lastGit) : '',
      '',
      String(message || 'Erreur inconnue')
    ].filter(Boolean).join('\n');
    elError.textContent = lastError;
    elErrorCard.style.display = '';
  }

  function clearError() {
    lastError = '';
    elError.textContent = '';
    elErrorCard.style.display = 'none';
  }

  async function copyError() {
    const text = lastError || elError.textContent || elLog.textContent || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      btnCopyError.textContent = 'Copié';
      setTimeout(function () { btnCopyError.textContent = 'Copier l’erreur'; }, 1500);
    } catch (e) {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      btnCopyError.textContent = 'Copié';
      setTimeout(function () { btnCopyError.textContent = 'Copier l’erreur'; }, 1500);
    }
  }

  function setBusy(nextBusy) {
    busy = !!nextBusy;
    btnToggle.disabled = busy;
    btnTest.disabled = busy;
    btnModuleToggle.disabled = busy;
    btnModuleUpdate.disabled = busy;
    btnSync.disabled = busy;
    btnRefresh.disabled = busy;
    btnReset.disabled = busy;
    moduleBody.querySelectorAll('button').forEach(function (btn) {
      btn.disabled = busy || btn.getAttribute('data-locked') === '1';
    });
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function stateLabel(state) {
    if (state === 'current') return 'à jour';
    if (state === 'behind') return 'mise à jour disponible';
    if (state === 'absent') return 'non installé';
    return state || '—';
  }

  function loadedLabel(mod) {
    if (!serverRunning) return 'serveur éteint';
    if (!mod.installed) return '—';
    return mod.loaded ? 'chargé' : 'erreur de chargement';
  }

  function renderServer(server) {
    const failed = !!(server && server.error);
    serverRunning = !failed && !!(server && server.running);
    const missing = (server && server.missingModules) || [];
    if (elMissing) {
      if (missing.length) {
        elMissing.style.display = '';
        elMissing.textContent = 'Modules à installer : ' + missing.join(', ')
          + '. Le serveur peut démarrer sans eux, mais ces fonctions restent indisponibles tant qu’ils ne sont pas installés.';
      } else {
        elMissing.style.display = 'none';
        elMissing.textContent = '';
      }
    }
    if (failed) {
      setDot(elServerDot, 'error');
      elServerState.textContent = 'Erreur';
      elServerDetail.textContent = server.message || 'Impossible de lire l’état du serveur TEST.';
    } else if (serverRunning) {
      setDot(elServerDot, 'ok');
      elServerState.textContent = 'Allumé';
      elServerDetail.textContent = missing.length
        ? ('Modules manquants : ' + missing.join(', ') + '. Installe-les dans la liste ci-dessous.')
        : '';
    } else {
      setDot(elServerDot, 'off');
      elServerState.textContent = 'Éteint';
      elServerDetail.textContent = '';
    }
    btnToggle.textContent = serverRunning ? 'Éteindre' : 'Allumer';
    btnToggle.className = serverRunning ? 'btn btn-outline-danger' : 'btn btn-primary';
  }

  function renderModuleServer(server) {
    const failed = !!(server && server.error);
    moduleServerRunning = !failed && !!(server && server.running);
    const catalogCount = Number((server && server.modules) || 0);
    const catalogOk = moduleServerRunning && catalogCount > 0;
    if (failed || (moduleServerRunning && !catalogOk)) {
      setDot(elModuleServerDot, 'error');
      elModuleServerState.textContent = 'Erreur';
    } else if (moduleServerRunning) {
      setDot(elModuleServerDot, 'ok');
      elModuleServerState.textContent = 'Allumé';
    } else {
      setDot(elModuleServerDot, 'off');
      elModuleServerState.textContent = 'Éteint';
    }
    btnModuleToggle.textContent = moduleServerRunning ? 'Éteindre' : 'Allumer';
    btnModuleToggle.className = moduleServerRunning ? 'btn btn-outline-danger' : 'btn btn-primary';
    if (failed) {
      elModuleServerDetail.textContent = server.message || 'Impossible de lire l’état du serveur de modules.';
    } else if (moduleServerRunning && !catalogOk) {
      elModuleServerDetail.textContent = 'Le serveur répond, mais le catalogue est vide. Vérifie module-server\\.env.';
    } else if (moduleServerRunning) {
      elModuleServerDetail.textContent = catalogCount + ' module(s) dans le catalogue'
        + (server.source ? ' · ' + server.source : '');
    } else {
      elModuleServerDetail.textContent = 'Le catalogue et les téléchargements sont indisponibles.';
    }
  }

  function renderCatalog(data) {
    const cms = data.cms || {};
    const behind = Number(cms.behind || 0);
    if (data.server) renderServer(data.server);
    elCms.textContent = 'CMS develop : ' + (cms.head || '—')
      + ' — distant ' + (cms.remote || '—')
      + (behind > 0 ? ' — en retard de ' + behind + ' commit(s). Utilise « Mettre à jour » dans le bloc serveur.' : ' — à jour.');
    moduleBody.innerHTML = '';
    (data.modules || []).forEach(function (mod) {
      const tr = document.createElement('tr');
      const canRetryLoad = serverRunning && mod.installed && !mod.loaded;
      tr.innerHTML = '<td>' + esc(mod.displayName) + (mod.default ? ' <span class="badge badge-secondary">défaut</span>' : '') + '<br><code>' + esc(mod.name) + '</code></td>'
        + '<td>' + (mod.installed ? esc(mod.version || 'installé') : '—') + '</td>'
        + '<td>' + esc(mod.remoteVersion || '—') + '</td>'
        + '<td>' + esc(stateLabel(mod.state)) + (mod.licensed === false ? ' · sans licence' : '') + '</td>'
        + '<td>' + esc(loadedLabel(mod)) + '</td>'
        + '<td><div class="deploy-mod-actions">'
        + '<button type="button" class="btn btn-primary btn-sm btn-mod-update" data-name="' + esc(mod.name) + '"'
        + (mod.licensed === false ? ' data-locked="1" disabled' : '') + '>' + (mod.installed ? 'Mettre à jour' : 'Installer') + '</button>'
        + (canRetryLoad
          ? '<button type="button" class="btn btn-outline-secondary btn-sm btn-mod-load" data-name="' + esc(mod.name) + '">Charger</button>'
          : '')
        + '</div></td>';
      moduleBody.appendChild(tr);
    });
    if (busy) setBusy(true);
  }

  async function loadModules() {
    elCms.textContent = 'Lecture de develop…';
    const res = await fetch(API + '/admin/deploy/modules', { headers: authHeaders() });
    const json = await readApiJson(res);
    if (!json.success) throw new Error(json.message || 'Erreur modules');
    renderCatalog(json.data || {});
  }

  function renderStatus(data) {
    const git = data.git || {};
    lastGit = [
      'Dossier : ' + (git.projectRoot || '—'),
      'Branche : ' + (git.branch || '—'),
      'HEAD    : ' + (git.head || '—'),
      'Upstream: ' + (git.upstream || '—'),
      '',
      git.status || ''
    ].join('\n');
    elGit.textContent = lastGit;
    if (data.server) renderServer(data.server);
    else {
      const message = 'Le backend TEST n’envoie pas l’état du serveur. Le Node du port 3001 n’est probablement pas celui de gdri-dev.';
      renderServer({ error: true, message: message });
      showError(message);
    }
    if (data.moduleServer) renderModuleServer(data.moduleServer);
    else {
      const message = 'Le backend TEST n’envoie pas encore l’état du serveur de modules. Relance-le depuis gdri-dev (port 3001).';
      renderModuleServer({ error: true, message: message });
      showError(message);
    }
    if (data.server && data.moduleServer) clearError();

    const d = data.deploy || {};
    if (d.running) {
      elLast.textContent = 'Opération en cours… (' + (d.action || '') + ') depuis ' + (d.startedAt || '');
      setBusy(true);
    } else if (d.finishedAt) {
      elLast.textContent = 'Dernier run : ' + (d.action || '') + ' — code ' + d.exitCode + ' — ' + d.finishedAt
        + (d.triggeredBy && d.triggeredBy.email ? ' — par ' + d.triggeredBy.email : '');
      setBusy(false);
    } else {
      elLast.textContent = 'Aucune opération console pour le moment.';
      setBusy(false);
    }
    if (d.log) elLog.textContent = d.log;
  }

  async function loadStatus() {
    try {
      const res = await fetch(API + '/admin/deploy/status', { headers: authHeaders() });
      const json = await readApiJson(res);
      if (!json.success) throw new Error(json.message || 'Erreur status');
      renderStatus(json.data || {});
    } catch (e) {
      elGit.textContent = 'Erreur: ' + e.message;
      renderServer({ error: true, message: e.message });
      renderModuleServer({ error: true, message: e.message });
      showError(e.message);
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function waitForTestServer(prefix, expectRunning) {
    const wantOn = expectRunning !== false;
    elLog.textContent = (prefix || '') + (wantOn
      ? '\nAttente du serveur test… reconnexion automatique.\n'
      : '\nArrêt du serveur test…\n');
    const started = Date.now();
    let sawDown = false;
    while (Date.now() - started < 90000) {
      await sleep(2000);
      try {
        const res = await fetch(API + '/admin/deploy/server', { headers: authHeaders() });
        const json = await readApiJson(res);
        if (json.success) {
          const running = !!(json.data && json.data.running);
          renderServer(json.data || {});
          if (wantOn && running && (sawDown || Date.now() - started > 4000)) {
            elLog.textContent += '\nServeur test allumé.\n';
            setBusy(false);
            return true;
          }
          if (!wantOn && !running) {
            elLog.textContent += '\nServeur test éteint.\n';
            setBusy(false);
            return true;
          }
        }
      } catch (e) {
        sawDown = true;
        elLog.textContent += '.';
        if (!wantOn && Date.now() - started > 3000) {
          renderServer({ running: false });
          elLog.textContent += '\nServeur test éteint.\n';
          setBusy(false);
          return true;
        }
      }
    }
    elLog.textContent += wantOn
      ? '\nLe serveur test ne répond pas encore. Recharge la page dans un moment.\n'
      : '\nLe serveur test répond encore. Recharge la page dans un moment.\n';
    setBusy(false);
    return false;
  }

  btnToggle.addEventListener('click', async function () {
    const turnOn = !serverRunning;
    if (!confirm(turnOn ? 'Allumer le serveur TEST (port 3001) ?' : 'Éteindre le serveur TEST (port 3001) ?')) return;
    setBusy(true);
    elLog.textContent = turnOn ? 'Allumage du serveur TEST…\n' : 'Arrêt du serveur TEST…\n';
    try {
      const res = await fetch(API + (turnOn ? '/admin/deploy/server/start' : '/admin/deploy/server/stop'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({})
      });
      const json = await readApiJson(res);
      elLog.textContent = (json.data && json.data.deploy && json.data.deploy.log)
        ? json.data.deploy.log
        : (json.message || '');
      if (json.selfStop) {
        await waitForTestServer(elLog.textContent, false);
        try { await loadModules(); } catch (e) { /* serveur éteint */ }
        return;
      }
      if (!json.success) alert(json.message || 'Échec');
      else renderServer({ running: turnOn });
    } catch (e) {
      if (!turnOn) {
        await waitForTestServer(elLog.textContent + '\nConnexion coupée pendant l’arrêt.', false);
        return;
      }
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
    await loadStatus();
  });

  btnModuleToggle.addEventListener('click', async function () {
    const turnOn = !moduleServerRunning;
    if (!confirm(turnOn ? 'Allumer le serveur de modules (port 3002) ?' : 'Éteindre le serveur de modules (port 3002) ?')) return;
    setBusy(true);
    elLog.textContent = turnOn ? 'Allumage du serveur de modules…\n' : 'Arrêt du serveur de modules…\n';
    try {
      const res = await fetch(API + (turnOn ? '/admin/deploy/module-server/start' : '/admin/deploy/module-server/stop'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({})
      });
      const json = await readApiJson(res);
      elLog.textContent = (json.data && json.data.deploy && json.data.deploy.log)
        ? json.data.deploy.log
        : (json.message || '');
      if (!json.success) {
        renderModuleServer({ error: true, message: json.message || 'Échec' });
        alert(json.message || 'Échec');
        setBusy(false);
        return;
      }
      renderModuleServer({ running: turnOn, modules: json.data && json.data.modules, source: json.data && json.data.source });
    } catch (e) {
      renderModuleServer({ error: true, message: e.message });
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
      setBusy(false);
      return;
    }
    await loadStatus();
  });

  btnModuleUpdate.addEventListener('click', async function () {
    if (!confirm('Mettre à jour et relancer le serveur de modules (port 3002) ?')) return;
    setBusy(true);
    elLog.textContent = 'Mise à jour du serveur de modules…\n';
    try {
      const res = await fetch(API + '/admin/deploy/module-server/update', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({})
      });
      const json = await readApiJson(res);
      elLog.textContent = (json.data && json.data.deploy && json.data.deploy.log)
        ? json.data.deploy.log
        : (json.message || '');
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    await loadStatus();
  });

  btnTest.addEventListener('click', async function () {
    if (!confirm('Mettre à jour le CMS TEST (git pull develop dans gdri-dev) ?')) return;
    setBusy(true);
    elLog.textContent = 'Lancement mise à jour code TEST…\n';
    const restart = serverRunning;
    try {
      const res = await fetch(API + '/admin/deploy/update-test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          restartBackend: restart,
          force: !!optForce.checked
        })
      });
      const json = await readApiJson(res);
      const log = (json.data && json.data.log) ? json.data.log : (json.message || '');
      elLog.textContent = log;
      if (json.selfRestart) {
        await waitForTestServer(log, true);
        try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
        return;
      }
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      if (restart) {
        await waitForTestServer(elLog.textContent + '\nConnexion coupée pendant le redémarrage.', true);
        try { await loadModules(); } catch (err) { elCms.textContent = 'Erreur: ' + err.message; }
        return;
      }
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
    await loadStatus();
  });

  btnRefresh.addEventListener('click', async function () {
    setBusy(true);
    try {
      await loadModules();
    } catch (e) {
      elCms.textContent = 'Erreur: ' + e.message;
    }
    setBusy(false);
  });

  moduleBody.addEventListener('click', async function (event) {
    const updateBtn = event.target.closest('.btn-mod-update');
    const loadBtn = event.target.closest('.btn-mod-load');
    if (!updateBtn && !loadBtn) return;
    const name = (updateBtn || loadBtn).getAttribute('data-name');
    if (!name) return;

    if (updateBtn) {
      if (!confirm('Mettre à jour uniquement le module « ' + name + ' » ?')) return;
      setBusy(true);
      elLog.textContent = 'Mise à jour du module ' + name + '…\n';
      try {
        const res = await fetch(API + '/admin/deploy/modules/apply', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ names: [name] })
        });
        const json = await readApiJson(res);
        elLog.textContent = (json.data && json.data.log) ? json.data.log : (json.message || '');
        if (json.selfRestart) {
          await waitForTestServer(elLog.textContent, true);
          try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
          await loadStatus();
          return;
        }
        if (!json.success) alert(json.message || 'Échec');
      } catch (e) {
        elLog.textContent += '\nErreur: ' + e.message;
        alert(e.message);
      }
      try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
      await loadStatus();
      return;
    }

    if (!serverRunning) {
      alert('Allume le serveur TEST avant de charger un module.');
      return;
    }
    if (!confirm('Charger le module « ' + name + ' » sur le serveur TEST ?')) return;
    setBusy(true);
    elLog.textContent = 'Chargement du module ' + name + '…\n';
    try {
      const res = await fetch(API + '/admin/deploy/modules/load', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: name })
      });
      const json = await readApiJson(res);
      elLog.textContent = json.message || '';
      if (json.selfRestart) {
        await waitForTestServer(elLog.textContent, true);
        try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
        return;
      }
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      await waitForTestServer(elLog.textContent + '\nConnexion coupée pendant le chargement.', true);
      try { await loadModules(); } catch (err) { elCms.textContent = 'Erreur: ' + err.message; }
      return;
    }
    try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
    await loadStatus();
  });

  btnReset.addEventListener('click', async function () {
    const ok = confirm('Reset du site de test ?\n\nLes modules installés sont retirés.\nAnnuaire, IA et Prompt sont réinstallés depuis develop.\nGDR-INNOVATION-TEST est vidée, sauf les utilisateurs.\nLa production et les bases entreprise ne sont pas touchées.');
    if (!ok) return;
    setBusy(true);
    elLog.textContent = 'Reset TEST…\n';
    try {
      const res = await fetch(API + '/admin/deploy/reset-test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ confirm: 'RESET-TEST' })
      });
      const json = await readApiJson(res);
      elLog.textContent = (json.data && json.data.log) ? json.data.log : (json.message || '');
      if (!json.success) alert(json.message || 'Échec');
      else alert(json.message || 'Terminé');
    } catch (e) {
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    try { await loadModules(); } catch (e) { elCms.textContent = 'Erreur: ' + e.message; }
    await loadStatus();
  });

  btnSync.addEventListener('click', async function () {
    if (!confirm('Écraser GDR-INNOVATION-TEST avec une copie de GDR-INNOVATION (prod) ?')) return;
    setBusy(true);
    elLog.textContent = 'Synchronisation données prod → test…\n';
    try {
      const res = await fetch(API + '/admin/deploy/sync-test-data', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ drop: true })
      });
      const json = await readApiJson(res);
      elLog.textContent = (json.data && json.data.log) ? json.data.log : (json.message || '');
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    await loadStatus();
  });

  btnCopyError.addEventListener('click', copyError);

  loadStatus();
  loadModules().catch(function (e) {
    elCms.textContent = 'Erreur: ' + e.message;
    showError(e.message);
  });
  setInterval(function () {
    if (busy) loadStatus();
  }, 4000);
})();
</script>

<?php
renderConsolePageClose();
require_once __DIR__ . '/../includes/footer.php';
