/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-history.js
 * RÔLE : Historique des recherches, effacement 24 h et conservation.
 */
(function initProspectHistory(global) {
  'use strict';

  function request(path, options) {
    return global.ProspectRequest(path, options);
  }

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function itemHtml(item) {
    var saved = item.saved === true;
    return '<div class="prospect-history-item' + (saved ? ' is-saved' : '') + '">'
      + '<button type="button" class="prospect-history-open" data-history-open="' + escapeHtml(item.query) + '">'
      + escapeHtml(item.label) + '</button>'
      + (saved
        ? '<span class="prospect-history-flag">Enregistrée</span>'
        : '<button type="button" class="prospect-history-keep" data-history-keep="' + escapeHtml(item.id) + '">Enregistrer</button>')
      + '<button type="button" class="prospect-history-remove" data-history-remove="' + escapeHtml(item.id) + '" aria-label="Supprimer cette recherche">×</button>'
      + '</div>';
  }

  function render(items) {
    var list = el('prospect-history-list');
    if (!list) return;
    if (!items.length) {
      list.innerHTML = '<p class="prospect-hint">Aucune recherche récente.</p>';
      return;
    }
    list.innerHTML = items.map(itemHtml).join('');
  }

  function load() {
    return request('/recherches').then(function (body) {
      render(body.data || []);
    }).catch(function (error) {
      var list = el('prospect-history-list');
      if (list) list.innerHTML = '<p class="prospect-hint is-error">' + escapeHtml(error.message || 'Historique indisponible.') + '</p>';
    });
  }

  function applyQuery(query) {
    var form = el('prospect-form');
    if (!form) return;
    form.reset();
    var params = new URLSearchParams(query);
    var advanced = false;
    Array.prototype.forEach.call(document.querySelectorAll('[data-prospect]'), function (node) {
      var key = node.getAttribute('data-prospect');
      if (!params.has(key)) return;
      if (node.closest('#prospect-advanced')) advanced = true;
      var value = params.get(key) || '';
      if (node.type === 'checkbox') node.checked = value === 'true';
      else node.value = value;
    });
    var codes = String(params.get('tranche_effectif_salarie') || '').split(',').filter(Boolean);
    if (codes.length) advanced = true;
    Array.prototype.forEach.call(document.querySelectorAll('[data-effectif]'), function (box) {
      box.checked = codes.indexOf(box.getAttribute('data-effectif')) !== -1;
    });
    var source = el('prospect-source');
    if (source && params.get('source')) source.value = params.get('source');
    var mode = el(advanced ? 'prospect-mode-advanced' : 'prospect-mode-quick');
    if (mode) mode.click();
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  function bind() {
    var list = el('prospect-history-list');
    if (!list) return;
    list.addEventListener('click', function (event) {
      var keep = event.target.closest('[data-history-keep]');
      var remove = event.target.closest('[data-history-remove]');
      var open = event.target.closest('[data-history-open]');
      if (keep) {
        request('/recherches/' + encodeURIComponent(keep.getAttribute('data-history-keep')) + '/conserver', { method: 'POST', body: {} }).then(load);
        return;
      }
      if (remove) {
        request('/recherches/' + encodeURIComponent(remove.getAttribute('data-history-remove')), { method: 'DELETE' }).then(load);
        return;
      }
      if (open) applyQuery(open.getAttribute('data-history-open'));
    });
    document.addEventListener('prospect:searched', function (event) {
      var query = event.detail && event.detail.query;
      if (!query) return;
      request('/recherches', { method: 'POST', body: { query: query } }).then(load).catch(function () {});
    });
    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
