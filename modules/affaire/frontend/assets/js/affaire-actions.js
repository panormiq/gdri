/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-actions.js
 * RÔLE : Actions du bien — avis de valeur, mandat, demande de DPE.
 */

(function () {
    var hooks = {};

    function $(id) { return document.getElementById(id); }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function titreApres(action) {
        if (!action || !action.apres) return '';
        var steps = hooks.etapes ? hooks.etapes() : [];
        var name = '';
        steps.forEach(function (etape) {
            if (action.apresEtape && etape.code !== action.apresEtape) return;
            (etape.actions || []).forEach(function (item) {
                if (item.code === action.apres) name = item.titre || item.code;
            });
        });
        return name;
    }

    function whenLabel(value) {
        if (!value) return '';
        var date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString('fr-FR');
    }

    function detail() {
        return hooks.detail ? hooks.detail() : null;
    }

    function actions() {
        return localActions(detail());
    }

    function isOpen() {
        return !$('modal-prep').classList.contains('is-hidden')
            || !$('modal-rdv').classList.contains('is-hidden')
            || !$('modal-dpe').classList.contains('is-hidden');
    }

    function closeRdv() {
        $('modal-rdv').classList.add('is-hidden');
        $('modal-rdv').setAttribute('aria-hidden', 'true');
        $('modal-rdv-error').textContent = '';
    }

    function closePrep() {
        $('modal-prep').classList.add('is-hidden');
        $('modal-prep').setAttribute('aria-hidden', 'true');
        $('modal-prep-error').textContent = '';
    }

    function close() {
        if (!$('modal-prep').classList.contains('is-hidden')) {
            closePrep();
            return;
        }
        if (!$('modal-rdv').classList.contains('is-hidden')) {
            closeRdv();
            return;
        }
        $('modal-dpe').classList.add('is-hidden');
        $('modal-dpe').setAttribute('aria-hidden', 'true');
        $('modal-dpe-error').textContent = '';
    }

    function showMode(name) {
        var mode = name === 'devis' || name === 'client' ? name : 'vendeur';
        document.querySelectorAll('[data-dpe-mode]').forEach(function (button) {
            button.classList.toggle('is-on', button.getAttribute('data-dpe-mode') === mode);
        });
        $('dpe-pane-vendeur').classList.toggle('is-hidden', mode !== 'vendeur');
        $('dpe-pane-client').classList.toggle('is-hidden', mode !== 'client');
        $('dpe-pane-devis').classList.toggle('is-hidden', mode !== 'devis');
    }

    function personName(row) {
        return [row.prenom, row.nom].filter(Boolean).join(' ') || row.email || 'Diagnostiqueur';
    }

    function paintList(rows) {
        var box = $('dpe-diagnostiqueurs');
        if (!rows.length) {
            box.innerHTML = '<p class="affaire-hint">Aucun diagnostiqueur. Ajoutez-en un ci-dessous.</p>';
            return;
        }
        box.innerHTML = rows.map(function (row) {
            var meta = [row.email, row.telephone].filter(Boolean).join(' · ');
            return '<label class="affaire-check"><input type="checkbox" value="' + esc(row.id) + '"> '
                + esc(personName(row)) + (meta ? ' <span class="affaire-hint">' + esc(meta) + '</span>' : '')
                + '</label>';
        }).join('');
    }

    function loadList() {
        $('dpe-diagnostiqueurs').innerHTML = '<p class="affaire-hint">Chargement…</p>';
        return hooks.diagnostiqueurs().then(paintList).catch(function (error) {
            $('modal-dpe-error').textContent = error.message;
        });
    }

    function open() {
        $('modal-dpe-error').textContent = '';
        var seller = actions().vendeur;
        $('dpe-vendeur').textContent = seller
            ? (seller.nom || 'Vendeur') + (seller.email ? ' — ' + seller.email : ' — pas d\'e-mail')
            : 'Aucun vendeur sur la fiche.';
        $('btn-dpe-vendeur').disabled = !(seller && seller.email);
        showMode('vendeur');
        $('modal-dpe').classList.remove('is-hidden');
        $('modal-dpe').setAttribute('aria-hidden', 'false');
        loadList();
    }

    function afterSend(result) {
        var sent = (result.destinataires || []).filter(function (item) { return item.statut === 'envoye'; });
        var names = sent.map(function (item) { return item.nom || item.email; }).join(', ');
        close();
        hooks.say('');
        return hooks.reload().then(function () {
            hooks.notice('Demande envoyée' + (names ? ' à ' + names : '') + '.');
        });
    }

    function fold(value) {
        return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    function localActions(data) {
        var dossier = (data && data.dossier) || {};
        var pieces = (data && data.pieces) || [];
        var requis = dossier.bien === 'maison' || dossier.bien === 'appartement';
        var valide = pieces.some(function (item) { return item && !item.personneId && item.kind === 'dpe'; });
        var avis = dossier.avisValeur === 'accepte';
        var contacts = dossier.contacts || [];
        var seller = contacts.filter(function (item) { return fold(item.fonction) === 'vendeur'; })[0]
            || contacts.filter(function (item) { return item.principal; })[0]
            || contacts[0]
            || null;
        var items = [];
        if (!avis) items.push({ code: 'accepter-avis', label: "Accepter l'avis de valeur" });
        if (avis && !dossier.mandatAt) items.push({ code: 'mandat', label: 'Faire le mandat' });
        if (requis && !valide) items.push({ code: 'demander-dpe', label: 'Demander le DPE' });
        var server = data && data.actions;
        if (server && Array.isArray(server.items)) {
            return {
                avisAccepte: !!server.avisAccepte,
                mandatLe: server.mandatLe || null,
                dpeRequis: !!server.dpeRequis,
                dpeValide: !!server.dpeValide,
                vendeur: server.vendeur || null,
                items: server.items
            };
        }
        return {
            avisAccepte: avis,
            mandatLe: dossier.mandatAt || null,
            dpeRequis: requis,
            dpeValide: requis && valide,
            vendeur: seller ? {
                nom: [seller.prenom, seller.nom].filter(Boolean).join(' '),
                email: seller.email || ''
            } : null,
            items: items
        };
    }

    var pendingDocs = [];
    var pendingAction = null;
    var stepActions = [];
    var STEPS = [
        { code: 'prospect', label: 'Prospect' },
        { code: 'avis-valeur', label: 'Avis de valeur' },
        { code: 'mandat', label: 'Mandat' },
        { code: 'publication', label: 'Publication des annonces' },
        { code: 'visite', label: 'Visite client' },
        { code: 'offre', label: 'Offre / négociation' },
        { code: 'notaire', label: 'Signature chez le notaire' }
    ];
    var RULES = {
        photos: { action: 'relance-vendeur', etapes: { 'avis-valeur': false, publication: true, visite: false } },
        dpe: { action: 'demande-devis', etapes: { publication: true }, biens: ['maison', 'appartement'] },
        plans: { action: 'relance-vendeur', etapes: { publication: false }, biens: ['maison', 'appartement'] },
        acte: { action: 'relance-vendeur', etapes: { mandat: true, notaire: true } },
        'identite-mandant': { action: 'relance-vendeur', etapes: { mandat: true } },
        'eaux-usees': { action: 'demande-devis', etapes: { publication: true }, biens: ['maison', 'terrain'] },
        copropriete: { action: 'relance-vendeur', etapes: { publication: true, notaire: true }, biens: ['appartement'] },
        charges: { action: 'relance-vendeur', etapes: { publication: false }, biens: ['appartement'] },
        cadastre: { action: 'relance-vendeur', etapes: { publication: true, notaire: true }, biens: ['terrain'] },
        urbanisme: { action: 'relance-vendeur', etapes: { publication: true }, biens: ['terrain'] },
        'bon-visite': { action: 'relance-client', etapes: { visite: true } },
        'identite-visiteur': { action: 'relance-client', etapes: { visite: true } }
    };
    var ACTION_LABEL = {
        'relance-vendeur': 'Relance vendeur',
        'relance-client': 'Relance client',
        'demande-devis': 'Demande de devis'
    };

    function covered(uploaded, code, catalog) {
        return (uploaded || []).some(function (item) {
            if (item.kind === code) return true;
            return (catalog || []).some(function (parent) {
                return parent.code === code && (parent.subtypes || []).some(function (sub) { return sub.code === item.kind; });
            });
        });
    }

    function choixBien(dossier, code) {
        var list = hooks.biens ? hooks.biens() : [];
        var bien = list.filter(function (item) { return item.code === dossier.bien; })[0];
        if (!bien || !bien.documents) return null;
        return bien.documents.filter(function (item) { return item.code === code; })[0] || false;
    }

    function fallbackBesoins(data) {
        var dossier = (data && data.dossier) || {};
        var uploaded = (data && data.pieces) || [];
        var catalog = hooks.pieces ? hooks.pieces() : [];
        var etapes = hooks.etapes && hooks.etapes() && hooks.etapes().length ? hooks.etapes() : null;
        if (!etapes) {
            etapes = STEPS.map(function (etape) {
                var documents = [];
                Object.keys(RULES).forEach(function (code) {
                    var rule = RULES[code];
                    if (!Object.prototype.hasOwnProperty.call(rule.etapes, etape.code)) return;
                    documents.push({ code: code, obligatoire: rule.etapes[etape.code] === true });
                });
                return { code: etape.code, label: etape.label, documents: documents };
            });
        }
        var current = etapes.filter(function (item) { return item.code === dossier.etape; })[0] || etapes[0];
        var documents = (current.documents || []).map(function (doc) {
            var piece = catalog.filter(function (item) { return item.code === doc.code; })[0];
            var rule = RULES[doc.code] || {};
            var choisi = choixBien(dossier, doc.code);
            if (choisi === false) return null;
            var biens = (piece && piece.biens && piece.biens.length) ? piece.biens : (rule.biens || null);
            if (!choisi && biens && dossier.bien && biens.indexOf(dossier.bien) < 0) return null;
            var action = (piece && piece.action) || rule.action || 'relance-vendeur';
            return {
                code: doc.code,
                label: piece ? piece.label : doc.code,
                obligatoire: choisi ? choisi.obligatoire === true : doc.obligatoire === true,
                action: action,
                actionLabel: ACTION_LABEL[action] || 'Relance vendeur',
                present: covered(uploaded, doc.code, catalog)
            };
        }).filter(Boolean);
        var seen = {};
        documents.forEach(function (doc) { seen[doc.code] = true; });
        var from = etapes.findIndex(function (item) { return item.code === current.code; });
        var manquants = [];
        etapes.slice(0, Math.max(0, from)).forEach(function (etape) {
            (etape.documents || []).forEach(function (doc) {
                if (seen[doc.code]) return;
                var piece = catalog.filter(function (item) { return item.code === doc.code; })[0];
                var rule = RULES[doc.code] || {};
                var choisi = choixBien(dossier, doc.code);
                if (choisi === false) return;
                var biens = (piece && piece.biens && piece.biens.length) ? piece.biens : (rule.biens || null);
                if (!choisi && biens && dossier.bien && biens.indexOf(dossier.bien) < 0) return;
                if (covered(uploaded, doc.code, catalog)) return;
                seen[doc.code] = true;
                var action = (piece && piece.action) || rule.action || 'relance-vendeur';
                manquants.push({
                    code: doc.code,
                    label: piece ? piece.label : doc.code,
                    obligatoire: choisi ? choisi.obligatoire === true : doc.obligatoire === true,
                    action: action,
                    actionLabel: ACTION_LABEL[action] || 'Relance vendeur',
                    etapeLabel: etape.label,
                    present: false,
                    demander: false
                });
            });
        });
        return {
            code: current.code,
            label: current.label,
            etapes: etapes.map(function (item) { return { code: item.code, label: item.label }; }),
            documents: documents,
            manquants: manquants,
            actions: current.actions || [],
            suite: []
        };
    }

    function besoinsOf(data) {
        var fromApi = data && data.besoins && data.besoins.etapes && data.besoins.etapes.length;
        var state = fromApi ? data.besoins : fallbackBesoins(data);
        if (!state.manquants) state.manquants = [];
        if (!state.actions) state.actions = actionsOfStep(data, state);
        return state;
    }

    function openDocs(docs, title) {
        pendingDocs = docs || [];
        $('modal-dpe-error').textContent = '';
        $('modal-dpe-title').textContent = title;
        $('dpe-docs').textContent = pendingDocs.map(function (doc) { return doc.label; }).join(', ');
        var seller = actions().vendeur;
        $('dpe-vendeur').textContent = seller
            ? (seller.nom || 'Vendeur') + (seller.email ? ' — ' + seller.email : ' — pas d\'e-mail')
            : 'Aucun vendeur sur la fiche.';
        $('btn-dpe-vendeur').disabled = !(seller && seller.email);
        var kinds = pendingDocs.map(function (doc) { return doc.action; });
        var only = kinds.length && kinds.every(function (kind) { return kind === kinds[0]; });
        if (only && kinds[0] === 'demande-devis') {
            showMode('devis');
            loadList();
        } else if (only && kinds[0] === 'relance-client') {
            showMode('client');
            paintClients();
        } else {
            showMode('vendeur');
        }
        $('modal-dpe').classList.remove('is-hidden');
        $('modal-dpe').setAttribute('aria-hidden', 'false');
    }

    function sendBody(cible, extra) {
        var body = {
            cible: cible,
            documents: pendingDocs.map(function (doc) {
                return { code: doc.code, partie: doc.partie || '', label: doc.label };
            })
        };
        return extra ? Object.assign(body, extra) : body;
    }

    function paintClients() {
        var data = detail() || {};
        var rows = [];
        ((data.dossier && data.dossier.contacts) || []).forEach(function (item) {
            if (!item.email) return;
            rows.push({ id: 'contact:' + item.id, label: personName(item), email: item.email });
        });
        (data.personnes || []).forEach(function (item) {
            if (!item.email) return;
            rows.push({
                id: item.id,
                label: [item.prenom, item.nom].filter(Boolean).join(' ') || item.email,
                email: item.email
            });
        });
        var box = $('dpe-clients');
        if (!rows.length) {
            box.innerHTML = '<p class="affaire-hint">Aucun client avec un e-mail.</p>';
            return;
        }
        box.innerHTML = rows.map(function (row, index) {
            return '<label class="affaire-check"><input type="radio" name="dpe-client" value="' + esc(row.id) + '"'
                + (index === 0 ? ' checked' : '') + '> ' + esc(row.label)
                + ' <span class="affaire-hint">' + esc(row.email) + '</span></label>';
        }).join('');
    }

    function phoneDigits(phone) {
        var raw = String(phone || '').replace(/\D/g, '');
        if (raw.indexOf('33') === 0) return '0' + raw.slice(2);
        return raw;
    }

    function openSms(phone, body) {
        var number = phoneDigits(phone);
        if (!number) return false;
        var ios = /iPhone|iPad/i.test(navigator.userAgent || '');
        window.location.href = (ios ? 'sms:' + number + '&body=' : 'sms:' + number + '?body=')
            + encodeURIComponent(body || '');
        return true;
    }

    function afterCanal(result) {
        if (result && result.canal === 'sms') {
            var opened = openSms(result.telephone, result.texte);
            hooks.say('');
            return hooks.reload().then(function () {
                hooks.notice(opened
                    ? 'Texto prêt à envoyer.'
                    : 'Texto préparé. Ajoutez un numéro pour l\'ouvrir sur le téléphone.');
            });
        }
        return afterSend(result);
    }

    function dossierOf() {
        return ((detail() || {}).dossier) || {};
    }

    var agenda = [];
    var calMonth = new Date();
    var weekAnchor = new Date();
    var calView = 'mois';
    var pickedDay = '';
    var rappelTouched = false;

    function dayKey(value) {
        var date = value instanceof Date ? value : new Date(value);
        if (!value || Number.isNaN(date.getTime())) return '';
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    function timeValue(value) {
        var date = new Date(value);
        if (!value || Number.isNaN(date.getTime())) return '10:00';
        var pad = function (n) { return String(n).padStart(2, '0'); };
        return pad(date.getHours()) + ':' + pad(date.getMinutes());
    }

    function halfHour(value) {
        var raw = String(value || '');
        if (raw.indexOf(':') >= 0 && raw.length <= 5) {
            var bits = raw.split(':');
            var minutes = Number(bits[1]) < 30 ? '00' : '30';
            return String(bits[0]).padStart(2, '0') + ':' + minutes;
        }
        return timeValue(value).replace(/:(\d+)$/, function (_, minutes) {
            return ':' + (Number(minutes) < 30 ? '00' : '30');
        });
    }

    function mondayOf(date) {
        var copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7));
        return copy;
    }

    function paintDay() {
        var rows = agenda.filter(function (item) { return item.day === pickedDay; });
        if (!rows.length) {
            $('rdv-day').innerHTML = '<li class="affaire-hint">Aucun rendez-vous ce jour.</li>';
            return;
        }
        $('rdv-day').innerHTML = rows.map(function (item) {
            var mine = item.mine ? ' <span class="affaire-badge">Ce bien</span>' : '';
            var cross = item.mine
                ? ' <button type="button" class="affaire-rdv-x" data-rdv="cancel" aria-label="Annuler le rendez-vous">×</button>'
                : '';
            return '<li>' + esc(item.time) + ' — ' + esc(item.titre) + mine + cross + '</li>';
        }).join('');
        $('rdv-day').querySelectorAll('[data-rdv="cancel"]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                cancelRdv();
            });
        });
    }

    function paintCalendar() {
        var year = calMonth.getFullYear();
        var month = calMonth.getMonth();
        $('rdv-month').textContent = calMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        var offset = (new Date(year, month, 1).getDay() + 6) % 7;
        var count = new Date(year, month + 1, 0).getDate();
        var html = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (label) {
            return '<span class="affaire-cal-label">' + label + '</span>';
        }).join('');
        var index;
        for (index = 0; index < offset; index += 1) html += '<span></span>';
        for (index = 1; index <= count; index += 1) {
            var key = dayKey(new Date(year, month, index));
            var marks = agenda.filter(function (item) { return item.day === key; });
            var cls = 'affaire-cal-day' + (key === pickedDay ? ' is-on' : '') + (marks.length ? ' is-busy' : '');
            html += '<button type="button" class="' + cls + '" data-day="' + key + '">' + index
                + (marks.length ? '<i>' + marks.length + '</i>' : '') + '</button>';
        }
        $('rdv-cal').innerHTML = html;
        $('rdv-cal').querySelectorAll('[data-day]').forEach(function (button) {
            button.addEventListener('click', function () {
                showWeek(button.getAttribute('data-day'));
            });
        });
        paintDay();
    }

    function paintWeek() {
        var days = [];
        var index;
        for (index = 0; index < 7; index += 1) {
            var date = new Date(weekAnchor.getFullYear(), weekAnchor.getMonth(), weekAnchor.getDate() + index);
            days.push(date);
        }
        var end = days[6];
        $('rdv-month').textContent = days[0].getDate() + ' – ' + end.toLocaleDateString('fr-FR', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
        var chosen = halfHour($('rdv-time').value);
        var startHour = 8;
        var endHour = 19;
        agenda.forEach(function (item) {
            var shown = days.some(function (date) { return dayKey(date) === item.day; });
            if (!shown) return;
            var hour = Number(String(item.slot || '').slice(0, 2));
            if (hour < startHour) startHour = hour;
            if (hour > endHour) endHour = hour;
        });
        var head = '<div class="affaire-week-head"><span></span>' + days.map(function (date) {
            return '<span>' + date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }) + '</span>';
        }).join('') + '</div>';
        var body = '';
        for (var hour = startHour; hour <= endHour; hour += 1) {
            [0, 30].forEach(function (minutes) {
                var slot = String(hour).padStart(2, '0') + ':' + (minutes === 0 ? '00' : '30');
                body += '<div class="affaire-week-row"><span class="affaire-week-hour">' + (minutes === 0 ? slot : '') + '</span>';
                days.forEach(function (date) {
                    var key = dayKey(date);
                    var marks = agenda.filter(function (item) { return item.day === key && item.slot === slot; });
                    var cls = 'affaire-week-slot'
                        + (marks.length ? ' is-busy' : '')
                        + (key === pickedDay && slot === chosen ? ' is-on' : '');
                    var label = marks.map(function (item) {
                        return item.time + ' ' + item.titre;
                    }).join(' · ');
                    var cross = marks.some(function (item) { return item.mine; })
                        ? '<span class="affaire-week-x" data-cancel="1">×</span>'
                        : '';
                    body += '<button type="button" class="' + cls + '" data-day="' + key + '" data-time="' + slot + '">'
                        + esc(label) + cross + '</button>';
                });
                body += '</div>';
            });
        }
        $('rdv-week').innerHTML = head + body;
        $('rdv-week').querySelectorAll('[data-time]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                if (event.target.getAttribute('data-cancel')) {
                    event.preventDefault();
                    cancelRdv();
                    return;
                }
                pickedDay = button.getAttribute('data-day');
                $('rdv-time').value = button.getAttribute('data-time');
                paintWeek();
            });
        });
    }

    function showWeek(day) {
        var parts = String(day || '').split('-');
        if (parts.length !== 3) return;
        pickedDay = day;
        weekAnchor = mondayOf(new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
        calMonth = new Date(weekAnchor.getFullYear(), weekAnchor.getMonth(), 1);
        calView = 'semaine';
        paintAgenda();
        var chosen = document.querySelector('#rdv-week [data-day="' + day + '"].is-on, #rdv-week [data-day="' + day + '"].is-busy');
        if (chosen && chosen.scrollIntoView) chosen.scrollIntoView({ block: 'center' });
    }

    function paintAgenda() {
        var week = calView === 'semaine';
        $('rdv-cal').classList.toggle('is-hidden', week);
        $('rdv-day').classList.toggle('is-hidden', week);
        $('rdv-week').classList.toggle('is-hidden', !week);
        $('rdv-view-mois').classList.toggle('is-on', !week);
        $('rdv-view-semaine').classList.toggle('is-on', week);
        if (week) paintWeek();
        else paintCalendar();
        syncRappel();
    }

    function shiftPeriod(step) {
        if (calView === 'semaine') {
            weekAnchor = new Date(weekAnchor.getFullYear(), weekAnchor.getMonth(), weekAnchor.getDate() + (step * 7));
            calMonth = new Date(weekAnchor.getFullYear(), weekAnchor.getMonth(), 1);
            paintWeek();
            return;
        }
        calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + step, 1);
        paintCalendar();
    }

    function loadAgenda() {
        var mine = dossierOf().id;
        var request = hooks.agenda ? hooks.agenda() : Promise.resolve([]);
        return request.then(function (rows) {
            agenda = (rows || []).reduce(function (list, row) {
                var map = row.rendezVousEtapes && Object.keys(row.rendezVousEtapes).length
                    ? row.rendezVousEtapes
                    : (row.rendezVous && row.rendezVous.at ? { [row.etape || '']: row.rendezVous } : {});
                Object.keys(map).forEach(function (key) {
                    var item = map[key] || row.rendezVous;
                    var at = item && item.at;
                    var date = new Date(at);
                    if (!at || Number.isNaN(date.getTime())) return;
                    list.push({
                        titre: row.titre || 'Bien',
                        day: dayKey(date),
                        time: timeValue(at),
                        slot: halfHour(at),
                        mine: row.id === mine && key === (dossierOf().etape || '')
                    });
                });
                return list;
            }, []).sort(function (a, b) {
                return a.time < b.time ? -1 : 1;
            });
            paintAgenda();
        }).catch(function () {
            agenda = [];
            paintAgenda();
        });
    }

    function momentRdv() {
        var time = $('rdv-time') && $('rdv-time').value;
        if (!pickedDay || !time) return null;
        var when = new Date(pickedDay + 'T' + time);
        return Number.isNaN(when.getTime()) ? null : when;
    }

    function syncRappel() {
        var box = $('rdv-rappel');
        var hint = $('rdv-rappel-hint');
        var label = box && box.closest ? box.closest('label') : null;
        if (!box) return;
        var action = actionRdv(dossierOf());
        var autorise = !action || action.rappel !== false;
        if (label) label.hidden = !autorise;
        if (!autorise) {
            box.checked = false;
            box.disabled = true;
            if (hint) hint.hidden = true;
            return;
        }
        var when = momentRdv();
        var soon = when && when.getTime() - Date.now() < 48 * 60 * 60 * 1000;
        if (soon) {
            box.checked = false;
            box.disabled = true;
            if (hint) hint.hidden = false;
            return;
        }
        box.disabled = false;
        if (hint) hint.hidden = true;
        if (rappelTouched) return;
        var dossier = dossierOf();
        var saved = dossier.rendezVous && dossier.rendezVous.at;
        if (saved && typeof dossier.rendezVous.rappel === 'boolean') box.checked = dossier.rendezVous.rappel;
        else box.checked = true;
    }

    function actionRdv(dossier) {
        var etapes = hooks.etapes ? hooks.etapes() : [];
        var etape = etapes.filter(function (item) { return item.code === dossier.etape; })[0];
        return etape && (etape.actions || []).filter(function (item) { return item.canal === 'rendez-vous'; })[0];
    }

    function dureeRdv(dossier, existing) {
        var saved = dossier.rendezVous && dossier.rendezVous.duree;
        if (existing && saved) return String(saved);
        var action = actionRdv(dossier);
        return String((action && action.duree) || 120);
    }

    function paintRdvEchanges(dossier) {
        var box = $('rdv-associer');
        var list = $('rdv-echanges');
        if (!box || !list) return;
        var action = actionRdv(dossier);
        var on = !!(action && action.associer);
        box.hidden = !on;
        if (!on) return;
        var rows = ((detail() || {}).echanges || []).filter(function (row) {
            return row.kind === 'appel' || row.kind === 'demande';
        });
        var selected = (dossier.rendezVous && dossier.rendezVous.echangeId) || '';
        if (!rows.length) {
            list.innerHTML = '<p class="affaire-hint">Aucun appel ni mail sur ce dossier.</p>';
            return;
        }
        list.innerHTML = '<label class="affaire-check"><input type="radio" name="rdv-echange" value=""> Aucun</label>'
            + rows.map(function (row) {
                var meta = [whenLabel(row.at), row.qui].filter(Boolean).join(' · ');
                return '<label class="affaire-check"><input type="radio" name="rdv-echange" value="' + esc(row.id) + '"'
                    + (row.id === selected ? ' checked' : '') + '> '
                    + esc(row.titre) + (meta ? ' · ' + esc(meta) : '') + '</label>';
            }).join('');
        if (!selected) {
            var none = list.querySelector('input[value=""]');
            if (none) none.checked = true;
        }
    }

    function openRdv() {
        var dossier = dossierOf();
        var contacts = dossier.contacts || [];
        var selected = (dossier.rendezVous && dossier.rendezVous.contactId) || '';
        var existing = dossier.rendezVous && dossier.rendezVous.at;
        var focus = existing ? new Date(existing) : new Date();
        calMonth = new Date(focus.getFullYear(), focus.getMonth(), 1);
        weekAnchor = mondayOf(focus);
        pickedDay = dayKey(focus);
        $('rdv-time').value = timeValue(existing);
        if ($('rdv-duree')) $('rdv-duree').value = dureeRdv(dossier, existing);
        rappelTouched = false;
        syncRappel();
        paintRdvEchanges(dossier);
        $('rdv-contact').innerHTML = contacts.length
            ? contacts.map(function (row) {
                var name = [row.prenom, row.nom].filter(Boolean).join(' ') || row.email || 'Contact';
                return '<option value="' + esc(row.id) + '"' + (row.id === selected ? ' selected' : '') + '>'
                    + esc(name) + '</option>';
            }).join('')
            : '<option value="">Aucun contact</option>';
        var etape = (hooks.etapes ? hooks.etapes() : []).filter(function (item) { return item.code === dossier.etape; })[0];
        if ($('modal-rdv-title')) $('modal-rdv-title').textContent = etape && etape.label ? 'Rendez-vous — ' + etape.label : 'Rendez-vous';
        $('modal-rdv-error').textContent = '';
        $('modal-rdv').classList.remove('is-hidden');
        $('modal-rdv').setAttribute('aria-hidden', 'false');
        loadAgenda();
    }

    function saveRdv(canal) {
        var time = $('rdv-time').value;
        var at = pickedDay && time ? pickedDay + 'T' + time : '';
        var contactId = $('rdv-contact').value;
        if (!at) {
            $('modal-rdv-error').textContent = 'Choisissez la date du rendez-vous.';
            return;
        }
        $('modal-rdv-error').textContent = '';
        var picked = document.querySelector('#rdv-echanges input[name="rdv-echange"]:checked');
        var lie = $('rdv-associer') && !$('rdv-associer').hidden && picked ? picked.value : '';
        hooks.act({
            code: 'rendez-vous',
            at: at,
            contactId: contactId,
            duree: Number($('rdv-duree') && $('rdv-duree').value) || 120,
            echangeId: lie,
            rappel: !!($('rdv-rappel') && $('rdv-rappel').checked && !$('rdv-rappel').disabled)
        }).then(function () {
            closeRdv();
            hooks.notice('Rendez-vous planifié.');
        }).catch(function (error) {
            $('modal-rdv-error').textContent = error.message;
        });
    }

    function cancelRdv() {
        $('modal-rdv-error').textContent = '';
        hooks.act({ code: 'annuler-rendez-vous' }).then(function () {
            closeRdv();
            hooks.notice('Rendez-vous annulé.');
        }).catch(function (error) {
            $('modal-rdv-error').textContent = error.message;
        });
    }

    function actionsOfStep(data, state) {
        if (state && state.actions) return state.actions;
        var list = hooks.etapes ? hooks.etapes() : [];
        var code = (state && state.code) || (data.dossier && data.dossier.etape);
        var found = list.filter(function (item) { return item.code === code; })[0];
        return (found && found.actions) || [];
    }

    function nextEtape(state) {
        var steps = (state && state.etapes) || (hooks.etapes ? hooks.etapes() : []);
        var code = state && state.code;
        var index = steps.findIndex(function (item) { return item.code === code; });
        return index >= 0 ? steps[index + 1] : null;
    }

    function canauxAction(action) {
        var order = ['mail', 'tel', 'sms'];
        var given = action && Array.isArray(action.canaux) ? action.canaux : [];
        var picked = given.filter(function (value) { return order.indexOf(value) >= 0; });
        if (picked.length) return order.filter(function (value) { return picked.indexOf(value) >= 0; });
        if (!action) return ['mail'];
        if (action.envoi === 'les-deux') return ['mail', 'sms'];
        if (action.envoi === 'sms') return ['sms'];
        if (action.envoi === 'appel') return ['tel'];
        if (action.envoi === 'selection') return ['mail', 'tel', 'sms'];
        return ['mail'];
    }

    function phoneOf() {
        var dossier = dossierOf();
        var id = dossier.rendezVous && dossier.rendezVous.contactId;
        var contacts = dossier.contacts || [];
        var found = id && contacts.filter(function (item) { return item.id === id; })[0];
        if (!found) found = contacts.filter(function (item) { return item.telephone; })[0] || contacts[0];
        return found && found.telephone;
    }

    function openAction(action, state) {
        if (!action) return;
        if (action.canal === 'etape-suivante') {
            var next = nextEtape(state);
            if (!next) {
                hooks.say('Dernière étape.');
                return;
            }
            hooks.act({ code: 'etape', etape: next.code }).catch(function (error) { hooks.say(error.message); });
            return;
        }
        if (action.canal === 'depot') {
            var doc = (action.documents || [])[0] || 'le document';
            var qui = titreApres(action);
            hooks.say('Déposez ' + doc + ', ' + (action.jours || 7) + ' jours après ' + (qui || 'l\'action choisie')
                + (action.envoyer !== false ? ', puis envoyez-le au client.' : '.'));
            return;
        }
        if (action.canal === 'validation') return;
        var canaux = canauxAction(action);
        if (action.canal === 'rappel' && !canaux.length) canaux = ['mail'];
        if (canaux.indexOf('tel') >= 0) {
            var phone = phoneOf();
            if (!phone && canaux.length === 1) {
                hooks.say('Aucun numéro pour appeler.');
                return;
            }
            if (phone) {
                var cfg = window.AFFAIRE_CONFIG || {};
                fetch((cfg.apiBase || '') + '/prospect/appels/proposer', {
                    method: 'POST',
                    headers: {
                        Authorization: 'Bearer ' + (cfg.jwt || ''),
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ telephone: phone, nom: '' })
                }).then(function (res) {
                    return res.json().catch(function () { return {}; }).then(function (body) {
                        if (!res.ok || body.success === false) throw new Error(body.message || 'Appel non proposé.');
                        hooks.notice(body.message || 'Appel envoyé sur le téléphone.');
                    });
                }).catch(function (error) { hooks.say(error.message); });
            }
        }
        if (canaux.indexOf('mail') < 0 && canaux.indexOf('sms') < 0) return;
        pendingAction = action;
        var planned = dossierOf().rendezVous || {};
        var docs = (action.documents || []).filter(function (code) { return code && code !== '*'; });
        var contactId = action.destinataire ? '' : (planned.contactId || '');
        var textoLabel = document.querySelector('label[for="prep-texto"]');
        $('modal-prep-title').textContent = action.titre || 'Message';
        $('modal-prep-error').textContent = '';
        $('prep-corps').value = 'Chargement…';
        $('prep-texto').checked = canaux.indexOf('sms') >= 0;
        if (textoLabel) textoLabel.hidden = canaux.indexOf('mail') < 0 || canaux.indexOf('sms') < 0;
        $('modal-prep').classList.remove('is-hidden');
        $('modal-prep').setAttribute('aria-hidden', 'false');
        hooks.send({
            cible: 'preparatif',
            apercu: true,
            template: (canaux.indexOf('sms') >= 0 && canaux.indexOf('mail') < 0 ? action.templateSms : action.template) || '',
            contactId: contactId,
            destinataire: action.destinataire || '',
            documents: docs
        }).then(function (preview) {
            $('prep-to').textContent = (preview.nom || 'Contact') + (preview.email ? ' — ' + preview.email : '');
            $('prep-sujet').value = preview.sujet || '';
            $('prep-corps').value = preview.texte || '';
        }).catch(function (error) {
            $('modal-prep-error').textContent = error.message;
        });
    }

    function submitPrep(event) {
        event.preventDefault();
        var planned = dossierOf().rendezVous || {};
        var action = pendingAction || {};
        var canaux = canauxAction(action);
        var contactId = action.destinataire ? '' : (planned.contactId || '');
        var smsOnly = canaux.indexOf('sms') >= 0 && canaux.indexOf('mail') < 0;
        $('modal-prep-error').textContent = '';
        hooks.send({
            cible: 'preparatif',
            canal: smsOnly ? 'sms' : 'mail',
            template: (smsOnly ? action.templateSms : action.template) || '',
            contactId: contactId,
            destinataire: action.destinataire || '',
            sujet: $('prep-sujet').value,
            corps: $('prep-corps').value,
            texto: !smsOnly && $('prep-texto').checked,
            documents: (action.documents || []).filter(function (code) { return code && code !== '*'; })
        }).then(function (result) {
            closePrep();
            if (result && result.texto) openSms(result.texto.telephone, result.texto.texte);
            return afterSend(result);
        }).catch(function (error) {
            $('modal-prep-error').textContent = error.message;
        });
    }

    function rdvIcon(at) {
        var date = new Date(at);
        var ready = at && !Number.isNaN(date.getTime());
        var clock = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/>'
            + '<path d="M8 4.6V8.2L10.4 9.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
        var cross = ready
            ? '<button type="button" class="affaire-rdv-x" data-rdv="cancel" aria-label="Annuler le rendez-vous">×</button>'
            : '';
        return '<span class="affaire-rdv-wrap"><button type="button" class="affaire-rdv-chip' + (ready ? '' : ' is-empty') + '" data-rdv="edit" aria-label="'
            + (ready ? 'Modifier le rendez-vous' : 'Planifier le rendez-vous') + '">'
            + '<span class="affaire-rdv-rings" aria-hidden="true"></span>'
            + '<span class="affaire-rdv-month">' + (ready ? esc(date.toLocaleDateString('fr-FR', { month: 'short' })) : '??') + '</span>'
            + '<strong>' + (ready ? date.getDate() : '??') + '</strong>'
            + '<em>' + (ready ? esc(date.toLocaleDateString('fr-FR', { weekday: 'short' })) : '??') + '</em>'
            + '<time>' + clock + (ready ? esc(timeValue(at)) : '??') + '</time></button>' + cross + '</span>';
    }

    function currentActions(data, actions) {
        if (!actions.length) return '<p class="affaire-hint">Aucune action pour cette étape.</p>';
        var at = data.dossier && data.dossier.rendezVous && data.dossier.rendezVous.at;
        return '<div class="affaire-action-row">' + actions.map(function (action) {
            if (action.canal === 'rendez-vous') return rdvIcon(at);
            if (action.canal === 'validation' && (action.issues || []).length) {
                return (action.issues || []).map(function (issue) {
                    return '<button type="button" class="btn btn-outline btn-sm" data-action="' + esc(action.code) + '" data-issue="' + esc(issue.code) + '">'
                        + esc(issue.label) + '</button>';
                }).join('');
            }
            var qui = action.canal === 'depot' || action.canal === 'rappel' ? titreApres(action) : '';
            var delai = action.canal === 'depot' || action.canal === 'rappel'
                ? ' · ' + (action.jours || (action.canal === 'depot' ? 7 : 1)) + ' j' + (qui ? ' après ' + qui : '')
                : '';
            return '<button type="button" class="btn btn-primary btn-sm" data-action="' + esc(action.code) + '">'
                + esc(action.titre || 'Action') + esc(delai) + '</button>';
        }).join('') + '</div>';
    }

    function bindCurrent(root, docs) {
        root.querySelectorAll('[data-rdv="edit"]').forEach(function (button) {
            button.addEventListener('dblclick', function (event) {
                event.preventDefault();
                openRdv();
            });
        });
        root.querySelectorAll('[data-issue]').forEach(function (button) {
            button.addEventListener('click', function () {
                hooks.act({
                    code: 'validation',
                    action: button.getAttribute('data-action'),
                    issue: button.getAttribute('data-issue')
                }).then(function () {
                    hooks.notice('Validation enregistrée.');
                }).catch(function (error) { hooks.say(error.message); });
            });
        });
        root.querySelectorAll('[data-action]').forEach(function (button) {
            button.addEventListener('click', function () {
                if (button.getAttribute('data-issue')) return;
                var code = button.getAttribute('data-action');
                openAction(stepActions.filter(function (item) { return item.code === code; })[0], lastState);
            });
        });
        root.querySelectorAll('[data-rdv]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                var kind = button.getAttribute('data-rdv');
                if (kind === 'edit') return;
                if (kind === 'cancel') {
                    event.preventDefault();
                    event.stopPropagation();
                    cancelRdv();
                    return;
                }
                if (kind === 'plan') openRdv();
            });
        });
    }

    function askButton(docs, label) {
        var names = docs.map(function (doc) { return esc(doc.label); }).join(', ');
        return '<p class="affaire-hint">' + names + '</p>'
            + '<button type="button" class="btn btn-primary btn-sm" data-ask="1">' + esc(label) + '</button>';
    }

    function bindAsk(root, docs, title) {
        var button = root.querySelector('[data-ask]');
        if (!button) return;
        button.addEventListener('click', function () { openDocs(docs, title); });
    }

    var lastState = null;

    function paint(data) {
        var state = besoinsOf(data);
        lastState = state;
        var steps = state.etapes || [];
        var currentIndex = steps.findIndex(function (item) { return item.code === state.code; });
        $('bien-etape-title').textContent = state.label || '';
        $('bien-etapes').innerHTML = steps.map(function (item, index) {
            var cls = index === currentIndex ? ' is-on' : (index < currentIndex ? ' is-done' : '');
            return '<li><button type="button" class="' + cls.trim() + '" data-etape="' + esc(item.code) + '">'
                + '<span class="affaire-rail-index">' + (index + 1) + '</span><span>' + esc(item.label) + '</span></button></li>';
        }).join('');
        $('bien-etapes').querySelectorAll('[data-etape]').forEach(function (button) {
            button.addEventListener('click', function () {
                hooks.act({ code: 'etape', etape: button.getAttribute('data-etape') })
                    .catch(function (error) { hooks.say(error.message); });
            });
        });
        var asked = (state.documents || []).filter(function (doc) { return !doc.present; });
        var manquants = state.manquants || [];
        var html = '';
        if (asked.length) html += askButton(asked, 'Demander les documents');
        if (manquants.length) {
            html += '<p class="affaire-hint">Toujours manquants : '
                + manquants.map(function (doc) { return esc(doc.label); }).join(', ')
                + '</p>';
        }
        if (!html) html = '<p class="affaire-hint">Rien à demander.</p>';
        stepActions = state.actions || [];
        $('bien-actions').innerHTML = currentActions(data, stepActions);
        bindCurrent($('bien-actions'), asked);
        $('bien-actions-plus').innerHTML = html;
        bindAsk($('bien-actions-plus'), asked, 'Documents à demander');
    }

    function selectedIds() {
        return Array.prototype.map.call(
            $('dpe-diagnostiqueurs').querySelectorAll('input:checked'),
            function (input) { return input.value; }
        );
    }

    function mount(next) {
        hooks = next || {};
        document.querySelectorAll('[data-close-prep]').forEach(function (button) {
            button.addEventListener('click', closePrep);
        });
        $('form-prep').addEventListener('submit', submitPrep);
        document.querySelectorAll('[data-close-rdv]').forEach(function (button) {
            button.addEventListener('click', closeRdv);
        });
        $('rdv-prev').addEventListener('click', function () { shiftPeriod(-1); });
        $('rdv-next').addEventListener('click', function () { shiftPeriod(1); });
        $('rdv-view-mois').addEventListener('click', function () {
            calView = 'mois';
            paintAgenda();
        });
        $('rdv-view-semaine').addEventListener('click', function () {
            calView = 'semaine';
            if (pickedDay) {
                var parts = pickedDay.split('-');
                weekAnchor = mondayOf(new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
            }
            paintAgenda();
        });
        if ($('rdv-time')) $('rdv-time').addEventListener('change', syncRappel);
        if ($('rdv-rappel')) $('rdv-rappel').addEventListener('change', function () { rappelTouched = true; });
        $('form-rdv').addEventListener('submit', function (event) {
            event.preventDefault();
            var button = event.submitter;
            var canal = button && button.getAttribute('data-rdv-save');
            saveRdv(canal || 'plan');
        });
        document.querySelectorAll('[data-close-dpe]').forEach(function (button) {
            button.addEventListener('click', close);
        });
        document.querySelectorAll('[data-dpe-mode]').forEach(function (button) {
            button.addEventListener('click', function () {
                showMode(button.getAttribute('data-dpe-mode'));
            });
        });
        $('btn-dpe-vendeur').addEventListener('click', function () {
            $('modal-dpe-error').textContent = '';
            hooks.send(sendBody('relance-vendeur')).then(afterSend).catch(function (error) {
                $('modal-dpe-error').textContent = error.message;
            });
        });
        $('btn-dpe-devis').addEventListener('click', function () {
            $('modal-dpe-error').textContent = '';
            var ids = selectedIds();
            if (!ids.length) {
                $('modal-dpe-error').textContent = 'Sélectionnez au moins un diagnostiqueur.';
                return;
            }
            hooks.send(sendBody('devis', { diagnostiqueurIds: ids })).then(afterSend).catch(function (error) {
                $('modal-dpe-error').textContent = error.message;
            });
        });
        $('btn-dpe-client').addEventListener('click', function () {
            $('modal-dpe-error').textContent = '';
            var chosen = document.querySelector('input[name="dpe-client"]:checked');
            if (!chosen) {
                $('modal-dpe-error').textContent = 'Choisissez un client.';
                return;
            }
            hooks.send(sendBody('relance-client', { personneId: chosen.value })).then(afterSend).catch(function (error) {
                $('modal-dpe-error').textContent = error.message;
            });
        });
        $('form-diagnostiqueur').addEventListener('submit', function (event) {
            event.preventDefault();
            $('modal-dpe-error').textContent = '';
            hooks.addDiagnostiqueur({
                nom: $('diag-nom').value,
                email: $('diag-email').value,
                telephone: $('diag-tel').value
            }).then(function () {
                $('form-diagnostiqueur').reset();
                return loadList();
            }).catch(function (error) {
                $('modal-dpe-error').textContent = error.message;
            });
        });
    }

    window.AffaireActions = { mount: mount, paint: paint, isOpen: isOpen, close: close };
})();
