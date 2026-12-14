/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-appels.js
 * RÔLE : Historique des appels du téléphone, pour créer un contact.
 */
(function initRelationAppels(global) {
  'use strict';

  function request(path) {
    return global.ProspectRequest(path);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function when(value) {
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function person(row) {
    var book = [row.annuairePrenom, row.annuaireNom].filter(Boolean).join(' ');
    return book || row.contactNom || '';
  }

  function live(row) {
    var at = new Date(row.at).getTime();
    return !row.durationSec && !Number.isNaN(at) && Date.now() - at < 15 * 60 * 1000;
  }

  function paint(rows) {
    var host = document.getElementById('relation-appels-list');
    if (!host) return;
    if (!rows.length) {
      host.innerHTML = '<p class="prospect-hint">Aucun appel remonté par le téléphone.</p>';
      return;
    }
    host.innerHTML = '<ul class="prospect-list">' + rows.map(function (row) {
      var who = person(row);
      var state = live(row) ? 'En cours' : (row.direction === 'sortant' ? 'Sortant' : 'Entrant');
      var known = row.ficheId
        ? '<span class="prospect-hint">' + esc(row.clientNom || 'Déjà un contact') + '</span>'
        : '<button type="button" class="btn btn-outline btn-sm" data-call-use'
          + ' data-phone="' + esc(row.telephone) + '"'
          + ' data-prenom="' + esc(row.annuairePrenom || '') + '"'
          + ' data-nom="' + esc(row.annuaireNom || '') + '">Créer le contact</button>';
      return '<li><strong>' + esc(row.telephone || 'Numéro') + '</strong> '
        + esc(who) + ' · ' + esc(when(row.at)) + ' · ' + esc(state) + ' ' + known + '</li>';
    }).join('') + '</ul>';
  }

  function load() {
    var host = document.getElementById('relation-appels-list');
    if (host) host.innerHTML = '<p class="prospect-hint">Chargement…</p>';
    request('/appels').then(function (body) {
      paint(body.data || []);
    }).catch(function (error) {
      if (host) host.innerHTML = '<p class="prospect-hint is-error">' + esc(error.message || 'Appels indisponibles.') + '</p>';
    });
  }

  document.addEventListener('relation:appels', load);
  var refresh = document.getElementById('relation-appels-refresh');
  if (refresh) refresh.addEventListener('click', load);
})(window);
