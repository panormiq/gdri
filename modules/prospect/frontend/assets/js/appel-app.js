/**
 * FICHIER : modules/prospect/frontend/assets/js/appel-app.js
 * RÔLE : Après un appel, choisir un dossier DocHub et un contact, dicter la note ou un texto.
 */
(function initAppel(global) {
  'use strict';

  var commands = global.AppelCommands;
  var state = {
    listening: false,
    recognition: null,
    dossier: null,
    fiche: null,
    contact: null,
    phone: '',
    fiches: [],
    choices: [],
    pendingNote: ''
  };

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
      .replace(/>/g, '&gt;');
  }

  function say(text) {
    var node = el('appel-status');
    if (node) node.textContent = text || '';
  }

  function live(text) {
    var node = el('appel-live');
    if (node) node.textContent = text || '';
  }

  function paintSelection() {
    var dossier = el('appel-dossier');
    var client = el('appel-client');
    if (dossier) dossier.textContent = state.dossier ? state.dossier.title : 'Aucun dossier';
    if (!client) return;
    if (!state.fiche) {
      client.textContent = state.phone ? ('Numéro ' + state.phone + ', client inconnu') : 'Aucun contact';
      return;
    }
    var who = state.contact
      ? ([state.contact.prenom, state.contact.nom].filter(Boolean).join(' ') || 'Contact')
      : 'Fiche sans contact choisi';
    client.textContent = (state.fiche.raisonSociale || 'Client') + ' — ' + who;
  }

  function paintChoices() {
    var host = el('appel-choices');
    if (!host) return;
    host.innerHTML = state.choices.map(function (choice, index) {
      return '<button type="button" class="btn btn-outline" data-appel-pick="' + index + '">'
        + esc((index + 1) + '. ' + choice.label) + '</button>';
    }).join('');
  }

  function fold(value) {
    return commands.fold(value);
  }

  function contactName(contact) {
    return [contact.prenom, contact.nom].filter(Boolean).join(' ') || contact.telephone || 'Contact';
  }

  function findFiches(query) {
    var q = fold(query);
    return state.fiches.filter(function (fiche) {
      var blob = fold([fiche.raisonSociale, fiche.ville].concat((fiche.contacts || []).map(contactName)).join(' '));
      return blob.indexOf(q) !== -1;
    });
  }

  function findByPhone(digits) {
    var hits = [];
    state.fiches.forEach(function (fiche) {
      (fiche.contacts || []).forEach(function (contact) {
        if (commands.samePhone(contact.telephone, digits)) {
          hits.push({ fiche: fiche, contact: contact });
        }
      });
    });
    return hits;
  }

  function selectFiche(fiche, contact) {
    state.fiche = fiche;
    state.contact = contact || null;
    if (!state.contact && state.phone) {
      state.contact = (fiche.contacts || []).find(function (item) {
        return commands.samePhone(item.telephone, state.phone);
      }) || null;
    }
    state.choices = [];
    paintSelection();
    paintChoices();
    loadHistory();
  }

  function selectDossier(project) {
    state.dossier = {
      id: String(project._id || project.id || ''),
      title: project.title || 'Dossier',
      reference: project.reference || ''
    };
    paintSelection();
    say('Dossier ' + state.dossier.title + '.');
  }

  function phoneNow() {
    var input = el('appel-phone');
    var typed = input ? String(input.value || '').replace(/\D/g, '') : '';
    if (typed.length >= 9) return typed;
    return state.phone || '';
  }

  function profilNow() {
    var select = el('appel-profil');
    return select && select.value ? select.value : 'visiteur';
  }

  function personFromDraft() {
    var draft = el('appel-draft');
    var line = draft ? String(draft.value || '').split('\n')[0].trim() : '';
    if (!line || line.length > 80) return { prenom: '', nom: '' };
    var parts = line.split(/\s+/).filter(Boolean);
    if (parts.length < 2) return { prenom: '', nom: parts[0] || '' };
    return { prenom: parts[0], nom: parts.slice(1).join(' ') };
  }

  function createVisitor(send) {
    var phone = phoneNow();
    if (!phone) {
      say('Indiquez le numéro de téléphone.');
      return Promise.resolve();
    }
    var who = personFromDraft();
    var draft = el('appel-draft');
    return request(send ? '/visiteurs/dossier' : '/visiteurs', {
      method: 'POST',
      body: {
        telephone: phone,
        prenom: who.prenom,
        nom: who.nom,
        detail: draft ? draft.value.trim() : '',
        profil: profilNow(),
        projectId: state.dossier ? state.dossier.id : '',
        reference: state.dossier ? (state.dossier.reference || state.dossier.title) : ''
      }
    }).then(function (body) {
      var data = body.data || {};
      if (data.fiche) {
        state.phone = phone;
        selectFiche(data.fiche, (data.fiche.contacts || [])[0] || null);
        loadFiches();
      }
      say(body.message || 'Fiche enregistrée.');
    });
  }

  function docHub(path, options) {
    var cfg = global.APPEL_CONFIG || {};
    var base = String(cfg.apiBase || '').replace(/\/$/, '');
    var opts = options || {};
    var headers = { Accept: 'application/json' };
    if (cfg.jwt) headers.Authorization = 'Bearer ' + cfg.jwt;
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(base + '/doc-hub' + path, {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok || body.success === false) throw new Error(body.message || 'DocHub indisponible');
        return body;
      });
    });
  }

  function searchDossiers(query) {
    return docHub('/projects?limit=20&q=' + encodeURIComponent(query)).then(function (body) {
      return body.data || [];
    });
  }

  function createDossier(title) {
    var name = String(title || '').trim();
    if (!name) {
      say('Dites le nom du dossier.');
      return Promise.resolve();
    }
    return docHub('/projects', { method: 'POST', body: { title: name } }).then(function (body) {
      selectDossier(body.data || { title: name });
    });
  }

  function offerChoices(items, kind) {
    state.choices = items.map(function (item) {
      if (kind === 'dossier') {
        return { kind: 'dossier', label: item.title || 'Dossier', project: item };
      }
      return {
        kind: 'client',
        label: (item.fiche.raisonSociale || 'Client') + ' — ' + contactName(item.contact || {}),
        fiche: item.fiche,
        contact: item.contact || null
      };
    });
    paintChoices();
    say(state.choices.length + ' choix. Dites le premier, ou touchez la ligne.');
  }

  function pick(index) {
    var choice = state.choices[index];
    if (!choice) {
      say('Ce choix n\'existe pas.');
      return;
    }
    if (choice.kind === 'dossier') selectDossier(choice.project);
    else selectFiche(choice.fiche, choice.contact);
    state.choices = [];
    paintChoices();
  }

  function onDossierQuery(query) {
    return searchDossiers(query).then(function (rows) {
      if (!rows.length) {
        say('Aucun dossier « ' + query + ' » dans DocHub.');
        return;
      }
      if (rows.length === 1) {
        selectDossier(rows[0]);
        return;
      }
      offerChoices(rows.slice(0, 5), 'dossier');
    });
  }

  function onClientQuery(query) {
    var rows = findFiches(query).slice(0, 5).map(function (fiche) {
      return { fiche: fiche, contact: (fiche.contacts || [])[0] || null };
    });
    if (!rows.length) {
      say('Aucun client « ' + query + ' ». Il doit déjà être une fiche Relation.');
      return false;
    }
    if (rows.length === 1) {
      selectFiche(rows[0].fiche, rows[0].contact);
      say('Client ' + (rows[0].fiche.raisonSociale || '') + '.');
      return true;
    }
    offerChoices(rows, 'client');
    return false;
  }

  function onPhone(digits) {
    state.phone = digits;
    var input = el('appel-phone');
    if (input && document.activeElement !== input) input.value = digits;
    var hits = findByPhone(digits);
    if (!hits.length) {
      state.fiche = null;
      state.contact = null;
      paintSelection();
      say('Numéro ' + digits + ' inconnu. Choisissez d\'abord le client, le numéro sera ajouté sur son contact.');
      return;
    }
    if (hits.length === 1) {
      selectFiche(hits[0].fiche, hits[0].contact);
      say('Client reconnu : ' + (hits[0].fiche.raisonSociale || '') + '.');
      return;
    }
    offerChoices(hits, 'client');
  }

  function ensureContact() {
    if (state.contact && state.contact.contactId) return Promise.resolve(state.contact);
    if (!state.fiche) return Promise.reject(new Error('Choisissez un client.'));
    var people = state.fiche.contacts || [];
    if (people[0] && !state.phone) {
      state.contact = people[0];
      return Promise.resolve(state.contact);
    }
    return request('/fiches/' + encodeURIComponent(state.fiche.id) + '/contacts', {
      method: 'POST',
      body: { telephone: state.phone, nom: state.phone ? 'Appel' : '' }
    }).then(function (body) {
      state.fiche = body.data;
      var created = (state.fiche.contacts || []).slice().reverse().find(function (item) {
        return state.phone ? commands.samePhone(item.telephone, state.phone) : item.nom === 'Appel';
      });
      state.contact = created || (state.fiche.contacts || [])[0] || null;
      if (!state.contact) throw new Error('Contact non créé.');
      paintSelection();
      return state.contact;
    });
  }

  function saveNote(text, canal, sens) {
    var body = String(text || '').trim();
    if (!body) {
      say('La note est vide.');
      return Promise.resolve();
    }
    return ensureContact().then(function (contact) {
      return request('/fiches/' + encodeURIComponent(state.fiche.id) + '/suivis', {
        method: 'POST',
        body: {
          canal: canal,
          sens: sens || '',
          contactId: contact.contactId,
          resume: body,
          projectId: state.dossier ? state.dossier.id : ''
        }
      });
    }).then(function () {
      var draft = el('appel-draft');
      if (draft) draft.value = '';
      state.pendingNote = '';
      say(canal === 'sms' ? 'Texto noté sur le contact.' : 'Note enregistrée sur le contact.');
      loadHistory();
      if (canal === 'sms' && sens !== 'recu') openSms(body);
    });
  }

  function openSms(body) {
    var phone = commands.phoneDigits((state.contact && state.contact.telephone) || state.phone);
    if (!phone) {
      say('Texto noté. Ajoutez un numéro pour l\'ouvrir dans l\'application du téléphone.');
      return;
    }
    var ios = /iPhone|iPad/i.test(navigator.userAgent || '');
    var href = ios
      ? 'sms:' + phone + '&body=' + encodeURIComponent(body)
      : 'sms:' + phone + '?body=' + encodeURIComponent(body);
    window.location.href = href;
  }

  function loadHistory() {
    var host = el('appel-history');
    if (!host) return;
    if (!state.fiche) {
      host.innerHTML = '<p class="prospect-hint">Choisissez un client.</p>';
      return;
    }
    request('/envois?ficheId=' + encodeURIComponent(state.fiche.id)).then(function (body) {
      var items = body.data || [];
      host.innerHTML = items.length ? items.map(function (item) {
        return '<article><p><strong>' + esc(item.kind) + '</strong></p><p>' + esc(item.titre) + '</p></article>';
      }).join('') : '<p class="prospect-hint">Aucune note sur ce client.</p>';
    }).catch(function () {
      host.innerHTML = '<p class="prospect-hint">Historique indisponible.</p>';
    });
  }

  function handle(command) {
    if (!command || command.type === 'empty') return Promise.resolve();
    if (command.type === 'cancel') {
      state.pendingNote = '';
      var draft = el('appel-draft');
      if (draft) draft.value = '';
      say('Effacé.');
      return Promise.resolve();
    }
    if (command.type === 'pick') {
      pick(command.index);
      return Promise.resolve();
    }
    if (command.type === 'phone') {
      onPhone(command.digits);
      return Promise.resolve();
    }
    if (command.type === 'create' && command.target === 'dossier') return createDossier(command.name);
    if (command.type === 'select' || command.type === 'create') {
      if (command.target === 'dossier') return onDossierQuery(command.query || command.name);
      onClientQuery(command.query || command.name);
      return Promise.resolve();
    }
    if (command.type === 'select-note') {
      if (command.target === 'dossier') {
        state.pendingNote = command.text;
        var draftDossier = el('appel-draft');
        if (draftDossier) draftDossier.value = command.text;
        return onDossierQuery(command.query).then(function () {
          say('Dossier choisi. La note attend le client, puis enregistre.');
        });
      }
      if (onClientQuery(command.query)) return saveNote(command.text, 'note');
      state.pendingNote = command.text;
      var draft = el('appel-draft');
      if (draft) draft.value = command.text;
      say('Note prête. Choisissez le client puis enregistrez.');
      return Promise.resolve();
    }
    if (command.type === 'note') {
      if (!command.text) {
        say('Dictez la note, puis dites enregistre.');
        return Promise.resolve();
      }
      return saveNote(command.text, 'note');
    }
    if (command.type === 'sms') {
      if (!command.text) {
        say('Dictez le texto.');
        return Promise.resolve();
      }
      return saveNote(command.text, 'sms', command.sens);
    }
    if (command.type === 'commit') {
      var draft = el('appel-draft');
      return saveNote((draft && draft.value) || state.pendingNote, 'note');
    }
    state.pendingNote = command.text;
    var box = el('appel-draft');
    if (box) box.value = (box.value ? box.value + ' ' : '') + command.text;
    say('Note en cours. Dites enregistre.');
    return Promise.resolve();
  }

  function heard(text) {
    live(text);
    handle(commands.parseCommand(text)).catch(function (error) {
      say(error.message || 'Enregistrement impossible.');
    });
  }

  function startListening() {
    var Rec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!Rec) {
      say('Ce navigateur ne dicte pas. Écrivez la note, elle sera enregistrée pareil.');
      return;
    }
    if (state.recognition) {
      try { state.recognition.stop(); } catch (error) { /* déjà arrêté */ }
    }
    var recognition = new Rec();
    recognition.lang = 'fr-FR';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = function (event) {
      var finalText = '';
      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; i += 1) {
        var piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      if (interim) live(interim);
      if (finalText.trim()) heard(finalText.trim());
    };
    recognition.onerror = function () {
      say('Micro interrompu. Vous pouvez écrire la note.');
    };
    recognition.onend = function () {
      if (state.listening) {
        try { recognition.start(); } catch (error) { state.listening = false; }
      }
    };
    state.recognition = recognition;
    state.listening = true;
    recognition.start();
    say('J\'écoute. Exemple : dans le dossier Atelier. Pour le client Martin. Note il rappelle jeudi.');
  }

  function loadFiches() {
    return request('/fiches?limit=200').then(function (body) {
      state.fiches = body.data || [];
    }).catch(function (error) {
      say(error.message || 'Fiches indisponibles.');
    });
  }

  function bind() {
    var start = el('appel-start');
    if (start) start.addEventListener('click', startListening);
    var save = el('appel-save');
    if (save) {
      save.addEventListener('click', function () {
        var draft = el('appel-draft');
        var text = draft ? draft.value.trim() : '';
        var command = commands.parseCommand(text);
        var run = command.type === 'talk' || command.type === 'empty' || command.type === 'note'
          ? saveNote(command.text || text, 'note')
          : handle(command);
        run.catch(function (error) { say(error.message || 'Enregistrement impossible.'); });
      });
    }
    var sms = el('appel-sms');
    if (sms) {
      sms.addEventListener('click', function () {
        var draft = el('appel-draft');
        saveNote(draft ? draft.value : '', 'sms', 'pret').catch(function (error) {
          say(error.message || 'Texto impossible.');
        });
      });
    }
    var visitor = el('appel-visiteur');
    if (visitor) {
      visitor.addEventListener('click', function () {
        createVisitor(false).catch(function (error) {
          say(error.message || 'Fiche visiteur impossible.');
        });
      });
    }
    var sendDossier = el('appel-dossier-send');
    if (sendDossier) {
      sendDossier.addEventListener('click', function () {
        createVisitor(true).catch(function (error) {
          say(error.message || 'Dossier non associé.');
        });
      });
    }
    var phoneInput = el('appel-phone');
    if (phoneInput) {
      phoneInput.addEventListener('change', function () {
        var digits = phoneNow();
        if (digits) onPhone(digits);
      });
    }
    document.addEventListener('click', function (event) {
      var button = event.target.closest('[data-appel-pick]');
      if (!button) return;
      pick(Number(button.getAttribute('data-appel-pick')));
    });
    loadFiches();
    paintSelection();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
