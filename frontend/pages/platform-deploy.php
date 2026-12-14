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
    'Mettre à jour l’environnement TEST (code + données). La production reste en déploiement manuel.'
);
?>

<div class="alert alert-light border small" style="margin-bottom: 1.25rem;" role="note">
    <strong>Qui peut quoi ?</strong>
    <ul style="margin: 0.5rem 0 0; padding-left: 1.2rem;">
        <li><strong>Console (ici)</strong> — rôle <code>DEV</code> ou <code>ADMIN_GDRI</code> :
            pull <code>develop</code> du CMS vers <code>gdri-dev</code> / <code>test.gdri.fr</code>,
            mise à jour des modules au choix, reset du site de test, et sync Mongo prod → test.</li>
        <li><strong>PROD</strong> — manuel uniquement (merge GitHub + <code>git pull</code> dans <code>htdocs/gdri</code>).</li>
        <?php if ($isDevOnly): ?>
        <li>Ton compte <code>DEV</code> n’a accès qu’à cette page sur la prod.</li>
        <?php endif; ?>
    </ul>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">État Git (TEST / gdri-dev)</h3>
    <pre id="deploy-git" class="small" style="background:#f6f8fa;padding:0.75rem;border-radius:6px;overflow:auto;min-height:4rem;">Chargement…</pre>
    <p id="deploy-last" class="small text-muted" style="margin-bottom:0;"></p>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Code TEST</h3>
    <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;margin-bottom:1rem;">
        <button type="button" id="btn-update-test" class="btn btn-primary">
            Mettre à jour TEST
        </button>
        <label class="small" style="display:flex;align-items:center;gap:0.35rem;">
            <input type="checkbox" id="opt-restart" checked>
            Redémarrer backend test (:3001)
        </label>
        <label class="small" style="display:flex;align-items:center;gap:0.35rem;">
            <input type="checkbox" id="opt-force">
            Force (stash temporaire des fichiers locaux non commités)
        </label>
    </div>
    <p class="small text-muted" style="margin:0;">
        Pull <code>origin/develop</code> du CMS dans <code>C:\xampp\htdocs\gdri-dev</code>.
        Les modules déjà installés ne sont pas réécrits.
        Depuis <code>test.gdri.fr</code>, le serveur test se relance tout seul.
        Coche <strong>Force</strong> seulement pour des fichiers runtime locaux.
    </p>
</div>

