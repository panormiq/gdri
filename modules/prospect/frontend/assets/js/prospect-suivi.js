/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-suivi.js
 * RÔLE : Formulaire de contact et tableau des contacts effectués.
 */
(function initProspectSuivi(global) {
  'use strict';

  var states = global.RelationStates || {
    statuts: {},
    actions: {},
    statutsBy: { prospect: [] },
    actionsBy: { prospect: [] }
  };
  var notes = {};
  var DEVIS_LABEL = { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé', expire: 'Expiré' };
  var byId = {};
  var templates = [];
  var calls = [];
  var pieces = [];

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

  function roleOf(fiche) {
    if (!fiche) return 'prospect';
    if (fiche.type === 'client' || fiche.type === 'fournisseur') return fiche.type;
    if (fiche.role === 'client' || fiche.role === 'fournisseur') return fiche.role;
    return 'prospect';
  }

  function label(kind, key) {
    if (!key) return '';
    var map = kind === 'action' ? states.actions : states.statuts;
    return map[key] || '';
  }

  function pairs(kind, role, current) {
    var by = kind === 'action' ? states.actionsBy : states.statutsBy;
    var map = kind === 'action' ? states.actions : states.statuts;
    var keys = by[role] || by.prospect || [];
    var list = [['', '—']].concat(keys.map(function (key) { return [key, map[key] || key]; }));
    if (current && map[current] && keys.indexOf(current) < 0) list.push([current, map[current]]);
    return list;
  }

  function dateFr(value) {
    if (!value) return '';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleDateString('fr-FR');
  }

  function stateSelect(kind, current, fiche) {
    return '<select class="relation-state" data-state="' + kind + '" aria-label="' + (kind === 'action' ? 'Action' : 'État') + '">'
      + options(pairs(kind, roleOf(fiche), current), current || '') + '</select>';
  }

  function options(list, current) {
    return list.map(function (item) {
      return '<option value="' + esc(item[0]) + '"' + (item[0] === current ? ' selected' : '') + '>' + esc(item[1]) + '</option>';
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

  function shownName(fiche, contactId, stored) {
    var found = ((fiche && fiche.contacts) || []).find(function (item) { return item.contactId === contactId; });
    if (found) {
      var named = [firstGiven(found.prenom), String(found.nom || '').trim()].filter(Boolean).join(' ');
      if (named) return named;
    }
    var parts = String(stored || '').trim().split(/[\s,]+/).filter(Boolean);
    if (parts.length < 3) return parts.join(' ');
    return parts[0] + ' ' + parts[parts.length - 1];
  }

  function contacts(fiche) {
    return (fiche.contacts || []).map(function (contact) {
      var name = [firstGiven(contact.prenom), contact.nom].filter(Boolean).join(' ') || 'Contact';
      var hint = contact.email || contact.telephone || '';
      return '<option value="' + esc(contact.contactId) + '">' + esc(hint ? name + ' — ' + hint : name) + '</option>';
    }).join('');
  }

  function stateLine(fiche) {
    var parts = [label('statut', fiche.statut), label('action', fiche.action)].filter(Boolean);
    var when = dateFr(fiche.relanceAt);
    if (when && (fiche.action === 'a_relancer' || fiche.action === 'attente_ref' || fiche.action === 'attente_retour' || fiche.action === 'attente_tarif' || fiche.action === 'attente_delai')) {
      parts.push('Relance le ' + when);
    }
    return parts.join(' · ');
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    return isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function mailLink(mailId, ficheId) {
    var base = String((global.PROSPECT_CONFIG || {}).gderpiUrl || 'gderpi.php');
    if (!mailId) return '';
    var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'email=' + encodeURIComponent(mailId) + '&from=relation';
    if (ficheId) url += '&fiche=' + encodeURIComponent(ficheId);
    return url;
  }

  function canalName(item) {
    if (item.canal === 'mail') return 'Mail';
    if (item.canal === 'sms') return 'Texto';
    if (item.canal === 'note') return 'Note';
    if (item.canal === 'appel') return 'Appel';
    return 'Téléphone';
  }

  function history(fiche) {
    var written = (fiche.suivis || []).filter(function (item) {
      return item.resume !== 'Appel entrant.' && item.resume !== 'Appel sortant.';
    }).map(function (item) {
      return {
        at: item.at,
        canal: item.canal,
        contactId: item.contactId,
        contactNom: item.contactNom,
        resume: item.resume,
        statut: item.statut,
        action: item.action,
        envoi: item.envoi,
        mailId: item.mailId || '',
        suiviId: item.id || '',
        appelId: ''
      };
    });
    var spoken = calls.filter(function (item) { return item.ficheId === fiche.id; }).map(function (item) {
      return {
        at: item.at,
        canal: 'appel',
        contactId: item.contactId,
        contactNom: item.contactNom,
        resume: item.note || '',
        statut: item.statut || '',
        action: item.action || '',
        envoi: '',
        mailId: '',
        appelId: item.id
      };
    });
    var knownMails = {};
    written.forEach(function (item) { if (item.mailId) knownMails[item.mailId] = true; });
    var letters = (fiche.courriers || []).filter(function (item) {
      return item.mailId && !knownMails[item.mailId];
    }).map(function (item) {
      var title = item.subject || 'Mail envoyé';
      if (item.documentNumero) title += ' · ' + item.documentNumero;
      return {
        at: item.at,
        canal: 'mail',
        contactId: item.contactId,
        contactNom: item.contactNom,
        resume: title,
        statut: '',
        action: '',
        envoi: 'ok',
        mailId: item.mailId || '',
        appelId: ''
      };
    });
    var rows = written.concat(spoken).concat(letters).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    if (!rows.length) return '<p class="prospect-hint">Aucun contact effectué.</p>';
    return '<div class="prospect-table-wrap"><table class="prospect-table"><thead><tr>'
      + '<th>Date</th><th>Canal</th><th>Contact</th><th>Résumé</th><th>État</th><th>Action</th>'
      + '</tr></thead><tbody>'
      + rows.map(function (item) {
        var resume = item.resume || '';
        if (item.envoi === 'echec') resume = (resume ? resume + ' — ' : '') + 'e-mail non envoyé';
        var link = item.mailId ? ' <a href="' + esc(mailLink(item.mailId, fiche.id)) + '">Voir le mail</a>' : '';
        var remove = item.appelId
          ? ' <button type="button" class="btn btn-outline btn-sm" data-appel-remove="' + esc(item.appelId) + '">Supprimer</button>'
          : '';
        var mark = ' data-fiche="' + esc(fiche.id) + '" data-contact="' + esc(item.contactId || '') + '"';
        if (item.suiviId) mark += ' data-suivi="' + esc(item.suiviId) + '"';
        else if (item.appelId) mark += ' data-appel="' + esc(item.appelId) + '"';
        else if (item.mailId) mark += ' data-courrier="' + esc(item.mailId) + '" data-resume="' + esc(resume || '') + '"';
        return '<tr' + mark + '><td>' + esc(when(item.at) || '—') + '</td><td>' + canalName(item) + '</td><td>'
          + esc(shownName(fiche, item.contactId, item.contactNom) || '—') + '</td><td>' + esc(resume || '—') + link + remove + '</td><td>'
          + stateSelect('statut', item.statut, fiche) + '</td><td>'
          + stateSelect('action', item.action, fiche) + '</td></tr>';
      }).join('')
      + '</tbody></table></div>';
  }

  function chainePill(label, numero, extra) {
    return '<button type="button" class="relation-pill' + (extra || '') + '" data-chaine="' + esc(numero) + '">'
      + label + '</button>';
  }

  function gderpiHref(key, id, extra) {
    var base = String((global.PROSPECT_CONFIG || {}).gderpiUrl || 'gderpi.php');
    if (!id) return '';
    var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + key + '=' + encodeURIComponent(id) + '&from=relation';
    var more = extra || {};
    Object.keys(more).forEach(function (name) {
      if (more[name]) url += '&' + name + '=' + encodeURIComponent(more[name]);
    });
    return url;
  }

  function docPair(pill, href, label) {
    var open = href ? '<a class="relation-doc" href="' + esc(href) + '">' + esc(label) + '</a>' : '';
    return '<span class="relation-doc-pair">' + pill + open + '</span>';
  }

  function fold(value) {
    return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function personName(contact) {
    return fold([contact && contact.prenom, contact && contact.nom].filter(Boolean).join(' '));
  }

  function owns(contact, item) {
    if (!contact || !item || typeof item === 'string') return false;
    var email = fold(contact.email);
    var itemEmail = fold(item.contactEmail);
    if (email && itemEmail && email === itemEmail) return true;
    if (contact.contactId && item.contactId && contact.contactId === item.contactId) return true;
    var name = personName(contact);
    var asked = fold(item.contactNom);
    if (!name || !asked) return false;
    return name === asked || name.indexOf(asked) !== -1 || asked.indexOf(name) !== -1;
  }

  function ownerId(fiche, item) {
    var people = fiche.contacts || [];
    for (var i = 0; i < people.length; i += 1) {
      if (owns(people[i], item)) return people[i].contactId || '';
    }
    return '';
  }

  function keptFor(fiche, contact, item) {
    var owner = ownerId(fiche, item);
    if (contact) return !!(owner && owner === contact.contactId);
    return !owner;
  }

  function coveredByDevis(fiche) {
    var commandes = {};
    var frs = {};
    ((fiche.dossier || {}).devis || []).forEach(function (item) {
      if (item && item.commandeNumero) commandes[item.commandeNumero] = true;
      (item && item.fournisseurs || []).forEach(function (row) {
        if (row.numero) frs[row.numero] = true;
      });
    });
    return { commandes: commandes, frs: frs };
  }

  function dossierLine(fiche, contact) {
    var dossier = fiche.dossier || {};
    var covered = coveredByDevis(fiche);
    var bits = [];
    (dossier.devis || []).forEach(function (item) {
      if (contact && !keptFor(fiche, contact, item)) return;
      var numero = typeof item === 'string' ? item : item.numero;
      if (!numero) return;
      var statut = typeof item === 'string' ? '' : (DEVIS_LABEL[item.statut] || '');
      var waiting = item && item.alerte ? ' is-alerte' : '';
      var href = item && item.id ? gderpiHref('devis', item.id, { fiche: fiche.id }) : '';
      bits.push(docPair(
        chainePill('Devis ' + esc(numero) + (statut ? ' · ' + esc(statut) : ''), numero, waiting),
        href,
        'Ouvrir'
      ));
    });
    (dossier.factures || []).forEach(function (item) {
      if (contact && !keptFor(fiche, contact, item)) return;
      if (!item || !item.numero) return;
      var href = item.id && item.commandeId
        ? gderpiHref('facture', item.id, { commande: item.commandeId, fiche: fiche.id })
        : '';
      bits.push(docPair(
        chainePill('Facture ' + esc(item.numero), item.numero, ' is-commande'),
        href,
        'Ouvrir'
      ));
    });
    (dossier.commandes || []).forEach(function (item) {
      if (contact && !keptFor(fiche, contact, item)) return;
      var numero = typeof item === 'string' ? item : item.numero;
      var client = typeof item === 'string' ? '' : item.client;
      if (!numero || covered.commandes[numero]) return;
      bits.push(chainePill('Commande ' + esc(numero), numero, ' is-commande'));
      if (client) bits.push(chainePill('N° cmd client ' + esc(client), client, ' is-commande'));
    });
    if (!contact) {
      (dossier.commandesFrs || []).forEach(function (numero) {
        if (!numero || covered.frs[numero]) return;
        bits.push(chainePill('Commande FRS ' + esc(numero), numero, ' is-commande'));
      });
    }
    if (!bits.length) return '';
    return '<div class="relation-dossier">' + bits.join('') + '</div>';
  }

  function alertLine(fiche, contact) {
    var waiting = ((fiche.dossier || {}).devis || []).filter(function (item) {
      return item && item.alerte && keptFor(fiche, contact, item);
    });
    if (!waiting.length) return '';
    return waiting.map(function (item) {
      var who = contact ? '' : ' Sans contact.';
      return '<p class="relation-alerte">Devis ' + esc(item.numero) + ' envoyé, sans réponse.' + who + ' Que fait-on ?</p>';
    }).join('');
  }

  global.RelationPapers = function (fiche, contact) {
    return {
      alert: alertLine(fiche, contact),
      pills: dossierLine(fiche, contact),
      detail: ''
    };
  };

  function panel(fiche) {
    var note = notes[fiche.id] ? '<p class="prospect-hint">' + esc(notes[fiche.id]) + '</p>' : '';
    var state = stateLine(fiche);
    return (state ? '<p class="prospect-suivi-state">' + esc(state) + '</p>' : '') + note + alertLine(fiche, null) + dossierLine(fiche, null) + history(fiche);
  }

  function rdvModal() {
    return document.getElementById('prospect-rdv-modal');
  }

  function closeRdv() {
    var modal = rdvModal();
    if (modal) modal.hidden = true;
  }

  function mailBoxes(form, show) {
    form.querySelectorAll('.prospect-mail-box').forEach(function (node) { node.hidden = !show; });
    var resume = form.querySelector('.prospect-resume');
    if (resume) resume.hidden = show;
  }

  function editor() {
    return document.getElementById('prospect-mail-editor');
  }

  function showFreeMail(free) {
    var write = document.getElementById('prospect-mail-write');
    var tools = document.getElementById('prospect-mail-tools');
    var note = document.getElementById('prospect-mail-model');
    if (write) write.hidden = !free;
    if (tools) tools.hidden = !free;
    if (note) note.hidden = free;
  }

  function paintFileList(list, rows) {
    if (!list) return;
    list.innerHTML = rows.map(function (file, index) {
      return '<li><span>' + esc(file.nom) + '</span>'
        + '<button type="button" data-mail-file="' + index + '" aria-label="Retirer" title="Retirer">×</button></li>';
    }).join('');
  }

  function paintFiles() {
    paintFileList(document.getElementById('prospect-mail-files-list'), pieces);
  }

  function paintFormFiles(form) {
    paintFileList(form.querySelector('[data-mail-files]'), form._pieces || []);
  }

  function readFiles(input, store, warn, done) {
    Array.prototype.forEach.call(input.files || [], function (file) {
      if (store.length >= 5) {
        warn('Cinq pièces jointes au maximum.');
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        warn(file.name + ' dépasse 8 Mo.');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        store.push({ nom: file.name, type: file.type || 'application/octet-stream', contenu: String(reader.result || '') });
        done();
      };
      reader.readAsDataURL(file);
    });
    input.value = '';
  }

  function applyTemplate(form) {
    var id = form.templateId ? form.templateId.value : '';
    var found = templates.find(function (item) { return item.id === id; });
    var sheet = editor();
    showFreeMail(!found);
    if (!found) {
      if (form.sujet && !form.sujet.value) form.sujet.value = '';
      if (form.texteModele) form.texteModele.value = '';
      return;
    }
    form.sujet.value = found.sujet || '';
    form.texteModele.value = found.texte || '';
    if (sheet) sheet.innerHTML = '';
    if (form.corps) form.corps.value = '';
  }

  function fillTemplates(form) {
    if (!form.templateId) return;
    var current = form.templateId.value;
    var html = '<option value="">Manuel</option>' + templates.map(function (item) {
      return '<option value="' + esc(item.id) + '">' + esc(item.nom) + '</option>';
    }).join('');
    form.templateId.innerHTML = html;
    form.templateId.value = current;
    applyTemplate(form);
  }

  function loadTemplates(form) {
    if (templates.length) {
      fillTemplates(form);
      return;
    }
    request('/modeles').then(function (body) {
      templates = body.data || [];
      fillTemplates(form);
    }).catch(function () {
      fillTemplates(form);
    });
  }

  function syncCanal(form) {
    var canal = form.canal.value;
    var mail = canal === 'mail';
    mailBoxes(form, mail);
    var submit = form.querySelector('button[type="submit"]');
    if (!submit) return;
    if (canal === 'note') submit.textContent = 'Enregistrer la note';
    else if (canal === 'mail') submit.textContent = 'Envoyer le mail';
    else submit.textContent = 'Enregistrer l\'appel';
  }

  function fillState(form, fiche) {
    var role = roleOf(fiche);
    var title = role === 'client' ? 'État du client' : (role === 'fournisseur' ? 'État du fournisseur' : 'État du prospect');
    var caption = form.querySelector('[data-state-label]');
    if (caption) caption.textContent = title;
    if (form.statut) form.statut.innerHTML = options(pairs('statut', role, ''), '');
    if (form.action) form.action.innerHTML = options(pairs('action', role, ''), '');
  }

  function openRdv(button) {
    var form = document.getElementById('prospect-rdv-form');
    var modal = rdvModal();
    if (!form || !modal) return;
    var ficheId = button.getAttribute('data-rdv-add') || '';
    var preset = button.getAttribute('data-contact-id') || '';
    form.setAttribute('data-suivi-form', ficheId);
    form.contactId.value = preset;
    var fiche = byId[ficheId];
    var pick = document.getElementById('prospect-rdv-pick');
    if (form.contactPick) {
      form.contactPick.innerHTML = '<option value="">Choisir un contact</option>' + (fiche ? contacts(fiche) : '');
      form.contactPick.value = preset;
    }
    if (pick) pick.hidden = !!preset;
    var who = document.getElementById('prospect-rdv-who');
    if (who) who.textContent = button.getAttribute('data-contact-nom') || '';
    var whoLine = document.getElementById('prospect-rdv-who-line');
    if (whoLine) whoLine.hidden = !preset;
    var title = document.getElementById('prospect-rdv-title');
    if (title) title.textContent = preset ? 'Ajouter un RDV/contact' : 'Créer un contact effectué';
    var status = document.getElementById('prospect-rdv-status');
    if (status) status.textContent = '';
    form.canal.value = 'mail';
    form.templateId.value = '';
    pieces = [];
    paintFiles();
    var sheet = editor();
    if (sheet) sheet.innerHTML = '';
    if (form.corps) form.corps.value = '';
    showFreeMail(true);
    form.resume.value = '';
    fillState(form, fiche);
    form.statut.value = '';
    form.action.value = '';
    form.relanceJours.value = '7';
    var relance = form.querySelector('.prospect-relance');
    if (relance) relance.hidden = true;
    syncCanal(form);
    loadTemplates(form);
    modal.hidden = false;
  }

  function paint() {
    Object.keys(byId).forEach(function (id) {
      var host = document.querySelector('[data-fiche-suivi="' + id + '"]');
      if (host) host.innerHTML = panel(byId[id]);
    });
  }

  var mailIcons = {
    bold: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5h6.2a3.8 3.8 0 0 1 2.55 6.62A4.15 4.15 0 0 1 13.9 19.5H7V4.5zm2.15 2.15v4.05h3.95a1.9 1.9 0 0 0 0-3.8H9.15zm0 6.2V17.3h4.7a2.15 2.15 0 0 0 0-4.3H9.15z"/></svg>',
    italic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14.2 4.5h5.3v2.05h-2.55l-4.55 10.9H15v2.05H9.2V17.4h2.35l4.55-10.9H14.2V4.5z"/></svg>',
    underline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.2h2.25v7.15a2.75 2.75 0 0 0 5.5 0V4.2H17v7.15a5 5 0 0 1-10 0V4.2zM6 18.1h12v2H6v-2z"/></svg>',
    insertUnorderedList: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.1 6.35a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm0 6.9a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zM5.1 20.15a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zM9.2 4.7h10.3v1.9H9.2V4.7zm0 6.9h10.3v1.9H9.2v-1.9zm0 6.9h10.3v1.9H9.2v-1.9z"/></svg>',
    createLink: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M10.2 13.4a4 4 0 0 0 6 .4l2-2a4 4 0 0 0-5.7-5.6l-1.2 1.2"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M13.8 10.6a4 4 0 0 0-6-.4l-2 2a4 4 0 0 0 5.7 5.6l1.2-1.2"/></svg>'
  };
  var mailLabels = {
    bold: 'Gras',
    italic: 'Italique',
    underline: 'Souligné',
    insertUnorderedList: 'Liste',
    createLink: 'Lien'
  };

  function dressMailTools() {
    document.querySelectorAll('[data-mail-cmd]').forEach(function (button) {
      var cmd = button.getAttribute('data-mail-cmd');
      if (!mailIcons[cmd] || button.getAttribute('data-dressed') === '1') return;
      button.innerHTML = mailIcons[cmd];
      button.setAttribute('aria-label', mailLabels[cmd]);
      button.title = mailLabels[cmd];
      button.setAttribute('data-dressed', '1');
    });
  }

  function bind() {
    dressMailTools();
    document.addEventListener('prospect:fiches', function (event) {
      byId = {};
      ((event.detail && event.detail.fiches) || []).forEach(function (fiche) {
        byId[fiche.id] = fiche;
      });
      request('/appels').then(function (body) {
        calls = body.data || [];
        paint();
      }).catch(function () { paint(); });
    });

    document.addEventListener('click', function (event) {
      var open = event.target.closest('[data-rdv-add]');
      if (open) {
        openRdv(open);
        return;
      }
      if (event.target.closest('[data-rdv-close]')) closeRdv();
      var cmd = event.target.closest('[data-mail-cmd]');
      if (cmd) {
        event.preventDefault();
        var host = cmd.closest('form');
        var sheet = host ? host.querySelector('[contenteditable]') : editor();
        if (sheet) sheet.focus();
        var name = cmd.getAttribute('data-mail-cmd');
        if (name === 'createLink') {
          var url = window.prompt('Adresse du lien');
          if (url) document.execCommand('createLink', false, url);
        } else {
          document.execCommand(name, false, null);
        }
        return;
      }
      var drop = event.target.closest('[data-mail-file]');
      if (drop) {
        var fileForm = drop.closest('form');
        var store = fileForm && fileForm.id === 'prospect-rdv-form' ? pieces : (fileForm && fileForm._pieces) || [];
        store.splice(Number(drop.getAttribute('data-mail-file')), 1);
        if (fileForm && fileForm.id === 'prospect-rdv-form') paintFiles();
        else if (fileForm) paintFormFiles(fileForm);
      }
    });
    document.addEventListener('change', function (event) {
      var input = event.target.closest('[data-mail-files-input]');
      if (!input || input.id === 'prospect-mail-files') return;
      var fileForm = input.closest('form');
      if (!fileForm) return;
      if (!fileForm._pieces) fileForm._pieces = [];
      readFiles(input, fileForm._pieces, function (text) {
        var node = fileForm.querySelector('.prospect-hint');
        if (node && text) node.textContent = text;
      }, function () { paintFormFiles(fileForm); });
    });
    var files = document.getElementById('prospect-mail-files');
    if (files) {
      files.addEventListener('change', function () {
        var status = document.getElementById('prospect-rdv-status');
        readFiles(files, pieces, function (text) {
          if (status) status.textContent = text;
        }, paintFiles);
      });
    }
    function saveState(row) {
      if (!row) return;
      var ficheId = row.getAttribute('data-fiche') || '';
      var statut = row.querySelector('[data-state="statut"]');
      var action = row.querySelector('[data-state="action"]');
      var body = {
        statut: statut ? statut.value : '',
        action: action ? action.value : ''
      };
      var suiviId = row.getAttribute('data-suivi') || '';
      var appelId = row.getAttribute('data-appel') || '';
      var mailId = row.getAttribute('data-courrier') || '';
      var path = '';
      if (suiviId) path = '/fiches/' + encodeURIComponent(ficheId) + '/suivis/' + encodeURIComponent(suiviId) + '/etat';
      else if (appelId) path = '/appels/' + encodeURIComponent(appelId) + '/etat';
      else if (mailId) {
        path = '/fiches/' + encodeURIComponent(ficheId) + '/courriers/etat';
        body.mailId = mailId;
        body.contactId = row.getAttribute('data-contact') || '';
        body.resume = row.getAttribute('data-resume') || '';
      }
      if (!path) return;
      [statut, action].forEach(function (node) { if (node) node.disabled = true; });
      request(path, { method: 'POST', body: body }).then(function (result) {
        var data = result.data || {};
        if (data.appel) {
          calls = calls.map(function (item) {
            return item.id === data.appel.id ? Object.assign({}, item, data.appel) : item;
          });
          if (data.fiche) document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: data.fiche }));
          else paint();
          return;
        }
        if (data.id) document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: data }));
      }).catch(function (error) {
        [statut, action].forEach(function (node) { if (node) node.disabled = false; });
        notes[ficheId] = error.message || 'État non enregistré.';
        paint();
      });
    }

    document.addEventListener('change', function (event) {
      if (event.target.closest('[data-state]')) {
        saveState(event.target.closest('tr'));
        return;
      }
      var form = event.target.closest('[data-suivi-form]');
      if (!form) return;
      if (event.target.name === 'contactPick') {
        form.contactId.value = event.target.value;
      }
      if (event.target.name === 'action') {
        var wait = event.target.value === 'a_relancer' || event.target.value === 'attente_ref' || event.target.value === 'attente_retour' || event.target.value === 'attente_tarif' || event.target.value === 'attente_delai';
        var field = form.querySelector('.prospect-relance');
        if (field) field.hidden = !wait;
      }
      if (event.target.name === 'canal') syncCanal(form);
      if (event.target.name === 'templateId') applyTemplate(form);
    });
    document.addEventListener('submit', function (event) {
      var form = event.target.closest('[data-suivi-form]');
      if (!form) return;
      event.preventDefault();
      var pick = document.getElementById('prospect-rdv-pick');
      if (pick && !pick.hidden && form.contactPick) form.contactId.value = form.contactPick.value;
      var id = form.getAttribute('data-suivi-form');
      var sheet = editor();
      var corps = sheet ? sheet.innerHTML : '';
      if (form.corps) form.corps.value = corps;
      if (form.canal.value === 'mail' && !form.templateId.value) {
        var plain = corps.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
        if (!plain || !(form.sujet && form.sujet.value.trim())) {
          var missing = document.getElementById('prospect-rdv-status');
          if (missing) missing.textContent = 'Indiquez l\'objet et le message.';
          return;
        }
      }
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      request('/fiches/' + encodeURIComponent(id) + '/suivis', {
        method: 'POST',
        body: {
          canal: form.canal.value,
          contactId: form.contactId.value,
          resume: form.resume.value,
          templateId: form.templateId ? form.templateId.value : '',
          sujet: form.sujet ? form.sujet.value : '',
          corps: corps,
          pieces: form.canal.value === 'mail' ? pieces : [],
          texteModele: form.texteModele ? form.texteModele.value : '',
          statut: form.statut.value,
          action: form.action.value,
          relanceJours: form.relanceJours.value,
          pageUrl: window.location.origin + window.location.pathname
        }
      }).then(function (body) {
        notes[id] = body.message || 'Suivi enregistré.';
        closeRdv();
        document.dispatchEvent(new CustomEvent('prospect:fiche-saved', { detail: body.data }));
      }).catch(function (error) {
        var status = document.getElementById('prospect-rdv-status');
        if (status) status.textContent = error.message || 'Suivi non enregistré.';
      }).then(function () {
        if (button) button.disabled = false;
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
