/**
 * RÔLE : libellés / options HTML des pages Facebook (sans state).
 * EXPOSE : window.AgentFlowFacebookLabels
 * DÉPEND DE : window.AgentFlowHtml, window.AgentFlowMailQuery
 */
(function (global) {
  var Html = global.AgentFlowHtml;
  var MailQuery = global.AgentFlowMailQuery;

  function facebookPageLabel(page) {
    if (!page) return '';
    var name = page.pageName || page.pageId || '';
    var id = page.pageId || '';
    if (name && id && name !== id) return name + ' (' + id + ')';
    return name || id;
  }

  function findFacebookPage(pages, pageId) {
    var pid = String(pageId || '').trim();
    if (!pid) return null;
    return (pages || []).find(function(p) { return String(p.pageId) === pid; }) || null;
  }

  function facebookPageOptionsHtml(pages, loaded, selectedId, allowEmpty) {
    var sel = String(selectedId || '');
    var list = pages || [];
    var opts = [];
    if (allowEmpty) {
      opts.push('<option value="">— Choisir une page —</option>');
    }
    if (!loaded) {
      opts.push('<option value="" disabled>Chargement…</option>');
    } else if (!list.length) {
      opts.push('<option value="" disabled>Aucune page connectée</option>');
    } else {
      list.forEach(function(p) {
        var id = String(p.pageId || '');
        var disabled = p.hasToken === false ? ' disabled' : '';
        var suffix = p.hasToken === false ? ' (token manquant)' : '';
        opts.push(
          '<option value="' + Html.escapeHtml(id) + '"' +
          (sel === id ? ' selected' : '') +
          disabled + '>' +
          Html.escapeHtml(facebookPageLabel(p) + suffix) +
          '</option>'
        );
      });
      if (sel && !findFacebookPage(list, sel)) {
        opts.push('<option value="' + Html.escapeHtml(sel) + '" selected>' + Html.escapeHtml(sel) + ' (hors liste)</option>');
      }
    }
    return opts.join('');
  }

  function facebookKindLabel(id) {
    var labels = {
      posts: 'Publications',
      comments: 'Commentaires',
      messages: 'Messages privés',
      notifications: 'Notifications'
    };
    return labels[id] || id;
  }

  function facebookWebhookLabels(events) {
    var map = {
      comments: 'com.',
      messages: 'MP',
      posts: 'posts',
      notifications: 'notif.'
    };
    var list = Array.isArray(events) ? events : [];
    if (!list.length) return 'webhook';
    return list.map(function(e) { return map[e] || e; }).join('+');
  }

  function facebookPageShortLabel(cfg, page) {
    var pageLabel = (page && page.pageName) || (cfg && cfg.pageName) || (cfg && cfg.pageId) || '';
    if (!pageLabel) return 'sans page';
    return String(pageLabel).length > 18 ? String(pageLabel).slice(0, 16) + '…' : pageLabel;
  }

  function facebookOutNodeSummary(cfg, page) {
    if (!cfg) return 'sortant';
    var action = cfg.action === 'reply' ? 'réponse' : 'publish';
    return facebookPageShortLabel(cfg, page) + ' · ' + action;
  }

  function facebookNodeSummary(cfg, page) {
    if (!cfg) return 'écoute';
    var parts = [];
    parts.push(facebookPageShortLabel(cfg, page));
    var modes = cfg.ingestModes || [];
    if (modes.indexOf('push') !== -1) {
      parts.push('wh:' + facebookWebhookLabels(cfg.webhookEvents));
    }
    if (modes.indexOf('poll') !== -1) {
      var res = Array.isArray(cfg.resources) && cfg.resources.length ? cfg.resources : ['posts'];
      var short = res.map(function(r) {
        if (r === 'posts') return 'P';
        if (r === 'comments') return 'C';
        if (r === 'messages') return 'MP';
        return r;
      }).join('+');
      parts.push('poll ' + short + '/' + MailQuery.formatLookbackLabel(cfg.lookbackHours));
    }
    return parts.length ? parts.join(' · ') : 'écoute';
  }

  var api = {
    facebookPageLabel: facebookPageLabel,
    findFacebookPage: findFacebookPage,
    facebookPageOptionsHtml: facebookPageOptionsHtml,
    facebookKindLabel: facebookKindLabel,
    facebookWebhookLabels: facebookWebhookLabels,
    facebookPageShortLabel: facebookPageShortLabel,
    facebookOutNodeSummary: facebookOutNodeSummary,
    facebookNodeSummary: facebookNodeSummary
  };
  global.AgentFlowFacebookLabels = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
