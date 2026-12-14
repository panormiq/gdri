/**
 * FICHIER : modules/iamail/frontend/assets/js/iamail-app.js
 * RÔLE : Écran IaMail — catégories, clients, dossiers, pièces et relances.
 */
(function initIamailApp(global) {
  'use strict';

  var state = { categories: [], dossiers: [], categoryId: '', dossierId: '', detail: null, query: '' };

  function cfg() {
    return global.IAMAIL_CONFIG || {};
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function labels(list) {
    return (list || []).map(function (item) { return item.label || item; }).join(', ');
  }

  function status(message, isError) {
    var node = document.getElementById('iamail-status');
    node.textContent = message || '';
    node.classList.toggle('is-error', !!isError);
  }

  function api(path, options) {
    var base = String(cfg().apiBase || '').replace(/\/$/, '');
    var headers = { Accept: 'application/json' };
    if (cfg().jwt) headers.Authorization = 'Bearer ' + cfg().jwt;
    var opts = options || {};
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(base + '/iamail' + path, {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var body = text ? JSON.parse(text) : {};
        if (!res.ok || body.success === false) throw new Error(body.message || ('Erreur HTTP ' + res.status));
        return body.data;
      });
    });
  }

  function category() {
    return state.categories.find(function (item) { return item.id === state.categoryId; }) || null;
  }

  function load() {
    return api('/workspace').then(function (data) {
      state.categories = data.categories || [];
      state.dossiers = data.dossiers || [];
      if (state.categoryId && !category()) state.categoryId = '';
      renderList();
      renderCategory();
      if (state.dossierId) return openDossier(state.dossierId);
      renderDossier();
    });
  }

  function countLabel(count, one, many) {
    return count + ' ' + (count > 1 ? many : one);
  }

  function showHome(visible) {
    document.getElementById('category-home').hidden = !visible;
    document.getElementById('category-panel').hidden = visible;
  }

  function visibleCategories() {
    var query = state.query.trim().toLowerCase();
    if (!query) return state.categories;
    return state.categories.filter(function (item) {
      return String(item.name || '').toLowerCase().indexOf(query) >= 0;
    });
  }

  function renderList() {
    var list = visibleCategories();
    var html = list.map(function (item) {
      var steps = (item.steps || []).length;
      var clients = (item.clients || []).length;
      return '<article class="iamail-cat">'
        + '<button type="button" class="iamail-cat__open" data-action="category" data-id="' + esc(item.id) + '">'
        + '<span class="iamail-cat__name">' + esc(item.name) + '</span>'
        + '<span class="iamail-cat__meta">' + esc(countLabel(steps, 'étape', 'étapes'))
        + ' · ' + esc(countLabel(clients, 'client', 'clients')) + '</span>'
        + '</button>'
        + '<button type="button" class="iamail-cat__delete" data-action="delete-category" data-id="' + esc(item.id) + '" aria-label="Supprimer ' + esc(item.name) + '">×</button>'
        + '</article>';
    }).join('');
    var empty = state.categories.length
      ? 'Aucune catégorie ne correspond à la recherche.'
      : 'Aucune catégorie.';
    document.getElementById('category-list').innerHTML = html || '<p class="iamail-empty">' + empty + '</p>';
    showHome(!state.categoryId);
  }

  function openCreate() {
    var modal = document.getElementById('category-modal');
    modal.hidden = false;
    document.getElementById('new-category-name').focus();
  }

  function closeCreate() {
    var modal = document.getElementById('category-modal');
    modal.hidden = true;
    document.getElementById('form-new-category').reset();
  }

  function renderCategory() {
    var item = category();
    var panel = document.getElementById('category-panel');
    if (!item) {
      panel.innerHTML = '';
      showHome(true);
      return;
    }
    showHome(false);
    var modeMail = item.deliveryMode !== 'draft';
    var dossiers = state.dossiers.filter(function (row) { return row.categoryId === item.id; });
    panel.innerHTML = ''
      + '<p class="iamail-back"><button type="button" class="btn btn-outline btn-sm" data-action="back">← Catégories</button></p>'
      + '<form id="form-edit-category" class="iamail-stack" data-id="' + esc(item.id) + '">'
      + '<label>Nom</label><input class="form-control" name="name" value="' + esc(item.name) + '" required>'
      + '<label>Sortie du brouillon</label>'
      + '<select class="form-control" name="deliveryMode">'
      + '<option value="mail"' + (modeMail ? ' selected' : '') + '>Envoyer le brouillon à transférer</option>'
      + '<option value="draft"' + (!modeMail ? ' selected' : '') + '>Déposer dans IaMail/A valider</option>'
      + '</select>'
      + '<label>Adresse qui reçoit le brouillon à transférer</label>'
      + '<input class="form-control" name="notifyEmail" type="email" value="' + esc(item.notifyEmail || '') + '">'
      + '<label><input type="checkbox" name="conserveDocuments"' + (item.conserveDocuments ? ' checked' : '') + '> Conserver les documents plus tard. Pour le notaire, laisser décoché : seule la fiche est gardée dans Doc Hub.</label>'
      + '<label>Champs de la fiche</label><input class="form-control" name="ficheFields" value="' + esc(labels(item.ficheFields)) + '" placeholder="nom, prénom, adresse">'
      + '<label>Signature ajoutée aux relances</label><input class="form-control" name="signature" value="' + esc(item.signature || '') + '">'
      + '<label>Corpus de style</label><textarea class="form-control" name="rag" rows="3" placeholder="Exemples de formules, pour plus tard">' + esc(item.rag || '') + '</textarea>'
      + '<div class="iamail-row"><button class="btn btn-primary btn-sm" type="submit">Enregistrer</button>'
      + '<button class="btn btn-outline btn-sm" type="button" data-action="delete-category" data-id="' + esc(item.id) + '">Supprimer</button></div>'
      + '</form>'
      + '<div class="iamail-grid">'
      + '<div><h3>Étapes</h3>'
      + (item.steps || []).map(function (step) {
        return '<p><strong>' + esc(step.name) + '</strong><br><span class="iamail-help">Pièces : ' + esc(labels(step.documents) || '—')
          + '<br>Relances : ' + esc((step.relances || []).map(function (rule) { return rule.delayDays + ' j'; }).join(', ') || '—')
          + '</span> <button type="button" class="btn btn-outline btn-sm" data-action="delete-step" data-id="' + esc(step.id) + '">Retirer</button></p>';
      }).join('')
      + '<form id="form-step" class="iamail-stack" data-category="' + esc(item.id) + '">'
      + '<input class="form-control" name="name" placeholder="Nom de l\'étape" required>'
      + '<input class="form-control" name="documents" placeholder="Pièces : acte de naissance, livret">'
      + '<input class="form-control" name="relances" placeholder="Relances en jours : 7, 14">'
      + '<input class="form-control" name="besoinFiche" placeholder="Déjà dans la fiche : nom, prénom">'
      + '<input class="form-control" name="besoinTransmit" placeholder="À transmettre : nom de l\'acheteur">'
      + '<button class="btn btn-outline btn-sm" type="submit">Ajouter l\'étape</button></form></div>'
      + '<div><h3>Clients</h3>'
      + (item.clients || []).map(function (client) {
        return '<p><strong>' + esc(client.name) + '</strong><br><span class="iamail-help">' + esc((client.emails || []).join(', ')) + '</span> '
          + '<button type="button" class="btn btn-outline btn-sm" data-action="delete-client" data-id="' + esc(client.id) + '">Retirer</button></p>';
      }).join('')
      + '<form id="form-client" class="iamail-stack" data-category="' + esc(item.id) + '">'
      + '<input class="form-control" name="name" placeholder="Nom du client" required>'
      + '<input class="form-control" name="emails" placeholder="jean.dupont@cabinet.fr" required>'
      + '<button class="btn btn-outline btn-sm" type="submit">Ajouter le client</button></form>'
      + '<h3>Dossiers</h3>'
      + dossiers.map(function (row) {
        var active = row.id === state.dossierId ? ' is-active' : '';
        return '<button type="button" class="iamail-inline' + active + '" data-action="dossier" data-id="' + esc(row.id) + '">Dossier ' + esc(row.numero) + '</button>';
      }).join('')
      + '<form id="form-dossier" class="iamail-stack">'
      + '<select class="form-control" name="clientId" required><option value="">Client</option>'
      + (item.clients || []).map(function (client) {
        return '<option value="' + esc(client.id) + '">' + esc(client.name) + '</option>';
      }).join('')
      + '</select>'
      + '<input class="form-control" name="numero" placeholder="2026-014" required>'
      + (item.ficheFields || []).map(function (field) {
        return '<input class="form-control" name="fiche.' + esc(field.key) + '" placeholder="' + esc(field.label) + '">';
      }).join('')
      + '<button class="btn btn-primary btn-sm" type="submit">Ouvrir le dossier</button></form>'
      + '</div></div>';
  }

  function renderDossier() {
    var panel = document.getElementById('dossier-panel');
    var detail = state.detail;
    if (!detail) {
      panel.innerHTML = '';
      return;
    }
    var item = category();
    var steps = item ? item.steps || [] : [];
    var dossier = detail.dossier;
    panel.innerHTML = '<div class="iamail-card">'
      + '<h3>Dossier ' + esc(dossier.numero) + '</h3>'
      + '<p class="iamail-help">Fiche dans Doc Hub. Les pièces se marquent à la main. Une relance ne part qu\'après validation de la date, et s\'arrête quand la pièce est conforme.</p>'
      + '<form id="form-fiche" class="iamail-stack">'
      + (item && item.ficheFields || []).map(function (field) {
        return '<label>' + esc(field.label) + '</label><input class="form-control" name="fiche.' + esc(field.key) + '" value="' + esc((dossier.fiche || {})[field.key] || '') + '">';
      }).join('')
      + '<button class="btn btn-outline btn-sm" type="submit">Enregistrer la fiche</button></form>'
      + '<h3>Événements</h3>'
      + (detail.events || []).map(function (event) {
        var pieces = (detail.pieces || []).filter(function (piece) { return piece.eventId === event.id; });
        return '<div><strong>' + esc(event.stepName) + '</strong> — ' + esc(event.eventDate)
          + (event.validatedAt ? ' <span class="iamail-help">date validée</span>' : ' <button type="button" class="btn btn-primary btn-sm" data-action="validate" data-id="' + esc(event.id) + '">Valider la date</button>')
          + pieces.map(function (piece) {
            var next = piece.status === 'conform' ? 'missing' : 'conform';
            var word = piece.status === 'conform' ? 'Conforme' : 'Manquant';
            return '<div class="iamail-piece"><span>' + esc(piece.label) + ' — ' + word + '</span>'
              + '<button type="button" class="btn btn-outline btn-sm" data-action="piece" data-id="' + esc(piece.id) + '" data-status="' + next + '">'
              + (piece.status === 'conform' ? 'Remettre manquant' : 'Marquer conforme') + '</button></div>';
          }).join('')
          + '</div>';
      }).join('')
      + '<form id="form-event" class="iamail-row">'
      + '<select class="form-control" name="stepId" required><option value="">Étape</option>'
      + steps.map(function (step) { return '<option value="' + esc(step.id) + '">' + esc(step.name) + '</option>'; }).join('')
      + '</select><input class="form-control" type="date" name="eventDate" required>'
      + '<button class="btn btn-outline btn-sm" type="submit">Ajouter l\'événement</button></form>'
      + '<h3>Brouillons</h3>'
      + '<button type="button" class="btn btn-primary btn-sm" data-action="relances">Préparer les relances dues</button>'
      + (detail.drafts || []).map(function (draft) {
        var where = draft.delivery === 'draft' ? (draft.folder || 'IaMail/A valider') : draft.to;
        return '<article class="iamail-draft"><strong>' + esc(draft.subject) + '</strong> — ' + esc(draft.status)
          + '<br>' + esc(where) + (draft.error ? '<br>' + esc(draft.error) : '') + '\n\n' + esc(draft.body) + '</article>';
      }).join('')
      + '<h3>Vérifier un mail reçu</h3>'
      + '<form id="form-inbound" class="iamail-stack">'
      + '<input class="form-control" name="from" type="email" placeholder="Expéditeur" required>'
      + '<input class="form-control" name="subject" placeholder="Objet, avec Dossier 2026-014" required>'
      + '<textarea class="form-control" name="body" rows="3" placeholder="Corps, ou mail transféré"></textarea>'
      + '<button class="btn btn-outline btn-sm" type="submit">Contrôler</button></form>'
      + '</div>';
  }

  function formValue(form) {
    var data = {};
    var fiche = {};
    Array.prototype.forEach.call(form.elements, function (field) {
      if (!field.name || field.disabled) return;
      if (field.type === 'checkbox') {
        data[field.name] = field.checked;
        return;
      }
      if (field.name.indexOf('fiche.') === 0) {
        fiche[field.name.slice(6)] = field.value;
        return;
      }
      data[field.name] = field.value;
    });
    if (Object.keys(fiche).length) data.fiche = fiche;
    return data;
  }

  function after(message) {
    status(message, false);
    return load();
  }

  function fail(error) {
    status(error.message || 'Erreur', true);
  }

  function onSubmit(event) {
    var form = event.target;
    if (!form || !form.id) return;
    var known = {
      'form-new-category': true,
      'form-edit-category': true,
      'form-step': true,
      'form-client': true,
      'form-dossier': true,
      'form-fiche': true,
      'form-event': true,
      'form-inbound': true
    };
    if (!known[form.id]) return;
    event.preventDefault();
    var data = formValue(form);
    var item = category();
    var task;
    if (form.id === 'form-new-category') {
      task = api('/categories', { method: 'POST', body: { name: data.name, deliveryMode: 'mail' } })
        .then(function (created) {
          state.categoryId = created.id;
          closeCreate();
        });
    } else if (form.id === 'form-edit-category') {
      task = api('/categories/' + item.id, { method: 'PUT', body: data });
    } else if (form.id === 'form-step') {
      task = api('/categories/' + item.id + '/steps', { method: 'POST', body: data });
    } else if (form.id === 'form-client') {
      task = api('/categories/' + item.id + '/clients', { method: 'POST', body: data });
    } else if (form.id === 'form-dossier') {
      data.categoryId = item.id;
      task = api('/dossiers', { method: 'POST', body: data }).then(function (created) { state.dossierId = created.id; });
    } else if (form.id === 'form-fiche') {
      task = api('/dossiers/' + state.dossierId + '/fiche', { method: 'PUT', body: { fiche: data.fiche || {} } });
    } else if (form.id === 'form-event') {
      task = api('/dossiers/' + state.dossierId + '/events', { method: 'POST', body: data });
    } else if (form.id === 'form-inbound') {
      task = api('/inbound', { method: 'POST', body: data }).then(function (result) {
        if (result.ignored) {
          var reasons = {
            expediteur_inconnu: 'Expéditeur inconnu : mail ignoré.',
            dossier_absent: 'Numéro de dossier absent : mail ignoré.',
            dossier_inconnu: 'Ce dossier n\'existe pas pour ce client : mail ignoré.'
          };
          status(reasons[result.reason] || 'Mail ignoré.', false);
          return;
        }
        state.dossierId = result.dossier.id;
        state.categoryId = result.dossier.categoryId;
        status('Mail accepté pour le dossier ' + result.numero + '.', false);
      });
    }
    if (!task) return;
    task.then(function () {
      if (form.id === 'form-inbound') return load();
      return after('Enregistré.');
    }).catch(fail);
  }

  function onClick(event) {
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.getAttribute('data-action');
    var id = button.getAttribute('data-id');
    if (action === 'open-create') {
      openCreate();
      return;
    }
    if (action === 'close-create') {
      closeCreate();
      return;
    }
    if (action === 'delete-category') {
      var target = state.categories.find(function (item) { return item.id === id; });
      var label = target ? target.name : 'cette catégorie';
      if (!global.confirm('Supprimer « ' + label + ' » ?')) return;
    }
    if (action === 'back') {
      state.categoryId = '';
      state.dossierId = '';
      state.detail = null;
      renderList();
      renderCategory();
      renderDossier();
      return;
    }
    if (action === 'category') {
      state.categoryId = id;
      state.dossierId = '';
      state.detail = null;
      renderList();
      renderCategory();
      renderDossier();
      return;
    }
    if (action === 'dossier') {
      state.dossierId = id;
      openDossier(id).catch(fail);
      return;
    }
    var task;
    if (action === 'delete-category') task = api('/categories/' + id, { method: 'DELETE' }).then(function () { state.categoryId = ''; state.dossierId = ''; state.detail = null; });
    if (action === 'delete-step') task = api('/steps/' + id, { method: 'DELETE' });
    if (action === 'delete-client') task = api('/clients/' + id, { method: 'DELETE' });
    if (action === 'validate') task = api('/events/' + id + '/validate', { method: 'POST', body: {} });
    if (action === 'piece') task = api('/pieces/' + id, { method: 'PATCH', body: { status: button.getAttribute('data-status') } });
    if (action === 'relances') {
      task = api('/relances/run', { method: 'POST', body: {} }).then(function (rows) {
        status((rows || []).length ? (rows.length + ' relance(s) préparée(s).') : 'Aucune relance due.', false);
      });
    }
    if (!task) return;
    task.then(function () { return load(); }).catch(fail);
  }

  function openDossier(id) {
    return api('/dossiers/' + id).then(function (detail) {
      state.detail = detail;
      state.dossierId = detail.dossier.id;
      state.categoryId = detail.dossier.categoryId;
      renderList();
      renderCategory();
      renderDossier();
    });
  }

  document.getElementById('iamail-app').addEventListener('submit', onSubmit);
  document.getElementById('iamail-app').addEventListener('click', onClick);
  document.getElementById('category-search').addEventListener('input', function (event) {
    state.query = event.target.value;
    renderList();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !document.getElementById('category-modal').hidden) closeCreate();
  });
  load().catch(fail);
}(window));