<div class="card" style="margin-bottom: 1.25rem; padding: 1rem 1.25rem;">
    <h3 style="margin-top: 0;">Modules TEST</h3>
    <p id="cms-version" class="small" style="margin-top:0;">Chargement des versions…</p>
    <div style="overflow:auto;">
        <table class="table table-sm" id="module-table" style="margin-bottom:0.75rem;">
            <thead>
                <tr>
                    <th></th>
                    <th>Module</th>
                    <th>Installé</th>
                    <th>develop</th>
                    <th>État</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;">
        <button type="button" id="btn-modules-refresh" class="btn btn-outline-secondary btn-sm">Actualiser les versions</button>
        <button type="button" id="btn-modules-apply" class="btn btn-primary btn-sm">Mettre à jour la sélection</button>
        <button type="button" id="btn-reset-test" class="btn btn-outline-danger btn-sm">Reset TEST</button>
    </div>
    <p class="small text-muted" style="margin:0.75rem 0 0;">
        Chaque ligne compare le dossier installé à la branche <code>develop</code> de <code>gdri-modules</code>.
        Après un reset, seuls les modules par défaut (Annuaire / contacts, IA, Prompt) sont réinstallés.
        Les comptes de <code>GDR-INNOVATION-TEST</code> restent. Les bases <code>GDR-ENTREPRISE-*</code> et la production ne sont pas touchées.
        Relance le backend test après un changement de modules.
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
  const btnTest = document.getElementById('btn-update-test');
  const btnSync = document.getElementById('btn-sync-data');
  const btnRefresh = document.getElementById('btn-modules-refresh');
  const btnApply = document.getElementById('btn-modules-apply');
  const btnReset = document.getElementById('btn-reset-test');
  const elCms = document.getElementById('cms-version');
  const moduleBody = document.querySelector('#module-table tbody');
  const optRestart = document.getElementById('opt-restart');
  const optForce = document.getElementById('opt-force');

  function authHeaders() {
    return {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    };
  }

  function setBusy(busy) {
    btnTest.disabled = busy;
    btnSync.disabled = busy;
    btnRefresh.disabled = busy;
    btnApply.disabled = busy;
    btnReset.disabled = busy;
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

  function renderCatalog(data) {
    const cms = data.cms || {};
    const behind = Number(cms.behind || 0);
    elCms.textContent = 'CMS develop : ' + (cms.head || '—')
      + ' — distant ' + (cms.remote || '—')
      + (behind > 0 ? ' — en retard de ' + behind + ' commit(s). Utilise « Mettre à jour TEST ».' : ' — à jour.');
    moduleBody.innerHTML = '';
    (data.modules || []).forEach(function (mod) {
      const tr = document.createElement('tr');
      const checked = mod.state === 'behind' || (mod.default && !mod.installed);
      tr.innerHTML = '<td><input type="checkbox" class="mod-pick" value="' + esc(mod.name) + '"' + (checked ? ' checked' : '') + '></td>'
        + '<td>' + esc(mod.displayName) + (mod.default ? ' <span class="badge badge-secondary">défaut</span>' : '') + '<br><code>' + esc(mod.name) + '</code></td>'
        + '<td>' + (mod.installed ? esc(mod.version || 'installé') : '—') + '</td>'
        + '<td>' + esc(mod.remoteVersion || '—') + '</td>'
        + '<td>' + esc(stateLabel(mod.state)) + '</td>';
      moduleBody.appendChild(tr);
    });
  }

  async function loadModules() {
    elCms.textContent = 'Lecture de develop…';
    const res = await fetch(API + '/admin/deploy/modules', { headers: authHeaders() });
    const json = await res.json();
    if (!json.success) throw new Error(json.message || 'Erreur modules');
    renderCatalog(json.data || {});
  }

  function renderStatus(data) {
    const git = data.git || {};
    elGit.textContent = [
      'Dossier : ' + (git.projectRoot || '—'),
      'Branche : ' + (git.branch || '—'),
      'HEAD    : ' + (git.head || '—'),
      'Upstream: ' + (git.upstream || '—'),
      '',
      git.status || ''
    ].join('\n');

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
      const json = await res.json();
      if (!json.success) throw new Error(json.message || 'Erreur status');
      renderStatus(json.data || {});
    } catch (e) {
      elGit.textContent = 'Erreur: ' + e.message;
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function waitForTestServer(prefix) {
    elLog.textContent = (prefix || '') + '\nRedémarrage du serveur test… reconnexion automatique.\n';
    const started = Date.now();
    let sawDown = false;
    while (Date.now() - started < 90000) {
      await sleep(2000);
      try {
        const res = await fetch(API + '/admin/deploy/status', { headers: authHeaders() });
        const json = await res.json();
        if (json.success && (sawDown || Date.now() - started > 12000)) {
          renderStatus(json.data || {});
          elLog.textContent += '\nServeur test relancé.\n';
          setBusy(false);
          return;
        }
      } catch (e) {
        sawDown = true;
        elLog.textContent += '.';
      }
    }
    elLog.textContent += '\nLe serveur test ne répond pas encore. Recharge la page dans un moment.\n';
    setBusy(false);
  }

  btnTest.addEventListener('click', async function () {
    if (!confirm('Lancer la mise à jour TEST (git pull develop dans gdri-dev) ?')) return;
    setBusy(true);
    elLog.textContent = 'Lancement mise à jour code TEST…\n';
    const restart = !!optRestart.checked;
    try {
      const res = await fetch(API + '/admin/deploy/update-test', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          restartBackend: restart,
          force: !!optForce.checked
        })
      });
      const json = await res.json();
      const log = (json.data && json.data.log) ? json.data.log : (json.message || '');
      elLog.textContent = log;
      if (json.selfRestart) {
        await waitForTestServer(log);
        return;
      }
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      if (restart) {
        await waitForTestServer(elLog.textContent + '\nConnexion coupée pendant le redémarrage.');
        return;
      }
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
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

  btnApply.addEventListener('click', async function () {
    const names = Array.from(document.querySelectorAll('.mod-pick:checked')).map(function (el) { return el.value; });
    if (!names.length) {
      alert('Coche au moins un module.');
      return;
    }
    if (!confirm('Mettre à jour uniquement : ' + names.join(', ') + ' ?')) return;
    setBusy(true);
    elLog.textContent = 'Mise à jour des modules…\n';
    try {
      const res = await fetch(API + '/admin/deploy/modules/apply', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ names: names })
      });
      const json = await res.json();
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
      const json = await res.json();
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
      const json = await res.json();
      elLog.textContent = (json.data && json.data.log) ? json.data.log : (json.message || '');
      if (!json.success) alert(json.message || 'Échec');
    } catch (e) {
      elLog.textContent += '\nErreur: ' + e.message;
      alert(e.message);
    }
    await loadStatus();
  });

  loadStatus();
  loadModules().catch(function (e) { elCms.textContent = 'Erreur: ' + e.message; });
  setInterval(function () {
    // Poll léger si une op est en cours
    if (btnTest.disabled) loadStatus();
  }, 4000);
})();
</script>

<?php
renderConsolePageClose();
require_once __DIR__ . '/../includes/footer.php';
