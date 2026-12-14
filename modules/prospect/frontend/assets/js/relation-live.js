/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-live.js
 * RÔLE : Pop-up d'un appel entrant, avec ouverture du dossier dans un nouvel onglet.
 */
(function initRelationLive(global) {
  'use strict';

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

  function paint(call) {
    var button = document.querySelector('[data-relation="suivi"]');
    if (!button) return;
    if (!call || !call.clientNom) {
      button.textContent = 'Suivi';
      button.removeAttribute('data-suivi-q');
      button.classList.remove('is-live');
      return;
    }
    button.textContent = 'Suivi · ' + call.clientNom;
    button.setAttribute('data-suivi-q', call.clientNom);
    button.classList.add('is-live');
  }

  function person(call) {
    return [call.annuairePrenom, call.annuaireNom].filter(Boolean).join(' ') || call.contactNom || '';
  }

  function hide() {
    var box = document.getElementById('relation-incoming');
    if (!box) return;
    box.hidden = true;
    box.style.display = '';
  }

  function arrived() {
    var here = new URLSearchParams(global.location.search);
    return here.has('fiche') || here.has('telephone');
  }

  function popup(call) {
    var box = document.getElementById('relation-incoming');
    var who = document.getElementById('relation-incoming-who');
    var detail = document.getElementById('relation-incoming-detail');
    var open = document.getElementById('relation-incoming-open');
    var create = document.getElementById('relation-incoming-create');
    if (!box || !who || !detail) return;
    var name = call.clientNom || person(call) || call.telephone || 'Numéro inconnu';
    who.textContent = name;
    if (open) open.hidden = !call.ficheId;
    if (create) create.hidden = !!call.ficheId;
    if (call.ficheId) {
      detail.textContent = 'Client déjà enregistré.';
      if (open) {
        open.onclick = function () {
          var url = new URL(window.location.href);
          url.searchParams.set('fiche', call.ficheId);
          if (global.ProspectRequest) {
            global.ProspectRequest('/appels/' + encodeURIComponent(call.id) + '/ordinateur', {
              method: 'POST',
              body: {}
            }).catch(function () {});
          }
          hide();
          window.open(url.toString(), '_blank', 'noopener');
        };
      }
    } else {
      detail.textContent = 'Contact inconnu.';
      if (create) {
        create.onclick = function () {
          if (global.ProspectRequest && call.id) {
            global.ProspectRequest('/appels/' + encodeURIComponent(call.id) + '/ordinateur', {
              method: 'POST',
              body: {}
            }).catch(function () {});
          }
          var creator = document.getElementById('prospect-create-contact');
          if (creator) creator.click();
          var form = document.getElementById('prospect-contact-form');
          if (form) {
            if (form.telephone) form.telephone.value = call.telephone || '';
            if (form.prenom) form.prenom.value = call.annuairePrenom || '';
            if (form.nom) form.nom.value = call.annuaireNom || '';
          }
          hide();
        };
      }
    }
    box.hidden = false;
    box.style.display = 'flex';
    if (box.parentNode !== document.body) document.body.appendChild(box);
  }

  function ping(call) {
    if (!global.Notification || Notification.permission !== 'granted') return;
    try {
      var note = new Notification('Appel entrant', {
        body: call.clientNom || person(call) || call.telephone || 'Numéro inconnu',
        tag: 'relation-' + call.id
      });
      note.onclick = function () { global.focus(); };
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
    if (!global.ProspectRequest) return;
    global.ProspectRequest('/appels', { cache: 'no-store' }).then(function (body) {
      var rows = body.data || [];
      var fresh = rows.filter(function (row) {
        var at = new Date(row.at).getTime();
        return row.clientNom && !Number.isNaN(at) && (Date.now() - at) < 30 * 60 * 1000;
      })[0];
      paint(fresh || null);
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
        popup(next);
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
})(window);
