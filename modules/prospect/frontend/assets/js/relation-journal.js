/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-journal.js
 * RÔLE : Pages Offre et Note de Relation.
 */
(function initRelationJournal(global) {
  'use strict';

  var LABELS = { offre: 'Offre', devis: 'Devis', note: 'Note', sms: 'Texto', tel: 'Appel', mail: 'Mail', dossier: 'Dossier' };
  var fiches = [];
  var people = [];
  var templates = [];
  var PANELS = ['prospect-fiches', 'prospect-finder', 'prospect-client', 'relation-offre', 'relation-note', 'relation-fiche', 'relation-suivi', 'relation-chaine', 'relation-appels'];

  function request(path, options) {
    return global.ProspectRequest(path, options);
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

  function hideAll() {
    PANELS.forEach(function (id) {
      var node = document.getElementById(id);
      if (node) node.hidden = true;
    });
  }

  function show(id) {
    hideAll();
    var node = document.getElementById(id);
    if (node) node.hidden = false;
  }

  function ficheOptions() {
    return '<option value="">Choisir une entreprise</option>' + fiches.map(function (fiche) {
      return '<option value="' + esc(fiche.id) + '">' + esc(fiche.raisonSociale || 'Fiche') + '</option>';
    }).join('');
  }

  function contactsOf(id) {
    var fiche = fiches.find(function (item) { return item.id === id; });
    return (fiche && fiche.contacts) || [];
  }

  function contactOptions(id, emptyLabel) {
    return '<option value="">' + esc(emptyLabel) + '</option>' + contactsOf(id).map(function (contact) {
      var name = [contact.prenom, contact.nom].filter(Boolean).join(' ') || 'Contact';
      return '<option value="' + esc(contact.contactId) + '">' + esc(name) + '</option>';
    }).join('');
  }

  function firstGiven(value) {
    var raw = String(value || '').trim();
    if (raw && raw === raw.toUpperCase()) {
      raw = raw.toLowerCase().replace(/(^|[\s'-])([a-zà-ÿ])/g, function (_, sep, letter) {
        return sep + letter.toUpperCase();
      });
    }
    return raw.split(/[\s,]+/).filter(Boolean)[0] || '';
  }

  function contactName(contact) {
    return [firstGiven(contact.prenom), contact.nom].filter(Boolean).join(' ') || 'Contact';
  }

  function kindLabel(type) {
    if (type === 'client') return 'Client';
    if (type === 'fournisseur') return 'Fournisseur';
    return 'Prospect';
  }

  function phoneButton(row) {
    var digits = String(row.telephone || '').replace(/\D/g, '');
    if (digits.length < 8) return '—';
    return '<span class="prospect-call">' + esc(row.telephone)
      + '<button type="button" class="btn btn-outline btn-sm" data-call-phone="' + esc(row.telephone) + '"'
      + ' data-call-name="' + esc(contactName(row)) + '" data-call-fiche="' + esc(row.ficheId) + '"'
      + ' data-call-contact="' + esc(row.contactId) + '">Appeler</button></span>';
  }

  function paintPeople() {
    var host = document.getElementById('relation-offre-people');
    if (!host) return;
    if (!people.length) {
      host.innerHTML = '<p class="prospect-hint">Aucun contact avec e-mail ou téléphone.</p>';
      return;
    }
    var groups = [];
    people.forEach(function (row) {
      var key = row.gderpiClientId || row.ficheId || row.raisonSociale || '';
      var group = groups.find(function (item) { return item.key === key; });
      if (!group) {
        group = { key: key, raisonSociale: row.raisonSociale, type: row.type, ficheId: row.ficheId, rows: [] };
        groups.push(group);
      }
      if (row.type === 'client') group.type = 'client';
      if (!group.ficheId && row.ficheId) group.ficheId = row.ficheId;
      group.rows.push(row);
    });
    var body = groups.map(function (group) {
      return group.rows.map(function (row, index) {
        var company = index
          ? ''
          : '<td rowspan="' + group.rows.length + '"><span class="prospect-name">'
            + (group.ficheId
              ? '<button type="button" class="prospect-link" data-offre-fiche="' + esc(group.ficheId) + '">' + esc(group.raisonSociale || 'Entreprise') + '</button>'
              : esc(group.raisonSociale || 'Entreprise'))
            + '</span><span class="prospect-sub">' + esc(kindLabel(group.type)) + '</span></td>';
        var box = row.email
          ? '<input type="checkbox" data-campagne-fiche="' + esc(row.ficheId) + '" data-campagne-contact="' + esc(row.contactId) + '" data-campagne-client="' + esc(row.gderpiClientId) + '" data-campagne-email="' + esc(row.email) + '" data-campagne-prenom="' + esc(row.prenom) + '" data-campagne-nom="' + esc(row.nom) + '" data-campagne-type="' + esc(row.type) + '">'
          : '';
        var job = row.fonction ? '<span class="prospect-sub">' + esc(row.fonction) + '</span>' : '';
        return '<tr>'
          + '<td class="relation-offre-pick">' + box + '</td>'
          + company
          + '<td><span class="prospect-name">' + esc(contactName(row)) + '</span>' + job + '</td>'
          + '<td>' + phoneButton(row) + '</td>'
          + '<td>' + (row.email
            ? '<button type="button" class="prospect-link" data-prepare-mail data-prepare-fiche="' + esc(row.ficheId) + '" data-prepare-contact="' + esc(row.contactId) + '" data-prepare-email="' + esc(row.email) + '">' + esc(row.email) + '</button>'
            : '—') + '</td></tr>';
      }).join('');
    }).join('');
    host.innerHTML = '<div class="prospect-table-wrap"><table class="prospect-table relation-offre-table"><thead><tr>'
      + '<th></th><th>Entreprise</th><th>Contact</th><th>Téléphone</th><th>E-mail</th>'
      + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function loadPeople() {
    var host = document.getElementById('relation-offre-people');
    if (host) host.innerHTML = '<p class="prospect-hint">Chargement des contacts…</p>';
    return request('/campagnes/destinataires').then(function (body) {
      people = body.data || [];
      paintPeople();
    }).catch(function (error) {
      people = [];
      if (host) host.innerHTML = '<p class="prospect-hint is-error">' + esc(error.message || 'Contacts indisponibles.') + '</p>';
    });
  }

  function checkPeople(mode) {
    document.querySelectorAll('#relation-offre-people input[type="checkbox"]').forEach(function (box) {
      if (mode === 'none') box.checked = false;
      else if (mode === 'all') box.checked = true;
      else box.checked = box.getAttribute('data-campagne-type') === 'client';
    });
  }

  function applyTemplate() {
    var form = document.getElementById('relation-offre-form');
    if (!form || !form.templateId) return;
    var found = templates.find(function (item) { return item.id === form.templateId.value; });
    var manual = form.querySelector('[data-manual-mail]');
    if (manual) manual.hidden = !!found;
    if (form.sujet && found) form.sujet.value = found.sujet || '';
  }

  function fillTemplates() {
    var form = document.getElementById('relation-offre-form');
    if (!form || !form.templateId) return;
    var current = form.templateId.value;
    form.templateId.innerHTML = '<option value="">Manuel</option>' + templates.map(function (item) {
      return '<option value="' + esc(item.id) + '">' + esc(item.nom) + '</option>';
    }).join('');
    if (current && templates.some(function (item) { return item.id === current; })) form.templateId.value = current;
    else form.templateId.value = '';
    applyTemplate();
  }

  function loadTemplates() {
    if (templates.length) {
      fillTemplates();
      return;
    }
    request('/modeles').then(function (body) {
      templates = body.data || [];
      fillTemplates();
    }).catch(function (error) {
      status('relation-offre-status', error.message || 'Modèles indisponibles.', true);
    });
  }

  function fillCompanies() {
    var form = document.getElementById('relation-note-form');
    if (!form || !form.ficheId) return;
    var current = form.ficheId.value;
    form.ficheId.innerHTML = ficheOptions();
    if (current && fiches.some(function (item) { return item.id === current; })) form.ficheId.value = current;
    fillContacts(form, 'Choisir un interlocuteur');
  }

  function fillContacts(form, emptyLabel) {
    if (!form || !form.contactId) return;
    var current = form.contactId.value;
    form.contactId.innerHTML = contactOptions(form.ficheId.value, emptyLabel);
    if (current) form.contactId.value = current;
  }

  function loadFiches() {
    return request('/fiches').then(function (body) {
      fiches = body.data || [];
      fillCompanies();
    }).catch(function () {
      fillCompanies();
    });
  }

  function row(item) {
    var who = [item.clientNom, item.contactNom].filter(Boolean).join(' — ');
    var liens = (item.liens || []).map(function (lien) { return lien.numero; }).filter(Boolean).join(', ');
    return '<article class="relation-row">'
      + '<p><strong>' + esc(LABELS[item.kind] || item.kind) + '</strong> '
      + esc(when(item.at)) + '</p>'
      + (item.titre ? '<p>' + esc(item.titre) + '</p>' : '')
      + (who ? '<p class="prospect-hint">' + esc(who) + '</p>' : '')
      + (item.detail ? '<p class="prospect-hint">' + esc(item.detail) + '</p>' : '')
      + (liens ? '<p class="prospect-hint">' + esc(liens) + '</p>' : '')
      + '</article>';
  }

  function paint(hostId, items, empty) {
    var host = document.getElementById(hostId);
    if (!host) return;
    host.innerHTML = items.length
      ? items.map(row).join('')
      : '<p class="prospect-hint">' + esc(empty) + '</p>';
  }

  function loadList(kind, hostId, empty) {
    var host = document.getElementById(hostId);
    if (host) host.innerHTML = '<p class="prospect-hint">Chargement…</p>';
    return request('/envois?kind=' + encodeURIComponent(kind)).then(function (body) {
      paint(hostId, body.data || [], empty);
    }).catch(function (error) {
      if (host) host.innerHTML = '<p class="prospect-hint is-error">' + esc(error.message || 'Liste indisponible.') + '</p>';
    });
  }

  function status(id, text, error) {
    var node = document.getElementById(id);
    if (!node) return;
    node.textContent = text || '';
    node.className = 'prospect-hint prospect-client-wide' + (error ? ' is-error' : '');
  }

  function bindForm(formId, kind, statusId, reload) {
    var form = document.getElementById(formId);
    if (!form) return;
    form.addEventListener('change', function (event) {
      if (event.target.name !== 'ficheId') return;
      fillContacts(form, kind === 'note' ? 'Choisir un interlocuteur' : 'Sans contact');
    });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      status(statusId, '');
      var lienNumero = form.lienNumero ? form.lienNumero.value.trim() : '';
      var lienKind = form.lienKind ? form.lienKind.value : '';
      if (lienNumero && !lienKind) {
        status(statusId, 'Choisissez le type de numéro.', true);
        if (button) button.disabled = false;
        return;
      }
      request('/envois', {
        method: 'POST',
        body: {
          kind: kind,
          ficheId: form.ficheId.value,
          contactId: form.contactId.value,
          titre: form.titre ? form.titre.value : '',
          detail: form.detail.value,
          lienKind: lienKind,
          lienNumero: lienNumero
        }
      }).then(function (body) {
        status(statusId, body.message || 'Enregistré.', false);
        if (form.titre) form.titre.value = '';
        form.detail.value = '';
        if (form.lienNumero) form.lienNumero.value = '';
        if (form.lienKind) form.lienKind.value = '';
        return reload();
      }).catch(function (error) {
        status(statusId, error.message || 'Enregistrement impossible.', true);
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  }

  function bind() {
    document.addEventListener('click', function (event) {
      var openFiche = event.target.closest('[data-offre-fiche]');
      if (openFiche) {
        document.dispatchEvent(new CustomEvent('prospect:open-fiche', {
          detail: { id: openFiche.getAttribute('data-offre-fiche'), from: 'relation-offre' }
        }));
        return;
      }
      var button = event.target.closest('[data-relation]');
      if (!button) return;
      document.querySelectorAll('[data-relation]').forEach(function (node) {
        node.classList.toggle('is-active', node === button);
      });
      var view = button.getAttribute('data-relation');
      if (view === 'suivi') {
        show('relation-suivi');
        if (global.RelationPlace) global.RelationPlace({ vue: 'suivi' });
        document.dispatchEvent(new CustomEvent('relation:suivi', {
          detail: { q: button.getAttribute('data-suivi-q') || '' }
        }));
        return;
      }
      if (view === 'offre') {
        show('relation-offre');
        if (global.RelationPlace) global.RelationPlace({ vue: 'offre' });
        loadFiches();
        loadPeople();
        loadTemplates();
        loadList('offre,devis', 'relation-offre-list', 'Aucune offre pour le moment.');
        return;
      }
      if (view === 'note') {
        show('relation-note');
        if (global.RelationPlace) global.RelationPlace({ vue: 'note' });
        loadFiches();
        loadList('note,tel,sms', 'relation-note-list', 'Aucune note pour le moment.');
        return;
      }
      if (view === 'appels') {
        show('relation-appels');
        if (global.RelationPlace) global.RelationPlace({ vue: 'appels' });
        document.dispatchEvent(new CustomEvent('relation:appels'));
        return;
      }
      if (view === 'chaine') {
        show('relation-chaine');
        if (global.RelationPlace) global.RelationPlace({ vue: 'chaine' });
        var numero = button.getAttribute('data-chaine-q') || '';
        button.removeAttribute('data-chaine-q');
        document.dispatchEvent(new CustomEvent('relation:chaine', { detail: { q: numero } }));
        return;
      }
      show('prospect-fiches');
      if (global.RelationPlace) global.RelationPlace({});
    });
    var offerRefresh = document.getElementById('relation-offre-refresh');
    if (offerRefresh) offerRefresh.addEventListener('click', function () {
      loadList('offre,devis', 'relation-offre-list', 'Aucune offre pour le moment.');
    });
    var noteRefresh = document.getElementById('relation-note-refresh');
    if (noteRefresh) noteRefresh.addEventListener('click', function () {
      loadList('note,tel,sms', 'relation-note-list', 'Aucune note pour le moment.');
    });
    var offerForm = document.getElementById('relation-offre-form');
    if (offerForm) {
      offerForm.addEventListener('change', function (event) {
        if (event.target.name === 'templateId') applyTemplate();
      });
      offerForm.addEventListener('submit', function (event) {
        event.preventDefault();
        var chosen = Array.prototype.slice.call(document.querySelectorAll('#relation-offre-people input:checked')).map(function (box) {
          return {
            ficheId: box.getAttribute('data-campagne-fiche'),
            contactId: box.getAttribute('data-campagne-contact'),
            gderpiClientId: box.getAttribute('data-campagne-client'),
            email: box.getAttribute('data-campagne-email'),
            prenom: box.getAttribute('data-campagne-prenom'),
            nom: box.getAttribute('data-campagne-nom')
          };
        });
        var button = offerForm.querySelector('button[type="submit"]');
        if (button) button.disabled = true;
        var sheet = offerForm.querySelector('[contenteditable]');
        var corps = sheet ? sheet.innerHTML : '';
        if (!offerForm.templateId.value) {
          var plain = corps.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
          if (!plain || !(offerForm.sujet && offerForm.sujet.value.trim())) {
            status('relation-offre-status', 'Indiquez l\'objet et le message.', true);
            if (button) button.disabled = false;
            return;
          }
        }
        status('relation-offre-status', '');
        request('/campagnes', {
          method: 'POST',
          body: {
            templateId: offerForm.templateId.value,
            sujet: offerForm.sujet.value,
            corps: corps,
            pieces: offerForm._pieces || [],
            contacts: chosen
          }
        }).then(function (body) {
          status('relation-offre-status', body.message || 'Offre envoyée.', false);
          ((body.data && body.data.fiches) || []).forEach(function (fiche) {
            document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: fiche }));
          });
          return loadList('offre,devis', 'relation-offre-list', 'Aucune offre pour le moment.');
        }).catch(function (error) {
          status('relation-offre-status', error.message || 'Campagne non envoyée.', true);
        }).then(function () {
          if (button) button.disabled = false;
        });
      });
    }
    var clientsButton = document.getElementById('relation-offre-clients');
    if (clientsButton) clientsButton.addEventListener('click', function () { checkPeople('client'); });
    var allButton = document.getElementById('relation-offre-all');
    if (allButton) allButton.addEventListener('click', function () { checkPeople('all'); });
    var noneButton = document.getElementById('relation-offre-none');
    if (noneButton) noneButton.addEventListener('click', function () { checkPeople('none'); });
    bindForm('relation-note-form', 'note', 'relation-note-status', function () {
      return loadList('note,tel,sms', 'relation-note-list', 'Aucune note pour le moment.');
    });
    var here = new URLSearchParams(window.location.search);
    var vue = here.get('vue');
    if (vue === 'suivi') {
      document.querySelectorAll('[data-relation]').forEach(function (node) {
        node.classList.toggle('is-active', node.getAttribute('data-relation') === 'suivi');
      });
      show('relation-suivi');
    } else if (vue === 'offre' || vue === 'note' || vue === 'chaine' || vue === 'appels') {
      var saved = document.querySelector('[data-relation="' + vue + '"]');
      if (saved) saved.click();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
