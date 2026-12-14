/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-client.js
 * RÔLE : Page client pour envoyer un modèle Prospect au contact choisi.
 */
(function initProspectClient(global) {
  'use strict';

  var byId = {};
  var templates = [];
  var ficheId = '';
  var returnFrom = 'prospect-fiches';

  function request(path, options) {
    return global.ProspectRequest(path, options);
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

  function page() {
    return el('prospect-client');
  }

  function form() {
    return el('prospect-client-form');
  }

  function status(text, error) {
    var node = el('prospect-client-status');
    if (!node) return;
    node.textContent = text || '';
    node.className = 'prospect-hint prospect-client-wide' + (error ? ' is-error' : '');
  }

  function contactName(contact) {
    return [contact.prenom, contact.nom].filter(Boolean).join(' ') || 'Contact';
  }

  function fillContacts(fiche) {
    var box = form();
    if (!box || !box.contactId) return;
    var people = (fiche && fiche.contacts) || [];
    var html = '<option value="">Choisir un contact</option>' + people.map(function (contact) {
      var mail = contact.email || '';
      var label = contactName(contact) + (mail ? ' — ' + mail : ' — sans e-mail');
      return '<option value="' + esc(contact.contactId) + '"' + (mail ? '' : ' disabled') + '>' + esc(label) + '</option>';
    }).join('');
    var current = box.contactId.value;
    box.contactId.innerHTML = html;
    if (current && people.some(function (item) { return item.contactId === current && item.email; })) {
      box.contactId.value = current;
    }
  }

  function applyTemplate() {
    var box = form();
    if (!box) return;
    var id = box.templateId ? box.templateId.value : '';
    var found = templates.find(function (item) { return item.id === id; });
    var manual = box.querySelector('[data-manual-mail]');
    var preview = box.querySelector('[data-model-preview]');
    var note = box.querySelector('[data-model-note]');
    if (manual) manual.hidden = !!found;
    if (preview) preview.hidden = !found;
    if (note) note.hidden = !found;
    if (found) box.sujet.value = found.sujet || '';
    if (box.apercu) box.apercu.value = found ? (found.texte || '') : '';
  }

  function fillTemplates() {
    var box = form();
    if (!box || !box.templateId) return;
    var html = '<option value="">Manuel</option>' + templates.map(function (item) {
      return '<option value="' + esc(item.id) + '">' + esc(item.nom) + '</option>';
    }).join('');
    var current = box.templateId.value;
    box.templateId.innerHTML = html;
    if (current && templates.some(function (item) { return item.id === current; })) box.templateId.value = current;
    else box.templateId.value = '';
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
      status(error.message || 'Modèles indisponibles.', true);
    });
  }

  function show(on) {
    var home = el('prospect-fiches');
    var finder = el('prospect-finder');
    var client = page();
    if (client) client.hidden = !on;
    if (on) {
      if (home) home.hidden = true;
      if (finder) finder.hidden = true;
      ['relation-fiche', 'relation-offre', 'relation-note'].forEach(function (id) {
        var node = el(id);
        if (node) node.hidden = true;
      });
    } else if (returnFrom === 'relation-offre') {
      var offre = el('relation-offre');
      if (home) home.hidden = true;
      if (offre) offre.hidden = false;
    } else if (returnFrom === 'relation-fiche') {
      document.dispatchEvent(new CustomEvent('prospect:open-fiche', {
        detail: { id: ficheId, from: 'prospect-fiches' }
      }));
    } else if (home) {
      home.hidden = false;
      if (global.RelationPlace) global.RelationPlace({});
    }
  }

  function open(id, contactId, from) {
    var fiche = byId[id];
    var client = page();
    var box = form();
    if (!fiche || !client || !box) return;
    ficheId = id;
    returnFrom = from || 'prospect-fiches';
    var title = el('prospect-client-title');
    if (title) title.textContent = fiche.raisonSociale || 'Page client';
    var meta = el('prospect-client-meta');
    if (meta) {
      var where = [fiche.adresse, fiche.codePostal, fiche.ville].filter(Boolean).join(' ');
      meta.textContent = where || 'Envoyez un modèle au contact choisi.';
    }
    status('');
    fillContacts(fiche);
    if (contactId && box.contactId) box.contactId.value = contactId;
    if (!box.contactId || !box.contactId.value) {
      status('Choisissez un contact qui a un e-mail.', true);
    }
    loadTemplates();
    show(true);
    document.dispatchEvent(new CustomEvent('prospect:place', {
      detail: { vue: 'client', fiche: ficheId, contact: contactId || '' }
    }));
  }

  function bind() {
    document.addEventListener('prospect:fiches', function (event) {
      byId = {};
      ((event.detail && event.detail.fiches) || []).forEach(function (fiche) {
        byId[fiche.id] = fiche;
      });
      if (ficheId && byId[ficheId] && page() && !page().hidden) fillContacts(byId[ficheId]);
    });
    document.addEventListener('prospect:prepare-mail', function (event) {
      var detail = event.detail || {};
      open(detail.ficheId || '', detail.contactId || '', detail.from || 'prospect-fiches');
    });
    document.addEventListener('click', function (event) {
      var button = event.target.closest('[data-client-page]');
      if (button) {
        open(button.getAttribute('data-client-page') || '', '', 'relation-fiche');
        return;
      }
      if (event.target.closest('#prospect-client-back')) show(false);
    });
    document.addEventListener('change', function (event) {
      if (event.target && event.target.name === 'templateId' && event.target.closest('#prospect-client-form')) {
        applyTemplate();
      }
    });
    var here = new URLSearchParams(window.location.search);
    if (here.get('vue') === 'client' && here.get('fiche')) {
      var savedFiche = here.get('fiche');
      var savedContact = here.get('contact') || '';
      document.addEventListener('prospect:fiches', function openSaved() {
        document.removeEventListener('prospect:fiches', openSaved);
        open(savedFiche, savedContact, 'prospect-fiches');
      });
    }
    document.addEventListener('submit', function (event) {
      var box = event.target.closest('#prospect-client-form');
      if (!box || !ficheId) return;
      event.preventDefault();
      var button = box.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      var sheet = box.querySelector('[contenteditable]');
      var corps = sheet ? sheet.innerHTML : '';
      if (!box.templateId.value) {
        var plain = corps.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
        if (!plain || !(box.sujet && box.sujet.value.trim())) {
          status('Indiquez l\'objet et le message.', true);
          if (button) button.disabled = false;
          return;
        }
      }
      status('');
      request('/fiches/' + encodeURIComponent(ficheId) + '/courriers', {
        method: 'POST',
        body: {
          contactId: box.contactId.value,
          templateId: box.templateId.value,
          sujet: box.sujet.value,
          corps: corps,
          pieces: box._pieces || []
        }
      }).then(function (body) {
        status(body.message || 'Mail envoyé.', false);
        if (body.data) document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: body.data }));
      }).catch(function (error) {
        status(error.message || 'Envoi impossible.', true);
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
