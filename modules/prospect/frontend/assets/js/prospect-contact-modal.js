/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-contact-modal.js
 * RÔLE : Modal d'ajout et de modification d'un contact de fiche prospect.
 */
(function initProspectContactModal(global) {
  'use strict';

  function request(path, options) {
    return global.ProspectRequest(path, options);
  }

  function modal() {
    return document.getElementById('prospect-contact-modal');
  }

  function form() {
    return document.getElementById('prospect-contact-form');
  }

  function close() {
    var node = modal();
    if (node) node.hidden = true;
  }

  function status(text) {
    var node = document.getElementById('prospect-contact-status');
    if (node) node.textContent = text || '';
  }

  function digits(value) {
    return String(value || '').replace(/\D/g, '');
  }

  function syncCall() {
    var node = form();
    var button = document.getElementById('prospect-contact-call');
    if (!node || !button) return;
    button.hidden = digits(node.telephone.value).length < 8;
  }

  function fillCompanies(selected) {
    var node = form();
    if (!node || !node.companyId) return;
    global.ProspectRequest('/fiches').then(function (body) {
      var rows = body.data || [];
      node.companyId.innerHTML = '<option value="">Choisir une entreprise</option>' + rows.map(function (fiche) {
        return '<option value="' + String(fiche.id || '').replace(/"/g, '&quot;') + '">'
          + String(fiche.raisonSociale || 'Entreprise').replace(/</g, '&lt;') + '</option>';
      }).join('');
      if (selected) node.companyId.value = selected;
    }).catch(function () {});
  }

  function open(button, editing) {
    var node = form();
    var box = modal();
    if (!node || !box) return;
    var title = document.getElementById('prospect-contact-title');
    var company = document.getElementById('prospect-contact-company');
    var creating = !editing && button.hasAttribute('data-contact-create');
    if (company) company.hidden = !creating;
    if (creating) fillCompanies('');
    node.ficheId.value = creating ? '' : (button.getAttribute(editing ? 'data-contact-edit' : 'data-contact-add') || '');
    node.contactId.value = editing ? (button.getAttribute('data-contact-id') || '') : '';
    node.prenom.value = editing ? (button.getAttribute('data-prenom') || '') : '';
    node.nom.value = editing ? (button.getAttribute('data-nom') || '') : '';
    node.service.value = editing ? (button.getAttribute('data-service') || 'autre') : 'dirigeant';
    node.fonction.value = editing ? (button.getAttribute('data-fonction') || '') : '';
    node.email.value = editing ? (button.getAttribute('data-email') || '') : '';
    node.telephone.value = editing ? (button.getAttribute('data-telephone') || '') : '';
    if (title) title.textContent = editing ? 'Modifier le contact' : 'Créer un contact';
    status('');
    syncCall();
    box.hidden = false;
    if (creating) node.companyId.focus();
    else node.prenom.focus();
  }

  function showCalls() {
    var host = document.getElementById('prospect-contact-calls');
    if (!host) return;
    host.hidden = false;
    host.innerHTML = '<p class="prospect-hint">Chargement des appels…</p>';
    request('/appels').then(function (body) {
      var rows = body.data || [];
      if (!rows.length) {
        host.innerHTML = '<p class="prospect-hint">Aucun appel sur le téléphone.</p>';
        return;
      }
      host.innerHTML = rows.slice(0, 8).map(function (row) {
        var who = [row.annuairePrenom, row.annuaireNom].filter(Boolean).join(' ') || row.contactNom || 'Nom inconnu';
        var fresh = !row.durationSec ? 'En cours ou juste passé' : (row.direction === 'sortant' ? 'Sortant' : 'Entrant');
        return '<button type="button" class="btn btn-outline btn-sm" data-call-use'
          + ' data-phone="' + String(row.telephone || '').replace(/"/g, '&quot;') + '"'
          + ' data-prenom="' + String(row.annuairePrenom || '').replace(/"/g, '&quot;') + '"'
          + ' data-nom="' + String(row.annuaireNom || '').replace(/"/g, '&quot;') + '">'
          + String(row.telephone || '') + ' · ' + who + ' · ' + fresh + '</button>';
      }).join(' ');
    }).catch(function (error) {
      host.innerHTML = '<p class="prospect-hint is-error">' + (error.message || 'Appels indisponibles.') + '</p>';
    });
  }

  function bind() {
    document.addEventListener('click', function (event) {
      var add = event.target.closest('[data-contact-add], [data-contact-create]');
      if (add) {
        open(add, false);
        return;
      }
      var taken = event.target.closest('[data-call-use]');
      if (taken) {
        var creator = document.getElementById('prospect-create-contact');
        if (creator) open(creator, false);
        var picked = form();
        if (!picked) return;
        picked.telephone.value = taken.getAttribute('data-phone') || '';
        picked.prenom.value = taken.getAttribute('data-prenom') || '';
        picked.nom.value = taken.getAttribute('data-nom') || '';
        syncCall();
        status(picked.prenom.value || picked.nom.value
          ? 'Numéro et nom repris du téléphone.'
          : 'Numéro repris. Ce contact n\'est pas dans le téléphone.');
        return;
      }
      if (event.target.closest('#prospect-contact-from-call')) {
        showCalls();
        return;
      }
      if (event.target.closest('#prospect-contact-call')) {
        var current = form();
        if (!current) return;
        var who = [current.prenom.value, current.nom.value].filter(Boolean).join(' ');
        global.ProspectRequest('/appels/proposer', {
          method: 'POST',
          body: {
            telephone: current.telephone.value,
            nom: who,
            ficheId: current.ficheId.value || (current.companyId ? current.companyId.value : '')
          }
        }).then(function (body) {
          status(body.message || 'Appel proposé sur le téléphone.');
        }).catch(function (error) {
          status(error.message || 'Appel non proposé.');
        });
        return;
      }
      var edit = event.target.closest('[data-contact-edit]');
      if (edit) {
        open(edit, true);
        return;
      }
      if (event.target.closest('[data-contact-close]')) close();
    });

    var node = form();
    if (!node) return;
    node.telephone.addEventListener('input', syncCall);
    node.addEventListener('submit', function (event) {
      event.preventDefault();
      var button = node.querySelector('button[type="submit"]');
      button.disabled = true;
      status('');
      var ficheId = node.ficheId.value || (node.companyId ? node.companyId.value : '');
      if (!ficheId) {
        status('Choisissez une entreprise.');
        button.disabled = false;
        return;
      }
      request('/fiches/' + encodeURIComponent(ficheId) + '/contacts', {
        method: 'POST',
        body: {
          contactId: node.contactId.value,
          prenom: node.prenom.value,
          nom: node.nom.value,
          service: node.service.value,
          fonction: node.fonction.value,
          email: node.email.value,
          telephone: node.telephone.value
        }
      }).then(function (body) {
        close();
        document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: body.data }));
      }).catch(function (error) {
        status(error.message || 'Contact non enregistré.');
      }).then(function () {
        button.disabled = false;
      });
    });
  }

  function fromCall() {
    var here = new URLSearchParams(window.location.search);
    var telephone = here.get('telephone') || '';
    if (!telephone) return;
    var creator = document.getElementById('prospect-create-contact');
    if (creator) creator.click();
    var node = form();
    if (!node) return;
    node.telephone.value = telephone;
    node.prenom.value = here.get('prenom') || '';
    node.nom.value = here.get('nom') || '';
    syncCall();
    status('Numéro repris de l\'appel.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { bind(); fromCall(); });
  else { bind(); fromCall(); }
})(window);
