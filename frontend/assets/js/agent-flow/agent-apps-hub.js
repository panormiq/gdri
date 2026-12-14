/**
 * Mon espace → Applications : cartes des apps agents publiées.
 * Config via window.AGENT_APPS_HUB
 */
(function() {
  var cfg = window.AGENT_APPS_HUB || {};
  var API = (cfg.apiBase || '').replace(/\/$/, '') + '/agent-flows';
  var JWT = cfg.jwt || '';
  var runPage = cfg.runPageUrl || 'pages/agent-run.php';
  var space = cfg.space || 'user';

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

  function runHref(flowId) {
    var sep = runPage.indexOf('?') >= 0 ? '&' : '?';
    return runPage + sep +
      'flowId=' + encodeURIComponent(flowId || '') +
      '&open=app&space=' + encodeURIComponent(space);
  }

  function cardHtml(flow) {
    var id = flow._id || '';
    var title = flow.name || 'App';
    var desc = flow.description || 'App agent (ouverture).';
    var href = runHref(id);
    var search = (title + ' ' + desc).toLowerCase();
    var icon = '📱';
    if (flow.imageUrl) {
      icon = '<img src="' + esc(flow.imageUrl) + '" alt="" style="width:28px;height:28px;object-fit:cover;border-radius:6px;">';
    }
    return (
      '<div class="card entity-console-card agent-app-hub-card" data-search="' + esc(search) +
      '" data-url="' + esc(href) + '" data-multi="0">' +
      '<div class="entity-console-card__inner entity-console-card__inner--applications">' +
      '<div class="entity-console-card__head">' +
      '<span class="entity-console-card__icon">' + icon + '</span>' +
      '<div><h2 class="entity-console-card__title">' + esc(title) + '</h2></div>' +
      '</div>' +
      '<p class="entity-console-card__description">' + esc(desc) + '</p>' +
      '<p class="entity-console-card__hint text-muted small">Cliquer pour ouvrir l’app</p>' +
      '</div></div>'
    );
  }

  function bindCards(root) {
    root.querySelectorAll('.entity-console-card').forEach(function(card) {
      card.addEventListener('click', function() {
        var url = card.getAttribute('data-url');
        if (url && url !== '#') window.location.href = url;
      });
    });
  }

  function loadApps() {
    var status = document.getElementById('agentAppsStatus');
    var cards = document.getElementById('agentAppsCards');
    var section = document.getElementById('agentAppsSection');
    if (!cards) return;
    if (!JWT) {
      if (status) status.textContent = 'Session requise pour charger les apps agents.';
      return;
    }
    var q = cfg.scope ? ('?scope=' + encodeURIComponent(cfg.scope)) : '';
    fetch(API + '/flows' + q, { headers: headers() })
      .then(parseJson)
      .then(function(data) {
        if (!data.success) throw new Error(data.message || 'Erreur');
        var flows = (data.flows || []).filter(function(f) {
          return f && f.appPublished === true;
        });
        if (!flows.length) {
          if (section) section.hidden = true;
          if (status) status.textContent = '';
          cards.innerHTML = '';
          return;
        }
        if (section) section.hidden = false;
        if (status) {
          status.textContent = flows.length + ' app' + (flows.length > 1 ? 's' : '') + ' publiée' + (flows.length > 1 ? 's' : '');
        }
        cards.innerHTML = flows.map(cardHtml).join('');
        bindCards(cards);
      })
      .catch(function(e) {
        if (section) section.hidden = false;
        if (status) status.textContent = e.message;
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadApps);
  } else {
    loadApps();
  }
})();
