/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-contacts.js
 * RÔLE : Tableau et fenêtre de contact, sur le modèle de la fiche client GDERPI.
 *
 * ENTRÉES : window.AffaireContacts.mount({ getDraft, setDraft, getFiche, setFiche, onError })
 */

(function () {
    var scope = 'draft';
    var editingKey = '';
    var hooks = null;

    function $(id) { return document.getElementById(id); }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function keyOf(person, index) {
        return String(person.id || person._key || ('k-' + index));
    }

    function nameOf(person) {
        return [person.prenom, person.nom].filter(Boolean).join(' ').trim() || '—';
    }

    function listOf(which) {
        var list = which === 'fiche' ? hooks.getFiche() : hooks.getDraft();
        return Array.isArray(list) ? list.slice() : [];
    }

    function store(which, list) {
        if (which === 'fiche') return hooks.setFiche(list);
        hooks.setDraft(list);
        paint('draft');
        return Promise.resolve();
    }

    function withPrincipal(list, key) {
        var found = false;
        var next = list.map(function (person, index) {
            var on = keyOf(person, index) === key;
            if (on) found = true;
            return Object.assign({}, person, { principal: on });
        });
        if (!found && next.length) next[0].principal = true;
        if (!next.some(function (person) { return person.principal; }) && next.length) next[0].principal = true;
        return next;
    }

    function paint(which) {
        var body = $(which === 'fiche' ? 'fiche-contacts-body' : 'draft-contacts-body');
        if (!body) return;
        var list = listOf(which);
        if (!list.length) {
            body.innerHTML = '<tr><td colspan="7" class="is-empty">Aucun contact. Cliquez sur + Contact.</td></tr>';
            return;
        }
        function mailLink(value) {
            var email = String(value || '').trim();
            if (!email) return '—';
            return '<a href="mailto:' + esc(email) + '">' + esc(email) + '</a>';
        }
        function telLink(person, key) {
            var phone = String(person.telephone || '').trim();
            if (!phone) return '—';
            return '<button type="button" class="affaire-call" data-call="' + esc(key) + '">' + esc(phone) + '</button>';
        }
        body.innerHTML = list.map(function (person, index) {
            var key = keyOf(person, index);
            var star = person.principal
                ? '<span class="affaire-star" title="Contact principal">★</span>'
                : '<button type="button" class="affaire-star is-off" data-principal="' + esc(key) + '" title="Définir principal">☆</button>';
            return '<tr data-contact-row data-key="' + esc(key) + '">'
                + '<td>' + star + '</td>'
                + '<td>' + esc(nameOf(person)) + '</td>'
                + '<td>' + esc(person.service || '—') + '</td>'
                + '<td>' + esc(person.fonction || '—') + '</td>'
                + '<td>' + mailLink(person.email) + '</td>'
                + '<td>' + telLink(person, key) + '</td>'
                + '<td><button type="button" class="btn btn-outline btn-sm" data-drop="' + esc(key) + '">Suppr.</button></td>'
                + '</tr>';
        }).join('');
        body.querySelectorAll('[data-contact-row]').forEach(function (row) {
            row.addEventListener('dblclick', function (event) {
                if (event.target.closest('a, button')) return;
                open(which, row.getAttribute('data-key'));
            });
        });
        body.querySelectorAll('[data-call]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                var key = button.getAttribute('data-call');
                var person = list.filter(function (item, index) { return keyOf(item, index) === key; })[0];
                if (person) proposeCall(person);
            });
        });
        body.querySelectorAll('[data-principal]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                var key = button.getAttribute('data-principal');
                store(which, withPrincipal(listOf(which), key)).catch(function (error) {
                    hooks.onError(error.message);
                });
            });
        });
        body.querySelectorAll('[data-drop]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                var key = button.getAttribute('data-drop');
                var next = listOf(which).filter(function (person, index) { return keyOf(person, index) !== key; });
                if (next.length && !next.some(function (person) { return person.principal; })) next[0].principal = true;
                store(which, next).catch(function (error) { hooks.onError(error.message); });
            });
        });
    }

    function paintFonctions(current) {
        var list = hooks.fonctions ? hooks.fonctions() : [];
        var labels = list.map(function (item) { return item.label; }).filter(Boolean);
        if (!labels.length) labels = ['Propriétaire'];
        if (current && labels.indexOf(current) < 0) labels.unshift(current);
        $('contact-fonction').innerHTML = labels.map(function (label) {
            return '<option value="' + esc(label) + '">' + esc(label) + '</option>';
        }).join('');
        $('contact-fonction').value = current && labels.indexOf(current) >= 0 ? current : labels[0];
    }

    function fill(person, isNew) {
        $('contact-prenom').value = person.prenom || '';
        $('contact-nom').value = person.nom || '';
        $('contact-service').value = person.service || '';
        paintFonctions(person.fonction || 'Propriétaire');
        $('contact-email').value = person.email || '';
        $('contact-tel').value = person.telephone || '';
        $('contact-principal').checked = person.principal === true || (isNew && !listOf(scope).length);
        $('modal-contact-title').textContent = isNew ? 'Nouveau contact' : 'Modifier le contact';
        $('modal-contact-error').textContent = '';
    }

    function open(which, key) {
        scope = which;
        if (key) {
            var found = null;
            listOf(which).forEach(function (person, index) {
                if (keyOf(person, index) === key) found = person;
            });
            if (!found) return;
            editingKey = key;
            fill(found, false);
        } else {
            editingKey = '';
            fill({ fonction: 'Propriétaire', principal: !listOf(which).length }, true);
        }
        $('modal-contact').classList.remove('is-hidden');
        $('modal-contact').setAttribute('aria-hidden', 'false');
        $('contact-prenom').focus();
    }

    function close() {
        $('modal-contact').classList.add('is-hidden');
        $('modal-contact').setAttribute('aria-hidden', 'true');
        $('modal-contact-error').textContent = '';
    }

    function readForm() {
        return {
            prenom: $('contact-prenom').value.trim(),
            nom: $('contact-nom').value.trim(),
            service: $('contact-service').value.trim(),
            fonction: $('contact-fonction').value.trim() || 'Propriétaire',
            email: $('contact-email').value.trim(),
            telephone: $('contact-tel').value.trim(),
            principal: $('contact-principal').checked
        };
    }

    function save(event) {
        event.preventDefault();
        var draft = readForm();
        if (!draft.prenom && !draft.nom && !draft.email && !draft.telephone) {
            $('modal-contact-error').textContent = 'Indiquez au moins un nom, un email ou un téléphone.';
            return;
        }
        var list = listOf(scope);
        if (editingKey) {
            list = list.map(function (person, index) {
                if (keyOf(person, index) !== editingKey) return person;
                return Object.assign({}, person, draft);
            });
        } else {
            draft._key = 'new-' + Date.now();
            list.push(draft);
        }
        if (draft.principal) {
            var keep = editingKey || draft._key;
            list = list.map(function (person, index) {
                return Object.assign({}, person, { principal: keyOf(person, index) === keep });
            });
        } else if (!list.some(function (person) { return person.principal; }) && list.length) {
            list[0] = Object.assign({}, list[0], { principal: true });
        }
        store(scope, list).then(close).catch(function (error) {
            $('modal-contact-error').textContent = error.message;
        });
    }

    var phoneTab = 'appel';
    var phoneJournal = { appels: [], textos: [] };

    function proposeCall(person) {
        var cfg = window.AFFAIRE_CONFIG || {};
        var nom = nameOf(person);
        fetch((cfg.apiBase || '') + '/prospect/appels/proposer', {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + (cfg.jwt || ''),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                telephone: person.telephone || '',
                nom: nom === '—' ? '' : nom,
                contactId: person.id || ''
            })
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok || body.success === false) throw new Error(body.message || 'Appel non proposé.');
                if (hooks.notice) hooks.notice(body.message || 'Appel envoyé sur le téléphone.');
            });
        }).catch(function (error) {
            if (hooks.onError) hooks.onError(error.message);
        });
    }

    function phoneApi(path, options) {
        var cfg = window.AFFAIRE_CONFIG || {};
        var opts = options || {};
        var headers = { Authorization: 'Bearer ' + (cfg.jwt || '') };
        if (opts.json) {
            headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(opts.json);
        }
        return fetch((cfg.apiBase || '') + '/affaire' + path, {
            method: opts.method || 'GET',
            headers: headers,
            body: opts.body
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (body) {
                if (!res.ok || body.success === false) throw new Error(body.message || 'Téléphone indisponible');
                return body.data;
            });
        });
    }

    function applyInfo(info) {
        if (!info) return;
        if (info.prenom) $('contact-prenom').value = info.prenom;
        if (info.nom) $('contact-nom').value = info.nom;
        if (info.email) $('contact-email').value = info.email;
        if (info.telephone) $('contact-tel').value = info.telephone;
        if (info.texte != null) $('phone-texte').value = info.texte;
    }

    function whenLabel(value) {
        var date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    }

    function showTab(tab) {
        phoneTab = tab === 'texto' ? 'texto' : 'appel';
        $('phone-tab-appel').classList.toggle('is-on', phoneTab === 'appel');
        $('phone-tab-texto').classList.toggle('is-on', phoneTab === 'texto');
        var rows = phoneTab === 'texto' ? phoneJournal.textos : phoneJournal.appels;
        var box = $('phone-list');
        if (!rows.length) {
            box.innerHTML = '<p class="affaire-hint">' + (phoneTab === 'texto' ? 'Aucun texto remonté.' : 'Aucun appel remonté.') + '</p>';
            return;
        }
        box.innerHTML = rows.map(function (row, index) {
            var who = [row.prenom, row.nom].filter(Boolean).join(' ') || row.telephone || 'Inconnu';
            var meta = phoneTab === 'texto'
                ? String(row.texte || '').replace(/\s+/g, ' ').slice(0, 90)
                : [row.telephone, row.direction, row.connu ? '' : 'numéro seul'].filter(Boolean).join(' · ');
            return '<button type="button" class="affaire-phone-item" data-phone-pick="' + index + '"><strong>'
                + esc(who) + '</strong><span class="affaire-meta">' + esc([whenLabel(row.at), meta].filter(Boolean).join(' · '))
                + '</span></button>';
        }).join('');
        box.querySelectorAll('[data-phone-pick]').forEach(function (button) {
            button.addEventListener('click', function () {
                var row = rows[Number(button.getAttribute('data-phone-pick'))];
                applyInfo(row);
                if (phoneTab === 'appel') closePhone();
            });
        });
    }

    function openPhone() {
        $('modal-phone-error').textContent = '';
        $('phone-texte').value = '';
        $('modal-phone').classList.remove('is-hidden');
        $('modal-phone').setAttribute('aria-hidden', 'false');
        $('phone-list').textContent = 'Chargement…';
        phoneApi('/telephone').then(function (data) {
            phoneJournal = data || { appels: [], textos: [] };
            showTab(phoneTab);
        }).catch(function (error) {
            $('phone-list').textContent = '';
            $('modal-phone-error').textContent = error.message;
        });
    }

    function closePhone() {
        $('modal-phone').classList.add('is-hidden');
        $('modal-phone').setAttribute('aria-hidden', 'true');
    }

    function readPasted() {
        $('modal-phone-error').textContent = '';
        phoneApi('/telephone/lire', { method: 'POST', json: { texte: $('phone-texte').value } })
            .then(function (info) {
                applyInfo(info);
                $('phone-texte').value = info.texte || '';
            })
            .catch(function (error) { $('modal-phone-error').textContent = error.message; });
    }

    function mount(options) {
        hooks = options;
        $('btn-draft-contact').addEventListener('click', function () { open('draft', ''); });
        $('btn-owner').addEventListener('click', function () { open('fiche', ''); });
        $('btn-from-phone').addEventListener('click', openPhone);
        $('btn-read-texte').addEventListener('click', readPasted);
        document.querySelectorAll('[data-phone-tab]').forEach(function (button) {
            button.addEventListener('click', function () { showTab(button.getAttribute('data-phone-tab')); });
        });
        document.querySelectorAll('[data-close-phone]').forEach(function (button) {
            button.addEventListener('click', closePhone);
        });
        document.querySelectorAll('[data-close-contact]').forEach(function (button) {
            button.addEventListener('click', close);
        });
        $('form-contact').addEventListener('submit', save);
        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') return;
            if (!$('modal-phone').classList.contains('is-hidden')) { closePhone(); return; }
            if (!$('modal-contact').classList.contains('is-hidden')) close();
        });
        paint('draft');
    }

    window.AffaireContacts = {
        mount: mount,
        paint: paint,
        isOpen: function () { return !$('modal-contact').classList.contains('is-hidden'); }
    };
})();
