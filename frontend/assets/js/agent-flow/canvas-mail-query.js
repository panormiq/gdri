/**
 * RÔLE : fenêtre IMAP / config query du bloc Entrées mail.
 * EXPOSE : window.AgentFlowMailQuery
 * DÉPEND DE : window.AgentFlowChannelKind
 * NE PAS : fetch API, lister les comptes connecteur.
 */
(function (global) {
  var ChannelKind = global.AgentFlowChannelKind;

  function isMailDataNode(n) {
    return ChannelKind.isMailDataNode(n);
  }

  function clampFbInt(raw, fallback, min, max) {
    var n = parseInt(raw, 10);
    if (!Number.isFinite(n)) n = fallback;
    return Math.min(Math.max(n, min), max);
  }

  function hoursToLookbackUi(hours) {
    var h = clampFbInt(hours, 168, 1, 2160);
    if (h % 24 === 0 && h >= 24) {
      return { value: h / 24, unit: 'days', hours: h };
    }
    return { value: h, unit: 'hours', hours: h };
  }

  function lookbackUiToHours(value, unit) {
    var v = clampFbInt(value, unit === 'days' ? 7 : 168, 1, 2160);
    var hours = unit === 'days' ? v * 24 : v;
    return clampFbInt(hours, 168, 1, 2160);
  }

  function formatLookbackLabel(hours) {
    var h = clampFbInt(hours, 168, 1, 2160);
    if (h % 24 === 0 && h >= 24) {
      var d = h / 24;
      return d + ' j';
    }
    return h + ' h';
  }

  function ensureMailQueryConfig(node) {
    if (!node) return;
    if (!node.config || typeof node.config !== 'object') node.config = {};
    if (node.config.unseenOnly === undefined) node.config.unseenOnly = false;
    if (node.config.fromContains === undefined) node.config.fromContains = '';
    if (node.config.subjectContains === undefined) node.config.subjectContains = '';
    if (node.config.pollByDate === undefined) node.config.pollByDate = false;
    if (node.config.pollByCount === undefined) node.config.pollByCount = true;
    if (node.config.lookbackHours === undefined) node.config.lookbackHours = 168;
    if (node.config.pollLimit === undefined) node.config.pollLimit = 20;
    node.config.provider = 'mail';
  }

  function listMailAccountsFromConfig(cfg) {
    if (!cfg) return [];
    var out = [];
    var seen = {};
    function pushAcc(id, label, email, mailbox) {
      var key = String(id || email || '');
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push({
        id: key,
        label: String(label || email || key),
        email: String(email || ''),
        mailbox: mailbox || 'INBOX'
      });
    }
    (cfg.comptes || []).forEach(function(c) {
      if (!c || c.enabled === false) return;
      pushAcc(c.id || c.email, c.from_name || c.email, c.email, c.imap_mailbox);
    });
    var profiles = cfg.smtp_profiles || {};
    Object.keys(profiles).forEach(function(id) {
      var p = profiles[id] || {};
      var email = (p.smtp && p.smtp.auth && p.smtp.auth.user) || p.email || id;
      pushAcc(id, p.from_name || p.name || email, email, 'INBOX');
    });
    return out;
  }

  function setMailLookbackHours(hours) {
    var ui = hoursToLookbackUi(hours);
    var valueEl = document.getElementById('mailLookbackValue');
    var unitEl = document.getElementById('mailLookbackUnit');
    if (unitEl) unitEl.value = ui.unit;
    if (valueEl) valueEl.value = ui.value;
    syncMailLookbackHidden();
  }

  function syncMailLookbackHidden() {
    var valueEl = document.getElementById('mailLookbackValue');
    var unitEl = document.getElementById('mailLookbackUnit');
    var hidden = document.getElementById('mailLookback');
    var hint = document.getElementById('mailLookbackHint');
    if (!valueEl || !unitEl) return;
    var hours = lookbackUiToHours(valueEl.value, unitEl.value);
    if (hidden) hidden.value = String(hours);
    if (hint) {
      hint.textContent = 'Fenêtre active : ' + formatLookbackLabel(hours)
        + ' — seuls les mails reçus dans cette période (SEARCH SINCE, max 90 j).';
    }
    document.querySelectorAll('#mailLookbackPresets [data-mail-lookback-hours]').forEach(function(btn) {
      var preset = parseInt(btn.getAttribute('data-mail-lookback-hours'), 10);
      btn.classList.toggle('btn-agent', preset === hours);
      btn.classList.toggle('btn-agent-ghost', preset !== hours);
    });
  }

  function syncMailQueryUi() {
    var byDate = !!(document.getElementById('mailPollByDate') && document.getElementById('mailPollByDate').checked);
    var byCount = !!(document.getElementById('mailPollByCount') && document.getElementById('mailPollByCount').checked);
    if (!byDate && !byCount) {
      var dateBox = document.getElementById('mailPollByDate');
      if (dateBox) dateBox.checked = true;
      byDate = true;
    }
    var dateFields = document.getElementById('mailPollDateFields');
    if (dateFields) dateFields.style.display = byDate ? '' : 'none';
    var countFields = document.getElementById('mailPollCountFields');
    if (countFields) countFields.style.display = byCount ? '' : 'none';
    var boundHint = document.getElementById('mailPollBoundHint');
    if (boundHint) {
      if (byDate && byCount) {
        boundHint.textContent = 'Les deux : SEARCH date + au plus N messages (les plus récents de la fenêtre).';
      } else if (byDate) {
        boundHint.textContent = 'Date seule : tous les mails de la fenêtre (plafond sécurité 100).';
      } else {
        boundHint.textContent = 'Nombre seul : les N plus récents, sans filtre de date.';
      }
    }
    var presets = document.getElementById('mailLookbackPresets');
    if (presets) presets.style.pointerEvents = byDate ? '' : 'none';
  }

  function readMailQueryFromPanel(node) {
    if (!isMailDataNode(node)) return;
    if (!node.config || typeof node.config !== 'object') node.config = {};
    var box = document.getElementById('mailPanelMailbox');
    if (box) node.config.mailbox = String(box.value || '').trim();
    var unseenEl = document.getElementById('mailUnseenOnly');
    if (unseenEl) node.config.unseenOnly = !!unseenEl.checked;
    var fromEl = document.getElementById('mailFromContains');
    if (fromEl) node.config.fromContains = String(fromEl.value || '').trim();
    var subEl = document.getElementById('mailSubjectContains');
    if (subEl) node.config.subjectContains = String(subEl.value || '').trim();
    var byDateEl = document.getElementById('mailPollByDate');
    var byCountEl = document.getElementById('mailPollByCount');
    if (byDateEl) node.config.pollByDate = !!byDateEl.checked;
    if (byCountEl) node.config.pollByCount = !!byCountEl.checked;
    var lookHidden = document.getElementById('mailLookback');
    var lookVal = document.getElementById('mailLookbackValue');
    var lookUnit = document.getElementById('mailLookbackUnit');
    if (lookVal && lookUnit) {
      node.config.lookbackHours = lookbackUiToHours(lookVal.value, lookUnit.value);
    } else if (lookHidden) {
      node.config.lookbackHours = clampFbInt(lookHidden.value, 168, 1, 2160);
    }
    var limitEl = document.getElementById('mailPollLimit');
    if (limitEl) node.config.pollLimit = clampFbInt(limitEl.value, 20, 1, 100);
    var host = document.getElementById('mailPanelKinds');
    if (!host) return;
    var kinds = [];
    host.querySelectorAll('input[data-kind]').forEach(function(cb) {
      if (cb.checked) kinds.push(cb.getAttribute('data-kind'));
    });
    if (kinds.length) node.config.kinds = kinds;
  }

  var api = {
    clampFbInt: clampFbInt,
    hoursToLookbackUi: hoursToLookbackUi,
    lookbackUiToHours: lookbackUiToHours,
    formatLookbackLabel: formatLookbackLabel,
    ensureMailQueryConfig: ensureMailQueryConfig,
    listMailAccountsFromConfig: listMailAccountsFromConfig,
    setMailLookbackHours: setMailLookbackHours,
    syncMailLookbackHidden: syncMailLookbackHidden,
    syncMailQueryUi: syncMailQueryUi,
    readMailQueryFromPanel: readMailQueryFromPanel
  };
  global.AgentFlowMailQuery = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
