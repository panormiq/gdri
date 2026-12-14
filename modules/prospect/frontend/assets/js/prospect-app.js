/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-app.js
 * RÔLE : Formulaire de recherche et liste des entreprises.
 */
(function initProspectApp(global) {
  'use strict';

  var state = { page: 1, totalPages: 0, loading: false, mode: 'quick', baseQuery: '' };
  var nafTimer = 0;
  var nafToken = 0;

  function cfg() {
    return global.PROSPECT_CONFIG || {};
  }

  function api(path) {
    var base = String(cfg().apiBase || '').replace(/\/$/, '');
    var token = cfg().jwt || '';
    var headers = { Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(base + '/prospect' + path, { credentials: 'include', headers: headers }).then(function (res) {
      return res.text().then(function (text) {
        var body = {};
        if (text) {
          try { body = JSON.parse(text); } catch (e) {
            throw new Error('Réponse API invalide (' + res.status + ')');
          }
        }
        if (!res.ok || body.success === false) {
          throw new Error(body.message || ('Erreur HTTP ' + res.status));
        }
        return body;
      });
    });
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

  function formatDate(iso) {
    var match = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return '';
    return match[3] + '/' + match[2] + '/' + match[1];
  }

  function formatMoney(amount) {
    try {
      return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(amount);
    } catch (e) {
      return String(amount) + ' €';
    }
  }

  function setStatus(message, isError) {
    var node = el('prospect-status');
    if (!node) return;
    node.textContent = message || '';
    node.className = 'prospect-status' + (isError ? ' is-error' : '');
  }

  function addressOf(row) {
    var parts = [];
    if (row.adresse) parts.push(row.adresse);
    else {
      if (row.code_postal) parts.push(row.code_postal);
      if (row.ville) parts.push(row.ville);
    }
    return parts.join(' ');
  }

  function tagsOf(row) {
    var tags = '';
    if (row.categorie) tags += '<span class="prospect-tag">' + escapeHtml(row.categorie) + '</span>';
    if (row.etat === 'cesse') tags += '<span class="prospect-tag is-off">Cessée</span>';
    if (row.prospection_commerciale === false) {
      tags += '<span class="prospect-tag is-warn">Opposition à la prospection</span>';
    }
    return tags ? '<div class="prospect-tags">' + tags + '</div>' : '';
  }

  function rowHtml(row) {
    var activite = escapeHtml(row.activite || row.activite_code || '—');
    if (row.activite && row.activite_code) {
      activite += '<span class="prospect-sub">' + escapeHtml(row.activite_code) + '</span>';
    }
    var effectif = escapeHtml(row.effectif || '—');
    if (row.effectif_annee) effectif += '<span class="prospect-sub">' + escapeHtml(row.effectif_annee) + '</span>';
    if (row.ca && row.ca.montant) {
      effectif += '<span class="prospect-sub">CA ' + escapeHtml(formatMoney(row.ca.montant)) + ' (' + escapeHtml(row.ca.annee) + ')</span>';
    }
    var created = formatDate(row.date_creation);
    var meta = escapeHtml(row.siren || '');
    if (created) meta += (meta ? ' · ' : '') + 'créée le ' + escapeHtml(created);
    var fiche = row.fiche_url
      ? '<a class="prospect-link" href="' + escapeHtml(row.fiche_url) + '" target="_blank" rel="noopener">Fiche officielle</a>'
      : '';
    var enseigne = row.enseigne && row.enseigne !== row.nom
      ? '<span class="prospect-sub">' + escapeHtml(row.enseigne) + '</span>'
      : '';

    return '<tr>'
      + '<td class="prospect-pick"><input type="checkbox" data-prospect-pick="' + escapeHtml(row.siren || row.siret || '') + '" aria-label="Valider ' + escapeHtml(row.nom || 'cette entreprise') + '"></td>'
      + '<td><div class="prospect-name">' + escapeHtml(row.nom || '—') + '</div>'
      + enseigne
      + (meta ? '<span class="prospect-sub">' + meta + '</span>' : '')
      + tagsOf(row)
      + fiche
      + '</td>'
      + '<td>' + activite + '</td>'
      + '<td>' + escapeHtml(addressOf(row) || '—') + '</td>'
      + '<td>' + effectif + '</td>'
      + '<td>' + escapeHtml((row.dirigeants && row.dirigeants[0]) || '—') + '</td>'
      + '</tr>';
  }

  function render(data) {
    var body = el('prospect-rows');
    var pager = el('prospect-pager');
    var rows = (data && data.results) || [];
    state.totalPages = data.total_pages || 0;
    state.page = data.page || 1;

    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="6"><div class="prospect-empty">Aucune entreprise ne correspond à cette recherche.</div></td></tr>';
    } else {
      body.innerHTML = rows.map(rowHtml).join('');
    }

    var total = data.total || 0;
    var label = total + ' entreprise' + (total > 1 ? 's' : '');
    if (state.totalPages > 1) label += ' — page ' + state.page + ' / ' + state.totalPages;
    setStatus(label, false);

    pager.hidden = state.totalPages <= 1;
    el('prospect-page-label').textContent = state.page + ' / ' + state.totalPages;
    el('prospect-prev').disabled = state.page <= 1;
    el('prospect-next').disabled = state.page >= state.totalPages;
  }

  function fieldValue(node) {
    if (node.multiple) {
      return Array.prototype.filter.call(node.selectedOptions, function (option) {
        return option.value;
      }).map(function (option) {
        return option.value;
      }).join(',');
    }
    if (node.type === 'checkbox') return node.checked ? 'true' : '';
    return String(node.value || '').trim();
  }

  function syncEffectif() {
    var codes = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-effectif]'), function (box) {
      if (box.checked) codes.push(box.getAttribute('data-effectif'));
    });
    var hidden = el('prospect-effectif');
    if (hidden) hidden.value = codes.join(',');
  }

  function refreshDrops() {
    syncEffectif();
    Array.prototype.forEach.call(document.querySelectorAll('.prospect-drop'), function (drop) {
      var count = 0;
      Array.prototype.forEach.call(drop.querySelectorAll('[data-prospect]'), function (node) {
        if (fieldValue(node)) count += 1;
      });
      var badge = drop.querySelector('.prospect-drop-count');
      if (!badge) return;
      badge.hidden = count === 0;
      badge.textContent = String(count);
    });
  }

  function regionOf(code) {
    var map = cfg().departementRegion || {};
    return map[String(code || '').trim().toUpperCase()] || '';
  }

  function departementFromCode(raw) {
    var code = String(raw || '').replace(/\s/g, '').toUpperCase();
    if (/^2[AB]\d{3}$/.test(code)) return code.slice(0, 2);
    if (/^97[1-6]\d{2}$/.test(code)) return code.slice(0, 3);
    if (!/^\d{5}$/.test(code)) return '';
    if (code.slice(0, 2) === '20') return code.charAt(2) === '0' || code.charAt(2) === '1' ? '2A' : '2B';
    if (code.slice(0, 2) === '97') {
      var dom = code.slice(0, 3);
      return regionOf(dom) ? dom : '';
    }
    var dep = code.slice(0, 2);
    return regionOf(dep) ? dep : '';
  }

  function placeDepartement() {
    var typed = String((el('prospect-dep') || {}).value || '').trim().toUpperCase();
    if (regionOf(typed)) return typed;
    return departementFromCode((el('prospect-cp') || {}).value) || departementFromCode((el('prospect-commune') || {}).value);
  }

  function syncRegionFromPlace() {
    var region = el('prospect-region');
    var natural = regionOf(placeDepartement());
    if (!region || !natural || region.value === natural) return;
    region.value = natural;
    refreshDrops();
  }

  function clearPlaceOutsideRegion() {
    var region = el('prospect-region');
    if (!region || !region.value) return;
    var dep = el('prospect-dep');
    var typed = String((dep && dep.value) || '').trim().toUpperCase();
    if (dep && regionOf(typed) && regionOf(typed) !== region.value) dep.value = '';
    ['prospect-cp', 'prospect-commune'].forEach(function (id) {
      var node = el(id);
      var code = departementFromCode(node && node.value);
      if (node && code && regionOf(code) !== region.value) node.value = '';
    });
    refreshDrops();
  }

  function currentQuery(page) {
    syncEffectif();
    syncRegionFromPlace();
    var params = new URLSearchParams();
    params.set('source', el('prospect-source').value || 'sirene');
    var useAdvanced = state.mode === 'advanced' || !el('prospect-advanced').hidden;
    Array.prototype.forEach.call(document.querySelectorAll('[data-prospect]'), function (node) {
      if (!useAdvanced && node.closest('#prospect-advanced')) return;
      var key = node.getAttribute('data-prospect');
      var value = fieldValue(node);
      if (key === 'etat') {
        params.set('etat', value || 'all');
        return;
      }
      if (value) params.set(key, value);
    });
    params.set('page', String(page || 1));
    params.set('per_page', '20');
    return params.toString();
  }

  function hideNafList() {
    var list = el('prospect-naf-list');
    var input = el('prospect-naf');
    if (list) {
      list.hidden = true;
      list.innerHTML = '';
    }
    if (input) input.setAttribute('aria-expanded', 'false');
  }

  function showNafHint(label) {
    var hint = el('prospect-naf-hint');
    if (!hint) return;
    hint.textContent = label || '';
    hint.hidden = !label;
  }

  function selectNaf(code, label) {
    var input = el('prospect-naf');
    if (input) input.value = code;
    showNafHint(label);
    hideNafList();
  }

  function renderNafList(items) {
    var list = el('prospect-naf-list');
    var input = el('prospect-naf');
    if (!list || !input || !items.length) {
      hideNafList();
      return;
    }
    list.innerHTML = items.map(function (item, index) {
      return '<button type="button" class="prospect-naf-option" role="option" data-code="'
        + escapeHtml(item.code) + '" data-label="' + escapeHtml(item.label) + '"'
        + (index === 0 ? ' data-active="1"' : '') + '>'
        + '<span class="prospect-naf-code">' + escapeHtml(item.code) + '</span>'
        + '<span>' + escapeHtml(item.label) + '</span></button>';
    }).join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function lookupNaf() {
    var input = el('prospect-naf');
    var q = String((input && input.value) || '').trim();
    if (q.length < 2) {
      hideNafList();
      showNafHint('');
      return;
    }
    var token = ++nafToken;
    api('/naf?q=' + encodeURIComponent(q)).then(function (body) {
      if (token !== nafToken) return;
      var items = body.data || [];
      var exact = items.filter(function (item) {
        return item.code.toUpperCase() === q.toUpperCase();
      })[0];
      showNafHint(exact ? exact.label : '');
      if (exact && items.length === 1) {
        hideNafList();
        return;
      }
      renderNafList(items);
    }).catch(function () {
      if (token === nafToken) hideNafList();
    });
  }

  function moveNaf(step) {
    var list = el('prospect-naf-list');
    if (!list || list.hidden) return;
    var options = list.querySelectorAll('.prospect-naf-option');
    if (!options.length) return;
    var index = Array.prototype.findIndex.call(options, function (option) {
      return option.getAttribute('data-active') === '1';
    });
    var next = Math.max(0, Math.min(options.length - 1, (index < 0 ? 0 : index) + step));
    Array.prototype.forEach.call(options, function (option, i) {
      if (i === next) option.setAttribute('data-active', '1');
      else option.removeAttribute('data-active');
    });
    options[next].scrollIntoView({ block: 'nearest' });
  }

  function setMode(mode) {
    state.mode = mode === 'advanced' ? 'advanced' : 'quick';
    var panel = el('prospect-advanced');
    if (panel) panel.hidden = state.mode !== 'advanced';
    ['quick', 'advanced'].forEach(function (name) {
      var button = el('prospect-mode-' + name);
      if (!button) return;
      var active = state.mode === name;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function search(page, keepCriteria) {
    if (state.loading) return;
    var query;
    if (keepCriteria && state.baseQuery) {
      var params = new URLSearchParams(state.baseQuery);
      params.set('page', String(page || 1));
      query = params.toString();
    } else {
      query = currentQuery(page || 1);
      var stored = new URLSearchParams(query);
      stored.delete('page');
      state.baseQuery = stored.toString();
    }
    state.loading = true;
    setStatus('Recherche…', false);
    el('prospect-submit').disabled = true;
    api('/search?' + query).then(function (body) {
      var data = body.data || {};
      if (!keepCriteria) {
        document.dispatchEvent(new CustomEvent('prospect:searched', { detail: { query: state.baseQuery } }));
      }
      render(data);
      document.dispatchEvent(new CustomEvent('prospect:results', { detail: { rows: data.results || [] } }));
    }).catch(function (error) {
      el('prospect-rows').innerHTML = '';
      el('prospect-pager').hidden = true;
      setStatus(error.message || 'Recherche impossible.', true);
      document.dispatchEvent(new CustomEvent('prospect:results', { detail: { rows: [] } }));
    }).then(function () {
      state.loading = false;
      el('prospect-submit').disabled = false;
    });
  }

  function loadSources() {
    api('/sources').then(function (body) {
      var select = el('prospect-source');
      var sources = body.data || [];
      if (!sources.length) return;
      select.innerHTML = sources.map(function (source) {
        return '<option value="' + escapeHtml(source.id) + '">' + escapeHtml(source.label) + '</option>';
      }).join('');
    }).catch(function () {
      /* la source Sirene reste l'option par défaut du HTML */
    });
  }

  function bind() {
    el('prospect-form').addEventListener('submit', function (event) {
      event.preventDefault();
      search(1, false);
    });
    el('prospect-form').addEventListener('reset', function () {
      setTimeout(function () {
        Array.prototype.forEach.call(document.querySelectorAll('.prospect-drop'), function (drop) {
          drop.open = false;
        });
        hideNafList();
        showNafHint('');
        refreshDrops();
      }, 0);
    });
    el('prospect-naf').addEventListener('input', function () {
      clearTimeout(nafTimer);
      nafTimer = setTimeout(lookupNaf, 180);
    });
    el('prospect-naf').addEventListener('keydown', function (event) {
      var list = el('prospect-naf-list');
      if (!list || list.hidden) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveNaf(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveNaf(-1);
      } else if (event.key === 'Enter') {
        var current = list.querySelector('[data-active="1"]');
        if (!current) return;
        event.preventDefault();
        selectNaf(current.getAttribute('data-code'), current.getAttribute('data-label'));
      } else if (event.key === 'Escape') {
        hideNafList();
      }
    });
    el('prospect-naf-list').addEventListener('click', function (event) {
      var option = event.target.closest('.prospect-naf-option');
      if (!option) return;
      selectNaf(option.getAttribute('data-code'), option.getAttribute('data-label'));
    });
    document.addEventListener('click', function (event) {
      if (!event.target.closest('.prospect-naf')) hideNafList();
    });
    el('prospect-reset').addEventListener('click', function () {
      el('prospect-form').reset();
    });
    el('prospect-advanced').addEventListener('toggle', function (event) {
      var drop = event.target;
      if (!drop.classList || !drop.classList.contains('prospect-drop') || !drop.open) {
        refreshDrops();
        return;
      }
      Array.prototype.forEach.call(document.querySelectorAll('.prospect-drop'), function (other) {
        if (other !== drop) other.open = false;
      });
    }, true);
    el('prospect-advanced').addEventListener('change', function () {
      setMode('advanced');
      refreshDrops();
    });
    el('prospect-advanced').addEventListener('input', refreshDrops);
    el('prospect-dep').addEventListener('input', syncRegionFromPlace);
    el('prospect-cp').addEventListener('input', syncRegionFromPlace);
    el('prospect-commune').addEventListener('input', syncRegionFromPlace);
    el('prospect-mode-advanced').addEventListener('click', function () { setMode('advanced'); });
    el('prospect-prev').addEventListener('click', function () {
      if (state.page > 1) search(state.page - 1, true);
    });
    el('prospect-next').addEventListener('click', function () {
      if (state.page < state.totalPages) search(state.page + 1, true);
    });
    loadSources();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})(window);
