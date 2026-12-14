/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-assist.js
 * RÔLE : Assistant à droite, préremplit le formulaire de recherche.
 */
(function initProspectAssist(global) {
  'use strict';

  var FIELDS = [
    'q', 'code_postal', 'departement', 'region', 'activite',
    'section_activite_principale', 'categorie_entreprise', 'ca_min', 'ca_max', 'etat'
  ];
  var ADVANCED = [
    'region', 'section_activite_principale', 'tranche_effectif_salarie',
    'categorie_entreprise', 'ca_min', 'ca_max'
  ];

  function cfg() {
    return global.PROSPECT_CONFIG || {};
  }

  function el(id) {
    return document.getElementById(id);
  }

  function postAssist(besoin) {
    var base = String(cfg().apiBase || '').replace(/\/$/, '');
    var headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (cfg().jwt) headers.Authorization = 'Bearer ' + cfg().jwt;
    return fetch(base + '/prospect/assist', {
      method: 'POST',
      credentials: 'include',
      headers: headers,
      body: JSON.stringify({ besoin: besoin })
    }).then(function (res) {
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

  function clearForm() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-prospect]'), function (node) {
      if (node.type === 'checkbox') node.checked = false;
      else if (node.getAttribute('data-prospect') === 'etat') node.value = 'A';
      else node.value = '';
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-effectif]'), function (box) {
      box.checked = false;
    });
    var hint = el('prospect-naf-hint');
    if (hint) {
      hint.textContent = '';
      hint.hidden = true;
    }
  }

  function field(key) {
    return document.querySelector('[data-prospect="' + key + '"]');
  }

  function openDrop(id) {
    var node = el(id);
    var drop = node && node.closest('details');
    if (drop) drop.open = true;
  }

  function applyCriteria(criteria) {
    clearForm();
    FIELDS.forEach(function (key) {
      var node = field(key);
      if (node && criteria[key]) node.value = criteria[key];
    });
    String(criteria.tranche_effectif_salarie || '').split(',').forEach(function (code) {
      var box = document.querySelector('[data-effectif="' + code + '"]');
      if (box) box.checked = true;
    });
    var hint = el('prospect-naf-hint');
    if (hint && criteria.activite_label) {
      hint.textContent = criteria.activite_label;
      hint.hidden = false;
    }
    var advanced = ADVANCED.some(function (key) { return criteria[key]; });
    if (advanced) {
      var mode = el('prospect-mode-advanced');
      if (mode) mode.click();
      if (criteria.tranche_effectif_salarie || criteria.categorie_entreprise || criteria.ca_min || criteria.ca_max) {
        openDrop('prospect-effectif');
      }
      if (criteria.region) openDrop('prospect-region');
      if (criteria.section_activite_principale) openDrop('prospect-section');
    }
    var panel = el('prospect-advanced');
    if (panel) panel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setAssistStatus(message, isError) {
    var node = el('prospect-assist-status');
    if (!node) return;
    node.textContent = message || '';
    node.className = 'prospect-hint' + (isError ? ' is-error' : '');
  }

  function bind() {
    var button = el('prospect-assist-go');
    var input = el('prospect-besoin');
    if (!button || !input) return;
    button.addEventListener('click', function () {
      var besoin = String(input.value || '').trim();
      if (besoin.length < 8) {
        setAssistStatus('Décrivez le besoin en quelques mots.', true);
        return;
      }
      button.disabled = true;
      setAssistStatus('Préparation des critères…', false);
      postAssist(besoin).then(function (body) {
        var data = body.data || {};
        applyCriteria(data.criteria || {});
        setAssistStatus(data.summary || 'Critères prêts. Lancez la recherche.', false);
        var main = el('prospect-status');
        if (main) {
          main.textContent = 'Critères prêts. Vous pouvez les ajuster, puis lancer la recherche.';
          main.className = 'prospect-status';
        }
      }).catch(function (error) {
        setAssistStatus(error.message || 'Assistant indisponible.', true);
      }).then(function () {
        button.disabled = false;
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})(window);
