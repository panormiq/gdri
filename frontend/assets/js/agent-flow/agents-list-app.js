/**
 * Liste / cartes agents (liste unique).
 * Config via window.AGENTS_LIST_APP
 */
(function() {
  var cfg = window.AGENTS_LIST_APP || {};
  var API = (cfg.apiBase || '').replace(/\/$/, '') + '/agent-flows';
  var JWT = cfg.jwt || '';
  var mode = cfg.mode || null; // optional filter automatic | assisted | null
  var editorBase = cfg.editorBase || '#';
  var reviewBase = cfg.reviewBase || 'pages/agent-human-review.php';
  var runPage = cfg.runPageUrl || 'pages/agent-run.php';
  var canManage = !!cfg.canManage;
  var showInbox = !!cfg.showInbox;
  var showLiveRuns = cfg.showLiveRuns !== false;
  var livePollTimer = null;

  function headers() {
    return { Authorization: 'Bearer ' + JWT, 'Content-Type': 'application/json' };
  }

  function parseJson(res) {
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.indexOf('application/json') === -1) {
      return res.text().then(function() {
        throw new Error('Réponse non-JSON (status ' + res.status + ')');
      });
    }
    return res.json();
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function triggerLabel(flow) {
    var list = Array.isArray(flow.triggers) && flow.triggers.length
      ? flow.triggers
      : (flow.trigger ? [flow.trigger] : []);
    var labels = [];
    var seen = {};
    function add(lab) {
      if (!lab || seen[lab]) return;
      seen[lab] = true;
      labels.push(lab);
    }
    list.forEach(function(t) {
      if (!t) return;
      if (t.brickId === 'trigger') {
        var m = (t.config && t.config.mode) || 'button';
        if (m === 'chat' || m === 'message') add('Message du chat');
        else if (m === 'cron') add('Planifié');
        else if (m === 'webhook' || m === 'http') add('Webhook');
        else if (m === 'block' || m === 'select' || m === 'import') add('Bloc');
        else if (m === 'open' || m === 'load' || m === 'mount' || m === 'appear') add('Ouverture');
        else add('Manuel');
        return;
      }
      if (t.brickId === 'cron-trigger') add('Planifié');
      else if (t.brickId === 'manual-trigger') add('Manuel');
      else if (t.brickId === 'mail-in') add('Mail entrant');
      else if (t.brickId === 'facebook') add('Facebook');
      else add(t.brickId || '');
    });
    return labels.join(' + ') || '—';
  }

  function modeBadge(flow) {
    var m = flow.effectiveInteractionMode || flow.derivedInteractionMode || 'automatic';
    if (m === 'assisted') {
      return '<span class="agent-card-badge is-assisted">Validation humaine</span>';
    }
    return '<span class="agent-card-badge">Automatique</span>';
  }

  function staleBadge(flow) {
    if (!flow || !flow.staleCollections) return '';
    return '<span class="agent-card-badge is-stale">Liste à actualiser</span>';
  }

  function templateBadge(flow) {
    var tid = String((flow && flow.templateId) || '');
    if (tid === 'agent-hook') return '<span class="agent-card-badge">Hook · sous-action</span>';
    if (tid === 'agent-design-page-web') return '<span class="agent-card-badge">Design · sous-agent</span>';
    if (tid === 'agent-mail') return '<span class="agent-card-badge">Mail</span>';
    if (tid === 'agent-facebook') return '<span class="agent-card-badge">Facebook</span>';
    if (tid === 'agent-assisted-doc') return '<span class="agent-card-badge">Validation</span>';
    if (tid === 'agent-mail-invoices') return '<span class="agent-card-badge">Factures</span>';
    if (tid === 'agent-app-crud') return '<span class="agent-card-badge">CRUD</span>';
    return '';
  }

  function coverHtml(flow) {
    if (flow.imageUrl) {
      return '<div class="agent-card-cover"><img src="' + esc(flow.imageUrl) + '" alt="">' + modeBadge(flow) + templateBadge(flow) + staleBadge(flow) + '</div>';
    }
    return '<div class="agent-card-cover">' + modeBadge(flow) + templateBadge(flow) + staleBadge(flow) + '</div>';
  }

  function editorHref(flowId) {
    var base = editorBase || '#';
    var sep = base.indexOf('?') >= 0 ? '&' : '?';
    return base + sep + 'flowId=' + encodeURIComponent(flowId || '');
  }

  function cardHtml(flow) {
    var id = flow._id || '';
    var enabled = flow.enabled !== false;
    var manageThis = canManage && (flow.canManage !== false);
    if (flow.system && !cfg.isGdriAdmin) manageThis = false;
    var runLabel = (flow.app && flow.app.buttonLabel) ? flow.app.buttonLabel : 'Lancer';
    var hasOpen = flowHasOpenTrigger(flow);
    var hasBtn = flowHasButtonTrigger(flow);
    var actions = '';
    if (hasBtn || !hasOpen) {
      actions += '<button type="button" class="btn btn-success btn-sm agent-run" data-id="' + esc(id) + '" data-open="">' +
        esc(runLabel) + '</button>';
    }
    if (hasOpen) {
      actions += (actions ? ' ' : '') +
        '<button type="button" class="btn btn-outline btn-sm agent-run" data-id="' + esc(id) + '" data-open="app">Lancer l’app</button>';
    }
    if (manageThis) {
      actions =
        '<a class="btn btn-outline btn-sm" href="' + esc(editorHref(id)) + '">Éditer</a> ' +
        actions +
        ' <button type="button" class="btn btn-outline btn-sm btn-danger agent-del" data-id="' + esc(id) + '">Suppr.</button>';
    }
    return (
      '<article class="agent-card' + (flow.staleCollections ? ' is-stale' : '') + '" data-id="' + esc(id) + '">' +
      coverHtml(flow) +
      '<div class="agent-card-body">' +
      '<h3>' + esc(flow.name || 'Sans nom') + '</h3>' +
      '<p class="agent-card-desc">' + esc(flow.description || 'Pas de description') + '</p>' +
      '<div class="agent-card-meta">' + esc(triggerLabel(flow)) +
      (flow.scheduleLabel ? ' · ' + esc(flow.scheduleLabel) : '') +
      ' · ' + (enabled ? 'Actif' : 'Inactif') +
      '</div>' +
      '<div class="agent-card-actions">' + actions + '</div>' +
      '</div></article>'
    );
  }

  function flowTriggerModes(flow) {
    var list = Array.isArray(flow && flow.triggers) && flow.triggers.length
      ? flow.triggers
      : (flow && flow.trigger ? [flow.trigger] : []);
    var hasOpen = flow && flow.hasOpenTrigger === true;
    var hasButton = flow && flow.hasButtonTrigger === true;
    list.forEach(function(t) {
      if (!t) return;
      var m = String((t.config && t.config.mode) || (t.brickId === 'cron-trigger' ? 'cron' : 'button')).toLowerCase();
      if (m === 'open' || m === 'load' || m === 'mount' || m === 'appear') hasOpen = true;
      else if (m === 'button' || m === 'manual' || t.brickId === 'manual-trigger') {
        if (!String((t.config && t.config.buttonTarget) || '').trim()) hasButton = true;
      }
    });
    if (!hasOpen && String((flow && flow.templateId) || '') === 'agent-app-crud') hasOpen = true;
    return { hasOpen: hasOpen, hasButton: hasButton };
  }

  function flowHasOpenTrigger(flow) {
    return flowTriggerModes(flow).hasOpen;
  }

  function flowHasButtonTrigger(flow) {
    return flowTriggerModes(flow).hasButton;
  }

  function bindCardActions(root) {
    root.querySelectorAll('.agent-run').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = btn.getAttribute('data-id');
        var space = cfg.space || 'user';
        var href = runPage + (runPage.indexOf('?') >= 0 ? '&' : '?') +
          'flowId=' + encodeURIComponent(id || '') +
          '&space=' + encodeURIComponent(space);
        if (btn.getAttribute('data-open') === 'app') href += '&open=app';
        window.location.href = href;
      });
    });
    root.querySelectorAll('.agent-del').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (!confirm('Supprimer cet agent ?')) return;
        fetch(API + '/flows/' + btn.getAttribute('data-id'), {
          method: 'DELETE',
          headers: headers()
        })
          .then(parseJson)
          .then(function(data) {
            if (!data.success) throw new Error(data.message || 'Échec');
            loadAgents();
          })
          .catch(function(e) {
            alert(e.message);
          });
      });
    });
  }

  function loadAgents() {
    var status = document.getElementById('agentsStatus');
    var cards = document.getElementById('agentsCards');
    if (!cards) return;
    if (status) status.textContent = 'Chargement…';
    var q = [];
    if (mode) q.push('interactionMode=' + encodeURIComponent(mode));
    if (cfg.scope) q.push('scope=' + encodeURIComponent(cfg.scope));
    var qs = q.length ? ('?' + q.join('&')) : '';
    fetch(API + '/flows' + qs, { headers: headers() })
      .then(parseJson)
      .then(function(data) {
        if (!data.success) throw new Error(data.message || 'Erreur');
        var flows = data.flows || [];
        if (status) {
          status.textContent = flows.length
            ? flows.length + ' agent' + (flows.length > 1 ? 's' : '')
            : 'Aucun agent pour le moment.';
        }
        cards.innerHTML = flows.map(cardHtml).join('');
        bindCardActions(cards);
      })
      .catch(function(e) {
        if (status) status.textContent = e.message;
      });
  }

  function triggerModeLabel(mode) {
    var m = String(mode || '').toLowerCase();
    if (m === 'cron') return 'Planifié';
    if (m === 'polling' || m === 'poll') return 'Poll connecteur';
    if (m === 'webhook' || m === 'http') return 'Webhook';
    if (m === 'subagent') return 'Sous-agent';
    if (m === 'open' || m === 'load' || m === 'mount' || m === 'appear') return 'Ouverture';
    if (m === 'manual' || m === 'facebook-latest-post') return 'Manuel';
    return mode || '—';
  }

  function formatAgo(startedAt) {
    if (!startedAt) return '';
    var t = new Date(startedAt).getTime();
    if (!Number.isFinite(t)) return '';
    var sec = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (sec < 60) return sec + ' s';
    var min = Math.round(sec / 60);
    if (min < 60) return min + ' min';
    return Math.round(min / 60) + ' h';
  }

  function ensureLiveHost() {
    var host = document.getElementById('agentsLive');
    if (host) return host;
    var status = document.getElementById('agentsStatus');
    host = document.createElement('div');
    host.id = 'agentsLive';
    host.className = 'card agent-live-card';
    host.hidden = true;
    host.innerHTML =
      '<div class="card-header" style="background:#fef2f2;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">' +
      '<h2 style="margin:0;font-size:1.05rem;">Exécutions en cours</h2>' +
      '<span class="text-muted small" id="agentsLiveStatus"></span>' +
      '</div>' +
      '<div class="card-body">' +
      '<p class="text-muted small" style="margin:0 0 8px;">Le navigateur ne fait que suivre. Arrêter ici coupe le process Node. Décochez aussi <strong>Actif</strong> sur l’agent si un cron / poll le relance.</p>' +
      '<div id="agentsLiveList"></div>' +
      '<div id="agentsLiveActions" style="margin-top:8px;display:none;">' +
      '<button type="button" class="btn btn-danger btn-sm" id="btnStopAllLive">Arrêter tout</button>' +
      '</div>' +
      '</div>';
    if (status && status.parentNode) status.parentNode.insertBefore(host, status);
    else document.body.insertBefore(host, document.body.firstChild);
    var stopAll = host.querySelector('#btnStopAllLive');
    if (stopAll) {
      stopAll.addEventListener('click', function() {
        var ids = (host.getAttribute('data-ids') || '').split(',').filter(Boolean);
        if (!ids.length) return;
        if (!confirm('Arrêter ' + ids.length + ' exécution(s) en cours ?')) return;
        Promise.all(ids.map(function(id) {
          return fetch(API + '/runs/' + encodeURIComponent(id) + '/cancel', {
            method: 'POST',
            headers: headers(),
            body: '{}'
          }).then(parseJson);
        }))
          .then(function() { loadLiveRuns(); })
          .catch(function(e) { alert(e.message); });
      });
    }
    return host;
  }

  function loadLiveRuns() {
    if (!showLiveRuns) return;
    var host = ensureLiveHost();
    var list = document.getElementById('agentsLiveList');
    var status = document.getElementById('agentsLiveStatus');
    var actions = document.getElementById('agentsLiveActions');
    fetch(API + '/runs/live', { headers: headers() })
      .then(parseJson)
      .then(function(data) {
        if (!data.success) throw new Error(data.message || 'Erreur');
        var runs = data.runs || [];
        host.hidden = runs.length === 0;
        host.setAttribute('data-ids', runs.map(function(r) { return r.runId; }).join(','));
        if (status) {
          status.textContent = runs.length
            ? (runs.length + ' live dans ce process Node')
            : '';
        }
        if (actions) actions.style.display = runs.length > 1 ? '' : 'none';
        if (!list) return;
        if (!runs.length) {
          list.innerHTML = '';
          return;
        }
        list.innerHTML = runs.map(function(r) {
          var id = r.runId || '';
          var href = editorHref(r.flowId);
          return (
            '<div class="agent-live-item">' +
            '<div>' +
            '<strong>' + esc(r.flowName || 'Agent') + '</strong>' +
            '<span class="agent-live-meta">' + esc(triggerModeLabel(r.triggerMode)) +
            (r.startedAt ? ' · depuis ' + esc(formatAgo(r.startedAt)) : '') +
            '</span>' +
            '</div>' +
            '<div class="agent-live-actions">' +
            (r.flowId ? '<a class="btn btn-outline btn-sm" href="' + esc(href) + '">Ouvrir</a> ' : '') +
            '<button type="button" class="btn btn-danger btn-sm agent-live-stop" data-id="' + esc(id) + '">Arrêter</button>' +
            '</div>' +
            '</div>'
          );
        }).join('');
        list.querySelectorAll('.agent-live-stop').forEach(function(btn) {
          btn.addEventListener('click', function() {
            var id = btn.getAttribute('data-id');
            btn.disabled = true;
            fetch(API + '/runs/' + encodeURIComponent(id) + '/cancel', {
              method: 'POST',
              headers: headers(),
              body: '{}'
            })
              .then(parseJson)
              .then(function(res) {
                if (!res.success) throw new Error(res.message || 'Échec');
                loadLiveRuns();
              })
              .catch(function(e) {
                btn.disabled = false;
                alert(e.message);
              });
          });
        });
      })
      .catch(function(e) {
        if (status) status.textContent = e.message;
      });
  }

  function startLivePoll() {
    if (!showLiveRuns) return;
    loadLiveRuns();
    if (livePollTimer) clearInterval(livePollTimer);
    livePollTimer = setInterval(loadLiveRuns, 3000);
  }

  function loadInbox() {
    if (!showInbox) return;
    var host = document.getElementById('agentsInbox');
    var status = document.getElementById('inboxStatus');
    if (!host) return;
    if (status) status.textContent = 'Chargement…';
    fetch(API + '/runs?status=waiting_human&limit=30', { headers: headers() })
      .then(parseJson)
      .then(function(data) {
        if (!data.success) throw new Error(data.message || 'Erreur');
        var runs = data.runs || [];
        if (status) {
          status.textContent = runs.length
            ? runs.length + ' en attente'
            : 'Rien à traiter.';
        }
        host.innerHTML = runs
          .map(function(r) {
            var id = r._id || '';
            var title = (r.humanOutput && r.humanOutput.title) || r.flowName || 'Revue';
            var href = reviewBase + (reviewBase.indexOf('?') >= 0 ? '&' : '?') + 'runId=' + encodeURIComponent(id);
            return (
              '<a class="agent-inbox-item" href="' +
              esc(href) +
              '"><strong>' +
              esc(title) +
              '</strong><span>' +
              esc(r.flowName || '') +
              '</span></a>'
            );
          })
          .join('');
      })
      .catch(function(e) {
        if (status) status.textContent = e.message;
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      loadAgents();
      loadInbox();
      startLivePoll();
    });
  } else {
    loadAgents();
    loadInbox();
    startLivePoll();
  }
})();
