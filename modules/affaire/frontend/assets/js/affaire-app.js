/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-app.js
 * RÔLE : Écran Affaire — dossiers, pièces, fiche depuis un texto, envoi de coupe.
 *
 * ENTRÉES : window.AFFAIRE_CONFIG { apiBase, jwt }
 */

(function () {
    var CONFIG = window.AFFAIRE_CONFIG || {};
    var API = (CONFIG.apiBase || '') + '/affaire';
    var JWT = CONFIG.jwt || '';
    var metier = null;
    var currentId = null;
    var detail = null;

    function $(id) { return document.getElementById(id); }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function whenLabel(value) {
        if (!value) return '';
        var date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    }

    function showPane(name) {
        var view = name === 'pieces' || name === 'relations' ? name : 'bien';
        ['bien', 'pieces', 'relations'].forEach(function (id) {
            $('pane-' + id).classList.toggle('is-hidden', id !== view);
        });
        document.querySelectorAll('[data-affaire-view]').forEach(function (button) {
            button.classList.toggle('is-on', button.getAttribute('data-affaire-view') === view);
        });
    }

    function say(message) {
        $('affaire-status').textContent = message || '';
    }

    function api(path, options) {
        var opts = options || {};
        var headers = { Authorization: 'Bearer ' + JWT };
        if (opts.json) {
            headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(opts.json);
        }
        return fetch(API + path, { method: opts.method || 'GET', headers: headers, body: opts.body })
            .then(function (res) {
                return res.json().catch(function () { return {}; }).then(function (body) {
                    if (!res.ok || body.success === false) throw new Error(body.message || 'Affaire indisponible');
                    return body.data;
                });
            });
    }

    function downloadPiece(id, filename) {
        fetch(API + '/pieces/' + encodeURIComponent(id) + '/fichier', {
            headers: { Authorization: 'Bearer ' + JWT }
        }).then(function (res) {
            if (!res.ok) throw new Error('Téléchargement impossible');
            return res.blob();
        }).then(function (blob) {
            var url = URL.createObjectURL(blob);
            var link = document.createElement('a');
            link.href = url;
            link.download = filename || 'piece';
            link.click();
            URL.revokeObjectURL(url);
        }).catch(function (error) { say(error.message); });
    }

    function fileButton(item) {
        var extra = item.partieLabel || item.filtreLabel || '';
        var name = extra ? item.label + ' · ' + extra : item.label;
        return '<li><button type="button" class="linkish" data-file="' + esc(item.id) + '" data-name="' + esc(item.filename) + '">'
            + esc(name) + ' — ' + esc(item.filename) + '</button></li>';
    }

    function bindFiles(root) {
        root.querySelectorAll('[data-file]').forEach(function (button) {
            button.addEventListener('click', function () {
                downloadPiece(button.getAttribute('data-file'), button.getAttribute('data-name'));
            });
        });
    }

    function renderList(rows) {
        var box = $('dossier-list');
        if (!rows.length) {
            box.innerHTML = '<div class="affaire-empty-state">Aucun dossier.</div>';
            return;
        }
        box.innerHTML = rows.map(function (row) {
            var owner = ownerName(row);
            var meta = [row.reference, owner, row.adresseLigne, row.superficie != null ? row.superficie + ' m²' : ''].filter(Boolean).join(' · ');
            return '<button type="button" class="affaire-card" data-open="' + esc(row.id) + '">'
                + '<span class="affaire-badge">' + esc(bienLabel(row.bien)) + '</span><strong>' + esc(row.titre) + '</strong>'
                + (meta ? '<span class="affaire-meta">' + esc(meta) + '</span>' : '') + '</button>';
        }).join('');
        box.querySelectorAll('[data-open]').forEach(function (button) {
            button.addEventListener('click', function () { openDossier(button.getAttribute('data-open')); });
        });
    }

    function renderDetail() {
        var dossier = detail.dossier;
        $('detail-title').textContent = dossier.titre;
        $('detail-meta').textContent = [dossier.bienLabel || bienLabel(dossier.bien), dossier.reference, dossier.adresseLigne]
            .filter(Boolean).join(' · ');
        AffaireContacts.paint('fiche');

        var bien = (detail.pieces || []).filter(function (item) { return !item.personneId; });
        $('piece-bien').innerHTML = bien.length
            ? bien.map(fileButton).join('')
            : '<li class="affaire-empty">Aucune pièce sur le bien.</li>';
        bindFiles($('piece-bien'));

        $('coupes').innerHTML = (detail.coupes || []).map(function (coupe) {
            var items = coupe.pieces.length
                ? coupe.pieces.map(fileButton).join('')
                : '<li class="affaire-empty">Rien pour ce public.</li>';
            var warn = (coupe.missing || []).length
                ? '<p class="affaire-warn">Manque : ' + coupe.missing.map(esc).join(', ') + '</p>'
                : '';
            return '<article class="affaire-coupe"><h4>' + esc(coupe.label) + '</h4>' + warn + '<ul>' + items + '</ul></article>';
        }).join('');
        bindFiles($('coupes'));
        renderEchanges();

        var visitorKinds = kindsFor(dossier.bien).filter(function (item) { return item.sur === 'personne'; });
        $('personnes').innerHTML = (detail.personnes || []).map(function (person) {
            var name = [person.prenom, person.nom].filter(Boolean).join(' ') || 'Sans nom';
            var last = (detail.envois || []).filter(function (item) { return item.personneId === person.id; })[0];
            var sent = last
                ? '<p class="affaire-hint">Dernière coupe « ' + esc(last.publicLabel) + ' » : '
                    + last.pieces.map(function (item) { return esc(item.filename); }).join(', ')
                    + ' — à envoyer.</p>'
                : '';
            var own = (detail.pieces || []).filter(function (item) { return item.personneId === person.id; });
            return '<article class="affaire-personne" data-person="' + esc(person.id) + '"><strong>' + esc(name)
                + '</strong><p class="affaire-hint">' + esc(person.telephone) + ' · ' + esc(person.profil)
                + (person.email ? ' · ' + esc(person.email) : '') + '</p>'
                + (person.texte ? '<p>' + esc(person.texte) + '</p>' : '')
                + '<ul class="affaire-files">' + (own.map(fileButton).join('') || '<li class="affaire-empty">Bon de visite et pièce d\'identité à ranger ici.</li>') + '</ul>'
                + '<div class="affaire-form">'
                + '<select class="form-control person-kind">' + visitorKinds.map(function (kind) {
                    return '<option value="' + esc(kind.code) + '">' + esc(kind.label) + '</option>';
                }).join('') + '</select>'
                + '<input type="file" class="form-control person-file" accept="image/*,application/pdf">'
                + '<button type="button" class="btn btn-outline btn-sm person-upload">Ranger sur la fiche</button>'
                + '<button type="button" class="btn btn-primary btn-sm person-send">Envoyer le dossier</button>'
                + '</div>' + sent + '</article>';
        }).join('');
        bindFiles($('personnes'));
        $('personnes').querySelectorAll('.affaire-personne').forEach(function (card) {
            var personId = card.getAttribute('data-person');
            card.querySelector('.person-upload').addEventListener('click', function () {
                uploadPiece(card.querySelector('.person-kind').value, card.querySelector('.person-file').files[0], personId)
                    .catch(function (error) { say(error.message); });
            });
            card.querySelector('.person-send').addEventListener('click', function () { sendTo(personId); });
        });
        if (window.AffaireBien) AffaireBien.paint(detail);
        if (window.AffaireActions) AffaireActions.paint(detail);
    }

    function renderEchanges() {
        var rows = detail.echanges || [];
        var box = $('echanges');
        if (!rows.length) {
            box.innerHTML = '<p class="affaire-empty-state">Aucun échange sur cette maison.</p>';
            return;
        }
        box.innerHTML = rows.map(function (row) {
            var meta = [whenLabel(row.at), row.qui, row.telephone].filter(Boolean).join(' · ');
            return '<article class="affaire-echange"><strong>' + esc(row.titre) + '</strong>'
                + (meta ? '<span class="affaire-meta">' + esc(meta) + '</span>' : '')
                + (row.detail ? '<p>' + esc(row.detail) + '</p>' : '')
                + '</article>';
        }).join('');
    }

    var rappelCourant = null;

    function rappelsDus(rows) {
        var now = Date.now();
        var found = [];
        (rows || []).forEach(function (row) {
            var map = row.rendezVousEtapes || {};
            Object.keys(map).forEach(function (key) {
                var item = map[key];
                if (!item || !item.rappelAt || item.rappelVu) return;
                var start = new Date(item.rappelAt).getTime();
                var at = new Date(item.at).getTime();
                if (start <= now && at > now) found.push({ id: row.id, etape: key, titre: row.titre || 'Bien', at: item.at });
            });
        });
        return found;
    }

    function fermerRappel() {
        if (!$('modal-rappel')) return;
        $('modal-rappel').classList.add('is-hidden');
        $('modal-rappel').setAttribute('aria-hidden', 'true');
        rappelCourant = null;
    }

    function montrerRappel(item) {
        if (!$('modal-rappel') || !$('rappel-texte')) return;
        rappelCourant = item;
        var when = new Date(item.at);
        var quand = Number.isNaN(when.getTime()) ? '' : when.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
        $('rappel-texte').textContent = 'Rendez-vous demain pour ' + (item.titre || 'le dossier') + (quand ? ' — ' + quand : '') + '.';
        $('modal-rappel').classList.remove('is-hidden');
        $('modal-rappel').setAttribute('aria-hidden', 'false');
        if (window.Notification && Notification.permission === 'granted') {
            try { new Notification('Rappel rendez-vous', { body: $('rappel-texte').textContent }); } catch (error) { /* la fenêtre suffit */ }
        }
    }

    function voirRappels(rows) {
        if ($('modal-rappel') && !$('modal-rappel').classList.contains('is-hidden')) return;
        var due = rappelsDus(rows);
        if (!due.length) return;
        if (window.Notification && Notification.permission === 'default') {
            try { Notification.requestPermission(); } catch (error) { /* la fenêtre suffit */ }
        }
        montrerRappel(due[0]);
    }

    function loadList() {
        return api('/dossiers').then(function (rows) {
            renderList(rows);
            voirRappels(rows);
            return rows;
        }).catch(function (error) { say(error.message); });
    }

    function clearNotice() {
        var box = $('bien-notice');
        if (!box) return;
        box.textContent = '';
        box.classList.add('is-hidden');
    }

    function notice(message) {
        var box = $('bien-notice');
        box.textContent = message || '';
        box.classList.toggle('is-hidden', !message);
    }

    function openDossier(id, keepNotice) {
        currentId = id;
        say('');
        if (!keepNotice) $('envoi-result').innerHTML = '';
        return api('/dossiers/' + encodeURIComponent(id)).then(function (data) {
            detail = data;
            $('view-list').classList.add('is-hidden');
            $('view-detail').classList.remove('is-hidden');
            $('btn-new-dossier').hidden = true;
            $('btn-parametres').hidden = true;
            fillKinds(data.dossier && data.dossier.bien);
            clearNotice();
            renderDetail();
        }).catch(function (error) { say(error.message); });
    }

    function uploadPiece(kind, file, personneId, filtre, partie) {
        if (!file) return Promise.reject(new Error('Choisissez un fichier.'));
        var body = new FormData();
        body.append('kind', kind);
        body.append('file', file);
        if (personneId) body.append('personneId', personneId);
        if (filtre) body.append('filtre', filtre);
        if (partie) body.append('partie', partie);
        return fetch(API + '/dossiers/' + encodeURIComponent(currentId) + '/pieces', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + JWT },
            body: body
        }).then(function (res) {
            return res.json().then(function (payload) {
                if (!res.ok || payload.success === false) throw new Error(payload.message || 'Enregistrement impossible');
                return openDossier(currentId);
            });
        });
    }

    function visiteurBody() {
        return {
            telephone: $('vis-phone').value,
            profil: $('vis-profil').value,
            prenom: $('vis-prenom').value,
            nom: $('vis-nom').value,
            email: $('vis-email').value,
            texte: $('vis-texte').value
        };
    }

    function createFiche() {
        return api('/dossiers/' + encodeURIComponent(currentId) + '/personnes', {
            method: 'POST',
            json: visiteurBody()
        });
    }

    function sendTo(personneId) {
        say('');
        return api('/dossiers/' + encodeURIComponent(currentId) + '/envois', {
            method: 'POST',
            json: { personneId: personneId }
        }).then(function (envoi) {
            var names = (envoi.pieces || []).map(function (item) { return item.filename; }).join(', ');
            var html = '<div class="affaire-result"><strong>Coupe « ' + esc(envoi.publicLabel)
                + ' » prête.</strong><p class="affaire-hint">' + esc(names)
                + '. L\'envoi mail ou SMS sera branché ensuite.</p></div>';
            return openDossier(currentId, true).then(function () {
                $('envoi-result').innerHTML = html;
            });
        }).catch(function (error) { say(error.message); });
    }

    function ownerName(row) {
        var list = row.contacts || [];
        var main = list.filter(function (item) { return item.principal; })[0] || list[0];
        if (!main) return '';
        return [main.prenom, main.nom].filter(Boolean).join(' ');
    }

    var draftContacts = [];

    function bienLabel(code) {
        var found = (metier && metier.biens || []).filter(function (item) { return item.code === code; })[0];
        return found ? found.label : 'Maison';
    }

    function kindsFor(bien) {
        var code = bien || 'maison';
        return (metier.pieces || []).filter(function (item) {
            return !item.biens || item.biens.indexOf(code) >= 0;
        });
    }

    function bienValue() {
        var checked = document.querySelector('input[name="dossier-bien"]:checked');
        return checked ? checked.value : 'maison';
    }

    function paintBiens(selected) {
        var box = $('dossier-biens');
        var list = (metier && metier.biens) || [];
        var current = selected || 'maison';
        if (!list.some(function (item) { return item.code === current; })) current = (list[0] && list[0].code) || '';
        box.innerHTML = list.map(function (bien) {
            return '<label><input type="radio" name="dossier-bien" value="' + esc(bien.code) + '"'
                + (bien.code === current ? ' checked' : '') + '>' + esc(bien.label) + '</label>';
        }).join('');
    }

    function openDossierModal() {
        $('modal-dossier-error').textContent = '';
        $('form-dossier').reset();
        draftContacts = [];
        AffaireContacts.paint('draft');
        paintBiens('maison');
        $('adresse-pays').value = 'France';
        $('modal-dossier').classList.remove('is-hidden');
        $('modal-dossier').setAttribute('aria-hidden', 'false');
        $('dossier-titre').focus();
    }

    function closeDossierModal() {
        $('modal-dossier').classList.add('is-hidden');
        $('modal-dossier').setAttribute('aria-hidden', 'true');
        $('modal-dossier-error').textContent = '';
    }

    function openPieceModal() {
        $('modal-piece-error').textContent = '';
        $('piece-file').value = '';
        $('piece-file-name').textContent = 'Aucun fichier choisi';
        fillKinds(detail && detail.dossier && detail.dossier.bien);
        $('modal-piece').classList.remove('is-hidden');
        $('modal-piece').setAttribute('aria-hidden', 'false');
        $('piece-kind').focus();
    }

    function closePieceModal() {
        $('modal-piece').classList.add('is-hidden');
        $('modal-piece').setAttribute('aria-hidden', 'true');
        $('modal-piece-error').textContent = '';
    }

    var photoNotes = {
        sms: 'Les photos reçues par texto ne sont pas encore importées. L\'app les enverra dans le dossier, puis les effacera du téléphone.',
        mail: 'Les photos reçues par mail ne sont pas encore importées. Elles seront rangées dans le dossier depuis l\'app.',
        telephone: 'Depuis le téléphone : choisir ou prendre les photos, les mettre dans ce dossier, puis les effacer du téléphone.'
    };

    function showPhotoSource(name) {
        var source = photoNotes[name] ? name : 'telephone';
        document.querySelectorAll('[data-photo-source]').forEach(function (button) {
            button.classList.toggle('is-on', button.getAttribute('data-photo-source') === source);
        });
        $('photos-source-note').textContent = photoNotes[source];
    }

    function openPhotos() {
        showPhotoSource('sms');
        $('modal-photos').classList.remove('is-hidden');
        $('modal-photos').setAttribute('aria-hidden', 'false');
    }

    function closePhotos() {
        $('modal-photos').classList.add('is-hidden');
        $('modal-photos').setAttribute('aria-hidden', 'true');
    }

    function selectedPieceType() {
        var code = $('piece-kind').value;
        return kindsFor(detail && detail.dossier && detail.dossier.bien).filter(function (item) {
            return item.code === code;
        })[0] || null;
    }

    function syncPhotoButton() {
        var type = selectedPieceType();
        var subtypes = (type && type.subtypes) || [];
        var photo = !!(type && type.photo);
        $('piece-photo-fields').hidden = !subtypes.length;
        $('btn-photos-source').hidden = !photo;
        $('piece-file').accept = photo ? 'image/*' : 'image/*,application/pdf';
        if (!subtypes.length) return;
        var current = $('piece-subtype').value;
        $('piece-subtype').innerHTML = subtypes.map(function (kind) {
            return '<option value="' + esc(kind.code) + '">' + esc(kind.label) + '</option>';
        }).join('');
        if (current) $('piece-subtype').value = current;
        fillFiltres();
    }

    function fillFiltres() {
        var type = selectedPieceType();
        var code = $('piece-subtype').value;
        var kind = ((type && type.subtypes) || []).filter(function (item) { return item.code === code; })[0];
        var filtres = (kind && kind.filtres) || [];
        $('piece-filtre').innerHTML = '<option value="">Sans sous-filtre</option>' + filtres.map(function (filtre) {
            return '<option value="' + esc(filtre.code) + '">' + esc(filtre.label) + '</option>';
        }).join('');
        $('piece-filtre').parentElement.hidden = !filtres.length;
    }

    function syncPartie() {
        var type = selectedPieceType();
        var code = type ? type.code : '';
        var bienCode = detail && detail.dossier && detail.dossier.bien;
        var bien = ((metier && metier.biens) || []).filter(function (item) { return item.code === bienCode; })[0];
        var doc = bien && (bien.documents || []).filter(function (item) { return item.code === code; })[0];
        var split = doc ? doc.parPartie === true : code === 'dpe';
        var parties = split && bien && bien.parties && bien.parties.length
            ? bien.parties
            : (split ? [{ code: 'bien', label: 'Le bien' }] : []);
        if (!$('piece-partie-field')) return;
        $('piece-partie-field').hidden = !parties.length;
        if (!parties.length) return;
        var current = $('piece-partie').value;
        $('piece-partie').innerHTML = parties.map(function (part) {
            return '<option value="' + esc(part.code) + '">' + esc(part.label) + '</option>';
        }).join('');
        if (current) $('piece-partie').value = current;
    }

    function fillKinds(bien) {
        var kinds = kindsFor(bien).filter(function (item) { return item.sur !== 'personne'; });
        $('piece-kind').innerHTML = kinds.map(function (kind) {
            return '<option value="' + esc(kind.code) + '">' + esc(kind.label) + '</option>';
        }).join('');
        syncPhotoButton();
        syncPartie();
    }

    document.querySelectorAll('[data-affaire-view]').forEach(function (button) {
        button.addEventListener('click', function () { showPane(button.getAttribute('data-affaire-view')); });
    });
    $('btn-new-dossier').addEventListener('click', openDossierModal);
    document.querySelectorAll('[data-close-dossier]').forEach(function (button) {
        button.addEventListener('click', closeDossierModal);
    });
    $('btn-add-piece').addEventListener('click', openPieceModal);
    $('btn-pick-file').addEventListener('click', function () { $('piece-file').click(); });
    $('piece-file').addEventListener('change', function () {
        var file = $('piece-file').files[0];
        $('piece-file-name').textContent = file ? file.name : 'Aucun fichier choisi';
    });
    $('piece-kind').addEventListener('change', function () {
        syncPhotoButton();
        syncPartie();
    });
    $('piece-subtype').addEventListener('change', fillFiltres);
    $('btn-photos-source').addEventListener('click', openPhotos);
    document.querySelectorAll('[data-photo-source]').forEach(function (button) {
        button.addEventListener('click', function () { showPhotoSource(button.getAttribute('data-photo-source')); });
    });
    document.querySelectorAll('[data-close-photos]').forEach(function (button) {
        button.addEventListener('click', closePhotos);
    });
    AffaireParametres.mount({
        getMetier: function () { return metier; },
        setMetier: function (next) {
            metier = next;
            paintBiens('maison');
        },
        api: api,
        reloadDossier: function () {
            if (!currentId) return Promise.resolve();
            return openDossier(currentId, true);
        },
        templates: function () {
            return fetch((CONFIG.apiBase || '') + '/doc-template/templates', {
                headers: { Authorization: 'Bearer ' + JWT }
            }).then(function (res) {
                return res.json().then(function (body) {
                    if (!res.ok || body.success === false) throw new Error(body.error || 'Modèles indisponibles');
                    return (body.data || []).filter(function (item) { return item.section === 'relation'; }).map(function (item) {
                        return {
                            id: String(item._id || ''),
                            slug: item.slug || '',
                            name: item.name || 'Modèle',
                            canal: item.canal === 'sms' || item.canal === 'mail' ? item.canal : ''
                        };
                    });
                });
            });
        },
        createTemplate: function (name, canal) {
            var slug = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
            var rdv = canal === 'rendez-vous';
            return fetch((CONFIG.apiBase || '') + '/doc-template/templates', {
                method: 'POST',
                headers: { Authorization: 'Bearer ' + JWT, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name,
                    kind: 'html',
                    section: 'relation',
                    slug: slug,
                    subject: rdv ? name + ' — {{rendezvous.date}}' : name,
                    content: rdv
                        ? '<p>Bonjour {{contact.prenom}} {{contact.nom}},</p><p>Rendez-vous le {{rendezvous.date}} à {{rendezvous.heure}}.</p><p>Documents à présenter :<br>{{document.liste}}</p><p>{{bien.adresse}}</p>'
                        : '<p>' + name + '</p><p>{{document.label}}</p><p>{{bien.adresse}}</p>'
                })
            }).then(function (res) {
                return res.json().then(function (body) {
                    if (!res.ok || body.success === false) throw new Error((body && body.error) || 'Création du modèle impossible');
                    var item = body.data || {};
                    return { id: String(item._id || ''), slug: item.slug || slug, name: item.name || name };
                });
            });
        }
    });
    document.querySelectorAll('[data-close-piece]').forEach(function (button) {
        button.addEventListener('click', closePieceModal);
    });
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape') return;
        if (AffaireContacts.isOpen()) return;
        if (window.AffaireParametres && AffaireParametres.isOpen()) return;
        if (window.AffaireBien && AffaireBien.isOpen()) { AffaireBien.close(); return; }
        if (window.AffaireActions && AffaireActions.isOpen()) { AffaireActions.close(); return; }
        if (!$('modal-photos').classList.contains('is-hidden')) { closePhotos(); return; }
        if (!$('modal-piece').classList.contains('is-hidden')) { closePieceModal(); return; }
        if (!$('modal-dossier').classList.contains('is-hidden')) closeDossierModal();
    });

    AffaireContacts.mount({
        getDraft: function () { return draftContacts; },
        setDraft: function (list) { draftContacts = list; },
        getFiche: function () { return (detail && detail.dossier && detail.dossier.contacts) || []; },
        setFiche: function (list) {
            return api('/dossiers/' + encodeURIComponent(currentId) + '/contacts', {
                method: 'PUT',
                json: { contacts: list }
            }).then(function () { return openDossier(currentId, true); });
        },
        onError: function (message) { say(message); },
        notice: notice,
        fonctions: function () { return (metier && metier.fonctions) || []; }
    });

    AffaireBien.mount({
        fileUrl: function (id) { return API + '/pieces/' + encodeURIComponent(id) + '/fichier'; },
        headers: function () { return { Authorization: 'Bearer ' + JWT }; },
        detail: function () { return detail; },
        biens: function () { return (metier && metier.biens) || []; },
        save: function (body) {
            return api('/dossiers/' + encodeURIComponent(currentId), { method: 'PUT', json: body });
        },
        reload: function () { return openDossier(currentId, true); },
        say: say,
        notice: notice
    });

    AffaireActions.mount({
        detail: function () { return detail; },
        diagnostiqueurs: function () {
            return api('/diagnostiqueurs?dossierId=' + encodeURIComponent(currentId));
        },
        addDiagnostiqueur: function (body) {
            return api('/diagnostiqueurs', { method: 'POST', json: body });
        },
        send: function (body) {
            return api('/dossiers/' + encodeURIComponent(currentId) + '/dpe', { method: 'POST', json: body });
        },
        act: function (body) {
            var json = body && typeof body === 'object' ? body : { code: body };
            return api('/dossiers/' + encodeURIComponent(currentId) + '/actions', {
                method: 'POST',
                json: json
            }).then(function () { return openDossier(currentId, true); });
        },
        reload: function () { return openDossier(currentId, true); },
        say: say,
        notice: notice,
        pieces: function () { return (metier && metier.pieces) || []; },
        etapes: function () { return (metier && metier.etapes) || []; },
        agenda: function () { return api('/dossiers'); }
    });

    $('form-dossier').addEventListener('submit', function (event) {
        event.preventDefault();
        $('modal-dossier-error').textContent = '';
        var contacts = draftContacts.slice();
        api('/dossiers', {
            method: 'POST',
            json: {
                titre: $('dossier-titre').value,
                reference: $('dossier-reference').value,
                bien: bienValue(),
                adresse: {
                    adresse: $('adresse-ligne').value,
                    complement: $('adresse-complement').value,
                    codePostal: $('adresse-cp').value,
                    ville: $('adresse-ville').value,
                    pays: $('adresse-pays').value
                },
                superficie: $('dossier-superficie').value,
                contacts: contacts
            }
        }).then(function (created) {
            draftContacts = [];
            closeDossierModal();
            return openDossier(created.id);
        }).catch(function (error) {
            $('modal-dossier-error').textContent = error.message;
        });
    });

    $('form-piece').addEventListener('submit', function (event) {
        event.preventDefault();
        $('modal-piece-error').textContent = '';
        var input = $('piece-file');
        var kind = $('piece-kind').value;
        var filtre = '';
        var partie = $('piece-partie-field') && !$('piece-partie-field').hidden ? $('piece-partie').value : '';
        if (!$('piece-photo-fields').hidden && $('piece-subtype').value) {
            kind = $('piece-subtype').value;
            filtre = $('piece-filtre').value;
            partie = '';
        }
        uploadPiece(kind, input.files[0], '', filtre, partie).then(function () {
            closePieceModal();
        }).catch(function (error) {
            $('modal-piece-error').textContent = error.message;
        });
    });

    $('btn-back').addEventListener('click', function () {
        $('view-detail').classList.add('is-hidden');
        $('view-list').classList.remove('is-hidden');
        $('btn-new-dossier').hidden = false;
        $('btn-parametres').hidden = false;
        currentId = null;
        loadList();
    });

    $('btn-fiche').addEventListener('click', function () {
        say('');
        createFiche().then(function () {
            $('form-visiteur').reset();
            return openDossier(currentId);
        }).catch(function (error) { say(error.message); });
    });

    $('btn-envoyer').addEventListener('click', function () {
        say('');
        createFiche().then(function (person) {
            $('form-visiteur').reset();
            return sendTo(person.id);
        }).catch(function (error) { say(error.message); });
    });

    document.querySelectorAll('[data-close-rappel]').forEach(function (button) {
        button.addEventListener('click', fermerRappel);
    });
    if ($('btn-rappel-vu')) {
        $('btn-rappel-vu').addEventListener('click', function () {
            var item = rappelCourant;
            fermerRappel();
            if (!item) return;
            api('/dossiers/' + encodeURIComponent(item.id) + '/actions', {
                method: 'POST',
                json: { code: 'rappel-vu', etape: item.etape }
            }).catch(function () {});
        });
    }
    setInterval(function () {
        api('/dossiers').then(voirRappels).catch(function () {});
    }, 60000);

    window.AffaireApp = { open: openDossier };

    api('/metier').then(function (data) {
        metier = data;
        if (window.AffaireParametres && AffaireParametres.foldPhotos) metier.pieces = AffaireParametres.foldPhotos(metier.pieces);
        paintBiens('maison');
        fillKinds('maison');
        return loadList().then(function () {
            var wanted = new URLSearchParams(window.location.search).get('dossier');
            if (wanted) return openDossier(wanted);
        });
    }).catch(function (error) { say(error.message); });
})();
