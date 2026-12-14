/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-incoming.js
 * RÔLE : Sur Affaire, un appel entrant propose d'ouvrir le dossier dans un nouvel onglet.
 */
(function initAffaireIncoming() {
  'use strict';

  var CONFIG = window.AFFAIRE_CONFIG || {};
  var API = CONFIG.apiBase || '';
  var JWT = CONFIG.jwt || '';
  var seen = null;
  var SEEN_KEY = 'relation-seen-calls';

  function loadSeen() {
    try {
      return JSON.parse(sessionStorage.getItem(SEEN_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function saveSeen(map) {
    try {
      var slim = {};
      Object.keys(map).slice(-80).forEach(function (id) { slim[id] = true; });
      sessionStorage.setItem(SEEN_KEY, JSON.stringify(slim));
    } catch (e) {}
  }

  function phoneDigits(value) {
    var digits = String(value || '').replace(/\D/g, '');
    if (digits.indexOf('0033') === 0) digits = '0' + digits.slice(4);
    else if (digits.indexOf('33') === 0 && digits.length >= 11) digits = '0' + digits.slice(2);
    if (digits.length === 9) digits = '0' + digits;
    return digits;
  }

  function samePhone(left, right) {
    var a = phoneDigits(left);
    var b = phoneDigits(right);
    if (a.length < 9 || b.length < 9) return false;
    return a.slice(-9) === b.slice(-9);
  }

  function get(path) {
    return fetch(API + path, { cache: 'no-store', headers: { Authorization: 'Bearer ' + JWT } }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok || body.success === false) throw new Error(body.message || 'Indisponible');
        return body.data;
      });
    });
  }

  function matchDossier(dossiers, telephone) {
    var found = null;
    (dossiers || []).some(function (dossier) {
      return (dossier.contacts || []).some(function (contact) {
        if (!samePhone(contact.telephone, telephone)) return false;
        found = dossier;
        return true;
      });
    });
    return found;
  }

  function person(call) {
    return [call.annuairePrenom, call.annuaireNom].filter(Boolean).join(' ') || call.contactNom || '';
  }

  function hide() {
    var box = document.getElementById('affaire-incoming');
    if (!box) return;
    box.hidden = true;
    box.style.display = '';
    box.classList.add('is-hidden');
  }

  function arrived() {
    return new URLSearchParams(window.location.search).has('dossier');
  }

  function popup(call, dossier) {
    var box = document.getElementById('affaire-incoming');
    var who = document.getElementById('affaire-incoming-who');
    var detail = document.getElementById('affaire-incoming-detail');
    var open = document.getElementById('affaire-incoming-open');
    var create = document.getElementById('affaire-incoming-create');
    if (!box || !who || !detail) return;
    var known = dossier && dossier.id;
    who.textContent = (known && (dossier.titre || dossier.adresseLigne)) || call.clientNom || person(call) || call.telephone || 'Numéro inconnu';
    if (open) open.hidden = !known;
    if (create) create.hidden = !!known || !!call.clientNom;
    if (known) {
      detail.textContent = 'Ce numéro est sur ce dossier.';
      if (open) {
        open.onclick = function () {
          var url = new URL(window.location.href);
          url.searchParams.set('dossier', dossier.id);
          fetch(API + '/prospect/appels/' + encodeURIComponent(call.id) + '/ordinateur', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + JWT, 'Content-Type': 'application/json' },
            body: '{}'
          }).catch(function () {});
          hide();
          window.open(url.toString(), '_blank', 'noopener');
        };
      }
    } else if (call.clientNom) {
      detail.textContent = call.clientNom + ' est un client, sans dossier Affaire pour ce numéro.';
    } else {
      detail.textContent = 'Contact inconnu.';
      if (create) {
        create.onclick = function () {
          fetch(API + '/prospect/appels/' + encodeURIComponent(call.id) + '/ordinateur', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + JWT, 'Content-Type': 'application/json' },
            body: '{}'
          }).catch(function () {});
          var url = new URL('prospect.php', window.location.href);
          url.searchParams.set('telephone', call.telephone || '');
          url.searchParams.set('prenom', call.annuairePrenom || '');
          url.searchParams.set('nom', call.annuaireNom || '');
          hide();
          window.open(url.toString(), '_blank', 'noopener');
        };
      }
    }
    box.hidden = false;
    box.classList.remove('is-hidden');
    box.style.display = 'flex';
    if (box.parentNode !== document.body) document.body.appendChild(box);
  }

  function ping(call) {
    if (!window.Notification || Notification.permission !== 'granted') return;
    var who = call.clientNom || person(call) || call.telephone || 'Numéro inconnu';
    try {
      var note = new Notification('Appel entrant', { body: who, tag: 'relation-' + call.id });
      note.onclick = function () { window.focus(); };
    } catch (e) {}
  }

  function incoming(row) {
    if (!row || row.direction === 'sortant' || !row.id) return false;
    var at = new Date(row.at).getTime();
    return !Number.isNaN(at) && (Date.now() - at) < 5 * 60 * 1000;
  }

  function ringing(row) {
    var at = new Date(row.at).getTime();
    return incoming(row) && !row.durationSec && (Date.now() - at) < 90 * 1000;
  }

  function tick() {
    if (!API || !JWT) return;
    Promise.all([
      get('/prospect/appels'),
      get('/affaire/dossiers').catch(function () { return []; })
    ]).then(function (pair) {
      var rows = pair[0] || [];
      var dossiers = Array.isArray(pair[1]) ? pair[1] : [];
      if (seen === null) {
        seen = loadSeen();
        var skipFresh = arrived();
        rows.forEach(function (row) {
          if (row.id && (skipFresh || row.ordinateur || !incoming(row))) seen[row.id] = true;
        });
      }
      var next = rows.filter(function (row) { return incoming(row) && !row.ordinateur && !seen[row.id]; })[0];
      rows.forEach(function (row) { if (row.id) seen[row.id] = true; });
      saveSeen(seen);
      if (next) {
        popup(next, matchDossier(dossiers, next.telephone));
        ping(next);
      }
    }).catch(function () {});
  }

  document.addEventListener('click', function (event) {
    if (!event.target.closest('[data-incoming-close]')) return;
    hide();
  });

  tick();
  setInterval(tick, 4000);
})();
