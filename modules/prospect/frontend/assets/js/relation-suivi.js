/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-suivi.js
 * RÔLE : Page Suivi — recherche, puis dossiers, devis et contacts effectués.
 */
(function initRelationSuivi(global) {
  'use strict';

  var LABELS = { note: 'Note', tel: 'Appel', appel: 'Appel', sms: 'Texto', mail: 'Mail' };
  var STATUTS = {
    brouillon: 'Brouillon',
    envoye: 'Envoyé',
    accepte: 'Accepté',
    refuse: 'Refusé',
    expire: 'Expiré'
  };
  var state = { q: '', projectId: '', tab: 'dossiers', touched: false, data: null };
  var timer = 0;

  function request(path) {
    return global.ProspectRequest(path);
  }

  function el(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function cfg(key) {
    return String((global.PROSPECT_CONFIG || {})[key] || '');
  }

  function suiviMailHref(mailId) {
    var url = withQuery(withQuery(cfg('gderpiUrl'), 'email', mailId), 'from', 'relation');
    url = withQuery(url, 'vue', 'suivi');
    url = withQuery(url, 'onglet', state.tab || 'contacts');
    if (state.q) url = withQuery(url, 'q', state.q);
    if (state.projectId) url = withQuery(url, 'dossier', state.projectId);
    return url;
  }

  function withQuery(base, key, value) {
    if (!base || !value) return base;
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + key + '=' + encodeURIComponent(value);
  }

  function paintTabs() {
    var data = state.data || { dossiers: [], devis: [], contacts: [] };
    var counts = { dossiers: data.dossiers.length, devis: data.devis.length, contacts: data.contacts.length };
    var names = { dossiers: 'Dossiers', devis: 'Devis', contacts: 'Contacts effectués' };
    document.querySelectorAll('[data-suivi-tab]').forEach(function (button) {
      var tab = button.getAttribute('data-suivi-tab');
      button.classList.toggle('is-active', tab === state.tab);
      button.setAttribute('aria-selected', tab === state.tab ? 'true' : 'false');
      button.textContent = names[tab] + ' (' + (counts[tab] || 0) + ')';
    });
  }

  function paintPriorites() {
    var host = el('relation-suivi-priorites');
    if (!host) return;
    var rows = (state.data && state.data.priorites) || [];
    if (!rows.length) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    host.innerHTML = '<h3>À traiter</h3>' + rows.map(function (item) {
      var label = item.kind === 'mail' ? 'Mail sans réponse' : (item.relance ? 'Devis envoyé, sans réponse' : 'Devis en cours');
      var href = item.kind === 'mail'
        ? withQuery(cfg('pmUrl'), 'card', item.pmCardId)
        : withQuery(cfg('gderpiUrl'), 'devis', item.devisId);
      var link = href ? '<a href="' + esc(href) + '">Ouvrir</a>' : '';
      return '<article class="relation-row"><p><strong>' + esc(label) + '</strong> ' + esc(when(item.at)) + '</p>'
        + '<p>' + esc(item.titre) + (item.relance ? ' — Que fait-on ?' : '') + '</p>'
        + (item.client ? '<p class="prospect-hint">' + esc(item.client) + '</p>' : '')
        + (link ? '<p class="relation-suivi-links">' + link + '</p>' : '')
        + '</article>';
    }).join('');
  }

  function paintScope() {
    var host = el('relation-suivi-scope');
    if (!host) return;
    var dossier = state.data && state.data.dossier;
    if (!dossier) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    var ref = dossier.reference ? ' · ' + dossier.reference : '';
    host.innerHTML = '<p><strong>' + esc(dossier.title) + '</strong>' + esc(ref) + '</p>'
      + '<button type="button" class="btn btn-outline btn-sm" data-suivi-clear>Tous les dossiers</button>';
  }

  function dossierRow(item) {
    var open = state.projectId && state.projectId === item.id;
    var ref = item.reference ? ' · ' + item.reference : '';
    var closed = item.status === 'closed';
    var mark = closed ? 'Clôturé' + (when(item.at) ? ' · ' + when(item.at) : '') : (open ? 'Ouvert' : 'Ouvrir');
    return '<button type="button" class="relation-suivi-item' + (open ? ' is-open' : '') + (closed ? ' is-closed' : '') + '" data-suivi-open="' + esc(item.id) + '">'
      + '<strong>' + esc(item.title) + '</strong>' + esc(ref)
      + '<span>' + esc(mark) + '</span>'
      + '</button>';
  }

  function devisRow(item) {
    var statut = item.relance
      ? 'Envoyé, sans réponse. Que fait-on ?'
      : (item.enCours ? 'En cours' : (STATUTS[item.statut] || item.statut || ''));
    var pm = item.pmCardId
      ? '<a href="' + esc(withQuery(cfg('pmUrl'), 'card', item.pmCardId)) + '">Carte PM</a>'
      : '';
    var devis = item.id
      ? '<a href="' + esc(withQuery(cfg('gderpiUrl'), 'devis', item.id)) + '">Ouvrir le devis</a>'
      : '';
    return '<article class="relation-row"><p><strong>' + esc(item.numero || 'Devis') + '</strong>'
      + (item.objet ? ' — ' + esc(item.objet) : '') + '</p>'
      + '<p class="prospect-hint">' + esc([item.client, statut].filter(Boolean).join(' · ')) + '</p>'
      + (pm || devis ? '<p class="relation-suivi-links">' + pm + devis + '</p>' : '')
      + '</article>';
  }

  function contactRow(item) {
    var who = [item.clientNom, item.contactNom].filter(Boolean).join(' — ');
    var link = item.mailId
      ? '<p class="relation-suivi-links"><a href="' + esc(suiviMailHref(item.mailId)) + '">Voir le mail</a></p>'
      : '';
    return '<article class="relation-row"><p><strong>' + esc(LABELS[item.kind] || 'Contact') + '</strong> '
      + esc(when(item.at)) + '</p>'
      + (item.titre ? '<p>' + esc(item.titre) + '</p>' : '')
      + (who ? '<p class="prospect-hint">' + esc(who) + '</p>' : '')
      + (item.detail ? '<p class="prospect-hint">' + esc(item.detail) + '</p>' : '')
      + link
      + '</article>';
  }

  function paintList() {
    var host = el('relation-suivi-list');
    if (!host) return;
    var data = state.data || { dossiers: [], devis: [], contacts: [] };
    var rows = [];
    var empty = 'Aucun résultat.';
    if (state.tab === 'dossiers') {
      rows = data.dossiers.map(dossierRow);
      empty = 'Aucun dossier pour cette recherche.';
    } else if (state.tab === 'devis') {
      rows = data.devis.map(devisRow);
      empty = state.projectId ? 'Aucun devis pour ce dossier.' : 'Aucun devis pour cette recherche.';
    } else {
      rows = data.contacts.map(contactRow);
      empty = state.projectId ? 'Aucun contact effectué pour ce dossier.' : 'Aucun contact effectué pour cette recherche.';
    }
    host.innerHTML = rows.length ? rows.join('') : '<p class="prospect-hint">' + empty + '</p>';
    paintPriorites();
    paintTabs();
    paintScope();
  }

  function rememberSuivi() {
    var panel = el('relation-suivi');
    if (!panel || panel.hidden || typeof global.RelationPlace !== 'function') return;
    global.RelationPlace({
      vue: 'suivi',
      q: state.q || '',
      dossier: state.projectId || '',
      onglet: state.tab || ''
    });
  }

  function load() {
    var host = el('relation-suivi-list');
    if (host) host.innerHTML = '<p class="prospect-hint">Chargement…</p>';
    var path = '/suivi?q=' + encodeURIComponent(state.q);
    if (state.projectId) path += '&projectId=' + encodeURIComponent(state.projectId);
    request(path).then(function (body) {
      state.data = body.data || { dossiers: [], devis: [], contacts: [] };
      if (state.projectId && !(state.data.dossier && state.data.dossier.id)) state.projectId = '';
      paintList();
      rememberSuivi();
    }).catch(function (error) {
      if (host) host.innerHTML = '<p class="prospect-hint is-error">' + esc(error.message || 'Suivi indisponible.') + '</p>';
    });
  }

  function openSuivi(suggested) {
    var input = el('relation-suivi-q');
    if (suggested && !state.touched) {
      state.q = suggested;
      if (input) input.value = suggested;
    }
    load();
  }

  function bind() {
    var form = el('relation-suivi-form');
    var input = el('relation-suivi-q');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        state.touched = true;
        state.q = input ? input.value.trim() : '';
        load();
      });
    }
    if (input) {
      input.addEventListener('input', function () {
        state.touched = true;
        state.q = input.value.trim();
        clearTimeout(timer);
        timer = setTimeout(load, 250);
      });
    }
    document.addEventListener('click', function (event) {
      var tab = event.target.closest('[data-suivi-tab]');
      if (tab) {
        state.tab = tab.getAttribute('data-suivi-tab') || 'dossiers';
        paintList();
        rememberSuivi();
        return;
      }
      var open = event.target.closest('[data-suivi-open]');
      if (open) {
        state.projectId = open.getAttribute('data-suivi-open') || '';
        state.tab = 'devis';
        load();
        return;
      }
      if (event.target.closest('[data-suivi-clear]')) {
        state.projectId = '';
        state.tab = 'dossiers';
        load();
      }
    });
    document.addEventListener('relation:suivi', function (event) {
      var detail = event.detail || {};
      if (detail.dossier) state.projectId = detail.dossier;
      if (detail.onglet) state.tab = detail.onglet;
      openSuivi(detail.q || '');
    });
    var here = new URLSearchParams(window.location.search);
    if (here.get('vue') === 'suivi') {
      state.q = here.get('q') || '';
      state.projectId = here.get('dossier') || '';
      state.tab = here.get('onglet') || 'contacts';
      state.touched = true;
      if (input) input.value = state.q;
      load();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
