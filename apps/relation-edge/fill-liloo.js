/**
 * FICHIER : apps/relation-edge/fill-liloo.js
 * RÔLE : Saisit le contact Relation dans le formulaire de création Li-Loo.
 */
(function () {
  'use strict';

  var map = globalThis.RelationLilooMap;
  var KEY = 'lilooContact';
  var CREATE_PATH = '/user/contacts/create';
  var payload = null;
  var busy = false;
  var queued = '';
  var shadow = null;

  var TEXT = {
    nomUsage: 'input[id$="__commonName__input_"]',
    nomNaissance: 'input[id$="__birthLastName__input_"]',
    prenom: 'input[id$="__firstName__input_"]',
    email: 'input[id$="__email__input_"]',
    telephone: '#pane-details input[autocomplete="tel-national"], #pane-details input[placeholder="N° de téléphone"]',
    dateNaissance: 'input[id$="__birthDate__input_"]',
    villeNaissance: 'input[id$="__birthCity__input_"]',
    codePostalNaissance: 'input[id$="__birthCityZipCode__input_"]',
    adresse: 'input[id$="__address__input_"]',
    complementAdresse: 'input[id$="__addressComplement__input_"]',
    ville: 'input[id$="__addressCity__input_"]',
    codePostal: 'input[id$="__addressCityZipCode__input_"]'
  };

  var SELECTS = {
    titre: 'input[id$="__title__input_"]',
    nationalite: 'input[id$="__citizenshipCountry__input_"]',
    paysNaissance: 'input[id$="__birthCountry__input_"]',
    pays: 'input[id$="__addressCountry__input_"]'
  };

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function onCreatePage() {
    return location.pathname.replace(/\/+$/, '') === CREATE_PATH;
  }

  function query(selector) {
    return document.querySelector(selector);
  }

  function setNative(input, value) {
    var proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    proto.set.call(input, value);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setText(selector, value) {
    if (!value) return;
    var input = query(selector);
    if (!input) return;
    if (input.value === value) return;
    input.focus();
    setNative(input, value);
    input.blur();
  }

  function shownLabel(input) {
    var select = input && input.closest('.el-select');
    var node = select && select.querySelector('.el-select__placeholder span');
    if (!node) return '';
    if (node.closest('.el-select__placeholder').classList.contains('is-transparent')) return '';
    return node.textContent.replace(/\s+/g, ' ').trim();
  }

  function visibleOptions() {
    return Array.prototype.filter.call(document.querySelectorAll('.el-select-dropdown__item'), function (item) {
      if (item.classList.contains('is-disabled')) return false;
      var popper = item.closest('.el-popper') || item.closest('.el-select-dropdown');
      if (!popper) return false;
      var style = getComputedStyle(popper);
      return style.display !== 'none' && style.visibility !== 'hidden' && popper.getAttribute('aria-hidden') !== 'true';
    });
  }

  function findOption(label) {
    var needle = label.toLowerCase();
    var items = visibleOptions();
    var exact = items.find(function (item) {
      return item.textContent.replace(/\s+/g, ' ').trim().toLowerCase() === needle;
    });
    if (exact) return exact;
    return items.find(function (item) {
      return item.textContent.replace(/\s+/g, ' ').trim().toLowerCase().indexOf(needle) === 0;
    }) || null;
  }

  async function choose(selector, label) {
    if (!label) return;
    var input = query(selector);
    if (!input) return;
    if (shownLabel(input).toLowerCase() === label.toLowerCase()) return;
    var wrapper = input.closest('.el-select') && input.closest('.el-select').querySelector('.el-select__wrapper');
    if (!wrapper) return;
    wrapper.click();
    await sleep(60);
    if (!input.readOnly) setNative(input, label);
    for (var i = 0; i < 16; i += 1) {
      var option = findOption(label);
      if (option) {
        option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        option.click();
        await sleep(40);
        return;
      }
      await sleep(90);
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }

  function commitDate(value) {
    if (!value) return;
    var input = query(TEXT.dateNaissance);
    if (!input || input.value === value) return;
    input.focus();
    setNative(input, value);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    input.blur();
  }

  function setRepresented(on) {
    if (!on) return;
    var labels = document.querySelectorAll('#pane-details .el-checkbox');
    for (var i = 0; i < labels.length; i += 1) {
      if (labels[i].textContent.indexOf('Ce contact est représenté') === -1) continue;
      var input = labels[i].querySelector('input');
      if (input && !input.checked) input.click();
    }
  }

  function coordinatesOpen() {
    var pane = document.getElementById('pane-coordinates');
    if (!pane) return false;
    return pane.getAttribute('aria-hidden') !== 'true' && getComputedStyle(pane).display !== 'none';
  }

  function nextKey(sentAt) {
    return 'gdri-liloo-next:' + sentAt;
  }

  async function fill(contact, sentAt) {
    var ready = false;
    for (var i = 0; i < 25; i += 1) {
      if (query(TEXT.nomUsage)) {
        ready = true;
        break;
      }
      await sleep(200);
    }
    if (!ready) return 'Formulaire pas encore affiché.';
    setText(TEXT.nomUsage, contact.nomUsage);
    setText(TEXT.nomNaissance, contact.nomNaissance);
    setText(TEXT.prenom, contact.prenom);
    setText(TEXT.email, contact.email);
    setText(TEXT.telephone, contact.telephone);
    await choose(SELECTS.titre, contact.titre);
    setRepresented(contact.represente);
    if (!map.hasStep2(contact)) return 'Identité saisie. L’enregistrement reste à faire.';
    if (!coordinatesOpen() && contact.nomUsage && contact.prenom && sessionStorage.getItem(nextKey(sentAt)) !== '1') {
      sessionStorage.setItem(nextKey(sentAt), '1');
      var button = query('#pane-details button[type="submit"]');
      if (button) button.click();
    }
    for (var wait = 0; wait < 20 && !coordinatesOpen(); wait += 1) await sleep(150);
    if (!coordinatesOpen()) return 'Identité saisie. L’étape suivante ne s’est pas ouverte.';
    await choose(SELECTS.nationalite, contact.nationalite);
    commitDate(contact.dateNaissance);
    setText(TEXT.villeNaissance, contact.villeNaissance);
    setText(TEXT.codePostalNaissance, contact.codePostalNaissance);
    await choose(SELECTS.paysNaissance, contact.paysNaissance);
    setText(TEXT.adresse, contact.adresse);
    setText(TEXT.complementAdresse, contact.complementAdresse);
    setText(TEXT.ville, contact.ville);
    setText(TEXT.codePostal, contact.codePostal);
    await choose(SELECTS.pays, contact.pays);
    return 'Formulaire saisi. Vérifiez avant d’enregistrer.';
  }

  function ensureChip() {
    if (shadow) return shadow;
    var host = document.createElement('div');
    host.id = 'gdri-liloo-host';
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483646;right:16px;bottom:16px;';
    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = ''
      + '<style>'
      + '.card{font:13px/1.4 Segoe UI,sans-serif;background:#fff;color:#1c2430;border:1px solid #d5dde6;border-radius:12px;box-shadow:0 8px 28px rgba(20,32,48,.18);padding:10px 12px;width:280px}'
      + '.name{font-weight:650}.status{color:#526072;margin:4px 0 8px}'
      + '.row{display:flex;gap:8px}button{font:inherit;border-radius:8px;border:1px solid #c5d0db;background:#fff;padding:6px 10px;cursor:pointer}'
      + 'button.primary{background:#0e7490;color:#fff;border-color:#0e7490}'
      + '</style>'
      + '<div class="card"><div class="name"></div><div class="status"></div><div class="row">'
      + '<button class="primary" type="button" data-act="fill">Remplir</button>'
      + '<button type="button" data-act="open">Création</button>'
      + '<button type="button" data-act="clear">Effacer</button>'
      + '</div></div>';
    shadow.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      var act = button.getAttribute('data-act');
      if (act === 'clear') {
        chrome.runtime.sendMessage({ type: 'liloo-clear' });
        return;
      }
      if (act === 'open') {
        if (!onCreatePage()) location.assign('https://app.li-loo.fr' + CREATE_PATH);
        return;
      }
      if (payload && payload.sentAt) sessionStorage.removeItem(nextKey(payload.sentAt));
      run('manual');
    });
    document.documentElement.appendChild(host);
    return shadow;
  }

  function showChip(text) {
    if (!payload || !payload.contact) {
      var host = document.getElementById('gdri-liloo-host');
      if (host) host.remove();
      shadow = null;
      return;
    }
    var root = ensureChip();
    root.querySelector('.name').textContent = map.labelOf(payload.contact);
    root.querySelector('.status').textContent = text;
  }

  function run(reason) {
    if (!payload || !payload.contact) {
      showChip('');
      return;
    }
    if (!onCreatePage()) {
      if (payload.sentAt) {
        sessionStorage.removeItem(nextKey(payload.sentAt));
        sessionStorage.removeItem('gdri-liloo-done');
      }
      showChip('Ouvrez la création de contact Li-Loo.');
      return;
    }
    if (busy) {
      queued = reason;
      return;
    }
    var token = String(payload.sentAt) + ':' + reason;
    if (reason !== 'manual' && sessionStorage.getItem('gdri-liloo-done') === token) {
      showChip('Contact prêt. Relancez avec Remplir si besoin.');
      return;
    }
    busy = true;
    showChip('Saisie en cours…');
    fill(payload.contact, payload.sentAt).then(function (status) {
      sessionStorage.setItem('gdri-liloo-done', token);
      showChip(status);
    }).catch(function () {
      showChip('La saisie a échoué. Réessayez avec Remplir.');
    }).finally(function () {
      busy = false;
      if (!queued) return;
      var reasonAgain = queued;
      queued = '';
      run(reasonAgain);
    });
  }

  function take(next) {
    payload = next && next.contact ? next : null;
    if (payload) run('auto');
    else showChip('');
  }

  chrome.storage.local.get(KEY, function (data) {
    take(data[KEY] || null);
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local' || !changes[KEY]) return;
    take(changes[KEY].newValue || null);
  });

  chrome.runtime.onMessage.addListener(function (message) {
    if (!message || message.type !== 'liloo-apply') return;
    take(message.payload || null);
  });

  var lastUrl = location.href;
  setInterval(function () {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    if (payload) run('auto');
  }, 400);
})();
