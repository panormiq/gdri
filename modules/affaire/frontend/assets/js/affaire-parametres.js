/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-parametres.js
 * RÔLE : Paramètres — listes sans formulaire, ajout dans une fenêtre.
 *        Les photos sont des sous-types, chacun avec ses sous-filtres.
 */
(function () {
    var hooks = null;
    var tab = 'pieces';
    var pending = null;
    var selectedType = -1;
    var selectedSub = -1;
    var dossierIndex = -1;
    var compositionKind = 'public';
    var biens = [];
    var pieces = [];
    var fonctions = [];
    var publics = [];
    var etapes = [];
    var modeles = [];
    var openParents = {};
    var tagCode = '';

    function $(id) { return document.getElementById(id); }

    function foldPhotos(list) {
        var loose = [];
        var kept = [];
        list.forEach(function (item) {
            var loosePhoto = item.code !== 'photos' && (item.photo === true || /^photos-/.test(item.code || ''));
            if (loosePhoto) loose.push(item);
            else kept.push(item);
        });
        if (!loose.length) return list;
        var parent = null;
        kept.forEach(function (item) { if (item.code === 'photos') parent = item; });
        if (!parent) {
            parent = {
                code: 'photos',
                label: 'Photos',
                photo: true,
                sur: '',
                biens: (loose[0].biens || []).slice(),
                subtypes: []
            };
            kept.unshift(parent);
        }
        if (!parent.subtypes) parent.subtypes = [];
        loose.forEach(function (item) {
            var subs = item.subtypes && item.subtypes.length
                ? item.subtypes
                : [{ code: item.code, label: item.label, multiple: item.code !== 'photos-principale', filtres: item.filtres || [] }];
            subs.forEach(function (sub) {
                if (parent.subtypes.some(function (row) { return row.code && row.code === sub.code; })) return;
                parent.subtypes.push(sub);
            });
        });
        parent.photo = true;
        return kept;
    }

    function partiesDuBien(item) {
        var rows = (item && item.parties) || [];
        if (rows.length) return rows.map(function (part) { return { code: part.code, label: part.label }; });
        if (item && item.code === 'appartement') {
            return [
                { code: 'bien', label: 'Le bien' },
                { code: 'parties-communes', label: 'Parties communes' }
            ];
        }
        return [{ code: 'bien', label: 'Le bien' }];
    }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function open() {
        var metier = hooks.getMetier() || {};
        biens = (metier.biens || []).map(function (item) {
            return {
                code: item.code,
                label: item.label,
                parties: partiesDuBien(item),
                documents: (item.documents || []).map(function (doc) {
                    return { code: doc.code, obligatoire: doc.obligatoire === true, parPartie: doc.parPartie === true };
                })
            };
        });
        pieces = (metier.pieces || []).map(function (item) {
            return {
                code: item.code,
                label: item.label,
                photo: item.photo === true,
                sur: item.sur || '',
                biens: (item.biens || []).slice(),
                action: item.action || 'relance-vendeur',
                subtypes: (item.subtypes || []).map(function (sub) {
                    return {
                        code: sub.code,
                        label: sub.label,
                        multiple: sub.multiple !== false,
                        filtres: (sub.filtres || []).map(function (filtre) { return { code: filtre.code, label: filtre.label }; })
                    };
                })
            };
        });
        fonctions = (metier.fonctions || []).map(function (item) { return { code: item.code, label: item.label }; });
        publics = (metier.publics || []).map(function (item) {
            return {
                code: item.code,
                label: item.label,
                documents: (item.documents || []).map(function (doc) { return { code: doc.code, obligatoire: doc.obligatoire === true }; })
            };
        });
        etapes = (metier.etapes || []).map(function (item) {
            return {
                code: item.code,
                label: item.label,
                documents: (item.documents || []).map(function (doc) {
                    return { code: doc.code, obligatoire: doc.obligatoire === true };
                }),
                actions: (item.actions || []).map(actionVue)
            };
        });
        pieces = foldPhotos(pieces);
        tab = 'pieces';
        selectedType = -1;
        selectedSub = -1;
        $('modal-parametres-error').textContent = '';
        document.querySelectorAll('[data-param-tab]').forEach(function (button) {
            button.classList.toggle('is-on', button.getAttribute('data-param-tab') === 'pieces');
        });
        paint();
        $('modal-parametres').classList.remove('is-hidden');
        $('modal-parametres').setAttribute('aria-hidden', 'false');
    }

    function modelesDe(canal) {
        return modeles.filter(function (item) { return !item.canal || item.canal === canal; });
    }

    function optionsModele(canal, actuel) {
        return '<option value="">Choisir un modèle</option>' + modelesDe(canal).map(function (item) {
            var value = item.slug || item.id;
            return '<option value="' + esc(value) + '"' + (value === actuel ? ' selected' : '') + '>' + esc(item.name) + '</option>';
        }).join('');
    }

    function fillActionForm() {
        var target = compositionTarget();
        var canalChoisi = $('etape-action-canal').value;
        var suite = canalChoisi === 'etape-suivante';
        var rdv = canalChoisi === 'rendez-vous';
        var echange = canalChoisi === 'echange';
        var depot = canalChoisi === 'depot';
        var relance = canalChoisi === 'rappel';
        var validation = canalChoisi === 'validation';
        var coches = canauxCoches();
        var veutMail = ((echange || relance) && coches.indexOf('mail') >= 0) || (depot && $('etape-action-envoyer') && $('etape-action-envoyer').checked);
        var veutSms = (echange || relance) && coches.indexOf('sms') >= 0;
        var currentDoc = $('etape-action-docs').value;
        var docs = depot ? pieces : ((target && target.documents) || []);
        $('etape-action-docs').innerHTML = (depot ? '<option value="">Choisir un document</option>' : '<option value="*">Tous les documents</option>')
            + docs.map(function (doc) {
                return '<option value="' + esc(doc.code) + '">' + esc(doc.label || pieceLabel(doc.code)) + '</option>';
            }).join('');
        if (currentDoc) $('etape-action-docs').value = currentDoc;
        var mailActuel = $('etape-action-template').value;
        var smsActuel = $('etape-action-template-sms') ? $('etape-action-template-sms').value : '';
        $('etape-action-template').innerHTML = optionsModele('mail', mailActuel);
        if ($('etape-action-template-sms')) $('etape-action-template-sms').innerHTML = optionsModele('sms', smsActuel);
        if ($('etape-action-docs-label')) $('etape-action-docs-label').textContent = depot ? 'Document déposé' : 'Documents';
        if ($('etape-action-apres')) {
            var apresActuel = $('etape-action-apres').value;
            $('etape-action-apres').innerHTML = optionsApres(apresActuel);
        }
        if ($('etape-action-destinataire')) {
            var roleActuel = $('etape-action-destinataire').value;
            $('etape-action-destinataire').innerHTML = '<option value="">Choisir un rôle</option>'
                + '<option value="user"' + (roleActuel === 'user' ? ' selected' : '') + '>Utilisateur</option>'
                + fonctions.map(function (item) {
                return '<option value="' + esc(item.code) + '"' + (item.code === roleActuel ? ' selected' : '') + '>' + esc(item.label) + '</option>';
            }).join('');
        }
        if ($('etape-action-jours-hint')) {
            $('etape-action-jours-hint').textContent = depot
                ? 'Par défaut 7 jours après l\'action choisie, par exemple après le RDV R1.'
                : 'Jours après l\'action choisie, pour relancer le client.';
        }
        if ($('etape-action-destinataire-field')) $('etape-action-destinataire-field').hidden = !relance;
        if ($('etape-action-envoi-field')) $('etape-action-envoi-field').hidden = !(echange || relance);
        if ($('etape-action-tel-label')) $('etape-action-tel-label').hidden = !echange;
        if ($('etape-action-duree-field')) $('etape-action-duree-field').hidden = !rdv;
        if ($('etape-action-associer-field')) $('etape-action-associer-field').hidden = !rdv;
        if ($('etape-action-rappel-field')) $('etape-action-rappel-field').hidden = !rdv;
        if ($('etape-action-jours-field')) $('etape-action-jours-field').hidden = !(depot || relance);
        if ($('etape-action-envoyer-field')) $('etape-action-envoyer-field').hidden = !depot;
        if ($('etape-action-docs-field')) $('etape-action-docs-field').hidden = true;
        if ($('etape-action-issues-field')) $('etape-action-issues-field').hidden = !validation;
        $('etape-action-mail').hidden = !(veutMail || veutSms);
        if ($('etape-action-template-mail-field')) $('etape-action-template-mail-field').hidden = !veutMail;
        if ($('etape-action-template-sms-field')) $('etape-action-template-sms-field').hidden = !veutSms;
        if (validation) paintIssues();
    }

    var actionEdit = -1;
    var issuesDraft = [];

    function paintIssues() {
        var box = $('etape-action-issues');
        if (!box) return;
        box.innerHTML = issuesDraft.map(function (item, index) {
            return '<div class="affaire-setting"><strong>' + esc(item.label) + '</strong>'
                + '<button type="button" class="affaire-setting-x" data-issue-del="' + index + '" aria-label="Retirer">×</button></div>';
        }).join('') || '<p class="affaire-empty-state">Ajoutez un résultat, par exemple Mandat obtenu.</p>';
        box.querySelectorAll('[data-issue-del]').forEach(function (button) {
            button.addEventListener('click', function () {
                issuesDraft.splice(Number(button.getAttribute('data-issue-del')), 1);
                paintIssues();
            });
        });
    }

    function applyActionForm(action) {
        $('etape-action-titre').value = action.titre || '';
        if ($('etape-action-canal')) $('etape-action-canal').value = action.canal || 'echange';
        var canaux = canauxAction(action, action.canal);
        if ($('etape-action-mail-check')) $('etape-action-mail-check').checked = canaux.indexOf('mail') >= 0;
        if ($('etape-action-tel-check')) $('etape-action-tel-check').checked = canaux.indexOf('tel') >= 0;
        if ($('etape-action-sms-check')) $('etape-action-sms-check').checked = canaux.indexOf('sms') >= 0;
        fillActionForm();
        if ($('etape-action-duree') && action.duree) $('etape-action-duree').value = String(action.duree);
        if ($('etape-action-associer')) $('etape-action-associer').checked = action.associer === true;
        if ($('etape-action-rappel')) $('etape-action-rappel').checked = action.rappel !== false;
        if ($('etape-action-jours') && action.jours) $('etape-action-jours').value = String(action.jours);
        if ($('etape-action-envoyer')) $('etape-action-envoyer').checked = action.envoyer !== false;
        issuesDraft = (action.issues || []).map(function (item) { return { code: item.code || '', label: item.label || '' }; });
        fillActionForm();
        if (action.documents && action.documents[0] && $('etape-action-docs')) $('etape-action-docs').value = action.documents[0];
        if (action.template && $('etape-action-template')) $('etape-action-template').value = action.template;
        if (action.templateSms && $('etape-action-template-sms')) $('etape-action-template-sms').value = action.templateSms;
        if (action.destinataire && $('etape-action-destinataire')) $('etape-action-destinataire').value = action.destinataire;
        if (action.apres && $('etape-action-apres')) {
            var etapeCourante = compositionTarget();
            $('etape-action-apres').value = (action.apresEtape || (etapeCourante && etapeCourante.code) || '') + '/' + action.apres;
        }
    }

    function optionsApres(actuel) {
        var target = compositionTarget();
        var self = actionEdit >= 0 && target ? (target.actions || [])[actionEdit] : null;
        var html = '<option value="">Choisir une action</option>';
        etapes.forEach(function (etape) {
            (etape.actions || []).forEach(function (action) {
                if (self && target && etape.code === target.code && action.code === self.code) return;
                var value = etape.code + '/' + action.code;
                html += '<option value="' + esc(value) + '"' + (value === actuel ? ' selected' : '') + '>'
                    + esc(etape.label + ' · ' + action.titre) + '</option>';
            });
        });
        return html;
    }

    function roleLabel(code) {
        if (code === 'user') return 'Utilisateur';
        var found = fonctions.filter(function (item) { return item.code === code; })[0];
        return found ? found.label : (code || '');
    }

    function titreApres(action) {
        if (!action || !action.apres) return '';
        var name = '';
        etapes.forEach(function (etape) {
            if (action.apresEtape && etape.code !== action.apresEtape) return;
            (etape.actions || []).forEach(function (item) {
                if (item.code === action.apres) name = item.titre;
            });
        });
        return name;
    }

    function openActionModal(index) {
        if (compositionKind !== 'etape' || !compositionTarget()) return;
        $('etape-action-error').textContent = '';
        $('form-etape-action').reset();
        actionEdit = typeof index === 'number' && index >= 0 ? index : -1;
        issuesDraft = [];
        var action = actionEdit >= 0 ? ((compositionTarget().actions || [])[actionEdit]) : null;
        if ($('modal-etape-action-title')) $('modal-etape-action-title').textContent = action ? 'Modifier l\'action' : 'Créer une action';
        if ($('btn-add-etape-action')) $('btn-add-etape-action').textContent = action ? 'Enregistrer' : 'Créer l\'action';
        if (action) applyActionForm(action);
        else fillActionForm();
        $('modal-etape-action').classList.remove('is-hidden');
        $('modal-etape-action').setAttribute('aria-hidden', 'false');
        $('etape-action-titre').focus();
    }

    function closeActionModal() {
        if (!$('modal-etape-action')) return;
        $('modal-etape-action').classList.add('is-hidden');
        $('modal-etape-action').setAttribute('aria-hidden', 'true');
    }

    function close() {
        closeActionModal();
        closePieceTags();
        closeAdd();
        closeComposition();
        $('modal-parametres').classList.add('is-hidden');
        $('modal-parametres').setAttribute('aria-hidden', 'true');
    }

    function row(item, kind, index, on, action) {
        var remove = item.sur
            ? ''
            : '<button type="button" class="affaire-setting-x" data-param-del="' + esc(kind) + '" data-index="' + index + '" aria-label="Retirer">×</button>';
        var mark = item.sur ? 'Fiche' : '';
        var nested = kind === 'subtype' ? ' affaire-setting--sub' : (kind === 'filtre' ? ' affaire-setting--filtre' : '');
        var edit = '<button type="button" class="affaire-mini" data-edit="' + esc(kind) + '" data-index="' + index + '">Modifier</button>';
        return '<div class="affaire-setting' + nested + (on ? ' is-on' : '') + '" data-pick="' + esc(kind) + '" data-index="' + index + '" data-code="' + esc(item.code || '') + '"><strong>' + esc(item.label) + '</strong>'
            + (mark ? '<span class="affaire-badge">' + mark + '</span>' : '')
            + edit
            + (action || '')
            + remove + '</div>';
    }

    function pieceRows() {
        return pieces.map(function (item, index) {
            var on = index === selectedType;
            var toggle = '<button type="button" class="affaire-mini" data-subs="' + index + '">'
                + (on ? 'Masquer' : 'Sous-types') + '</button>';
            var html = row(item, 'piece', index, on, toggle);
            if (!on) return html;
            var subs = item.subtypes || [];
            if (selectedSub >= subs.length) selectedSub = -1;
            html += '<button type="button" class="affaire-mini" data-add="subtype" data-index="' + index + '">Créer un sous-type</button>';
            html += subs.map(function (sub, subIndex) {
                var subOn = subIndex === selectedSub;
                var subAction = subOn
                    ? '<button type="button" class="affaire-mini" data-add="filtre">Créer un sous-filtre</button>'
                    : '';
                var filters = subOn
                    ? (sub.filtres || []).map(function (filtre, filtreIndex) { return row(filtre, 'filtre', filtreIndex); }).join('')
                    : '';
                return row(sub, 'subtype', subIndex, subOn, subAction) + filters;
            }).join('');
            return html;
        }).join('');
    }

    function paint() {
        var pane = $('param-pane');
        if (tab === 'biens') {
            pane.innerHTML = '<p class="affaire-hint">Les documents se choisissent en cliquant sur le type de pièce.</p>'
                + '<div class="affaire-setting-tools"><button type="button" class="btn btn-primary btn-sm" data-add="bien">Ajouter type de bien</button></div>'
                + '<div class="affaire-setting-list">' + (biens.map(function (item, index) { return row(item, 'bien', index); }).join('') || '<p class="affaire-empty-state">Aucun type de bien.</p>') + '</div>';
        } else if (tab === 'dossiers') {
            pane.innerHTML = '<div class="affaire-setting-tools"><button type="button" class="btn btn-primary btn-sm" data-add="public">Ajouter type de dossier</button></div>'
                + '<div class="affaire-setting-list">' + (publics.map(function (item, index) { return row(item, 'public', index); }).join('') || '<p class="affaire-empty-state">Aucun type de dossier.</p>') + '</div>';
        } else if (tab === 'etapes') {
            pane.innerHTML = '<p class="affaire-hint">Ajoutez une étape ou changez l\'ordre. Cliquez une étape pour ses actions. Les documents se choisissent en cliquant sur le type de pièce.</p>'
                + '<div class="affaire-setting-tools"><button type="button" class="btn btn-primary btn-sm" data-add="etape">Ajouter une étape</button></div>'
                + '<div class="affaire-setting-list">' + (etapes.map(function (item, index) {
                    return '<div class="affaire-setting" data-pick="etape" data-index="' + index + '"><strong>'
                        + (index + 1) + '. ' + esc(item.label) + '</strong>'
                        + '<button type="button" class="affaire-mini" data-edit="etape" data-index="' + index + '">Modifier</button>'
                        + '<button type="button" class="affaire-mini" data-etape-move="-1" data-index="' + index + '"' + (index === 0 ? ' disabled' : '') + '>Monter</button>'
                        + '<button type="button" class="affaire-mini" data-etape-move="1" data-index="' + index + '"' + (index === etapes.length - 1 ? ' disabled' : '') + '>Descendre</button>'
                        + '<button type="button" class="affaire-setting-x" data-param-del="etape" data-index="' + index + '" aria-label="Retirer">×</button></div>';
                }).join('') || '<p class="affaire-empty-state">Aucune étape.</p>') + '</div>';
        } else if (tab === 'fonctions') {
            pane.innerHTML = '<div class="affaire-setting-tools"><button type="button" class="btn btn-primary btn-sm" data-add="fonction">Ajouter fonction</button></div>'
                + '<div class="affaire-setting-list">' + (fonctions.map(function (item, index) { return row(item, 'fonction', index); }).join('') || '<p class="affaire-empty-state">Aucune fonction.</p>') + '</div>';
        } else {
            pane.innerHTML = '<p class="affaire-hint">Cliquez un type de pièce pour choisir où il est demandé, et quelles actions le requièrent.</p>'
                + '<div class="affaire-setting-tools"><button type="button" class="btn btn-primary btn-sm" data-add="piece">Ajouter type de pièce</button></div>'
                + '<div class="affaire-setting-list">' + (pieceRows() || '<p class="affaire-empty-state">Aucun type de pièce.</p>') + '</div>';
        }
        bind();
    }

    function bind() {
        $('param-pane').querySelectorAll('[data-edit]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                askEdit(button.getAttribute('data-edit'), Number(button.getAttribute('data-index')));
            });
        });
        $('param-pane').querySelectorAll('[data-add]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                ask(button.getAttribute('data-add'), button.getAttribute('data-index'));
            });
        });
        $('param-pane').querySelectorAll('[data-subs]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                var index = Number(button.getAttribute('data-subs'));
                selectedType = selectedType === index ? -1 : index;
                selectedSub = -1;
                paint();
            });
        });
        $('param-pane').querySelectorAll('[data-etape-move]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                var index = Number(button.getAttribute('data-index'));
                var next = index + Number(button.getAttribute('data-etape-move'));
                if (next < 0 || next >= etapes.length) return;
                var row = etapes.splice(index, 1)[0];
                etapes.splice(next, 0, row);
                paint();
            });
        });
        $('param-pane').querySelectorAll('[data-param-del]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                remove(button.getAttribute('data-param-del'), Number(button.getAttribute('data-index')));
            });
        });
        $('param-pane').querySelectorAll('[data-pick]').forEach(function (card) {
            card.addEventListener('click', function () {
                var pick = card.getAttribute('data-pick');
                if (pick === 'filtre' || pick === 'public') return;
                if (pick === 'etape') {
                    openComposition(Number(card.getAttribute('data-index')), pick);
                    return;
                }
                if (pick === 'bien') return;
                if (pick === 'piece' || pick === 'subtype') openPieceTags(card.getAttribute('data-code'));
            });
        });
    }

    function remove(kind, index) {
        $('modal-parametres-error').textContent = '';
        if (kind === 'bien') {
            if (biens.length < 2) {
                $('modal-parametres-error').textContent = 'Gardez au moins un type de bien.';
                return;
            }
            var gone = biens[index] && biens[index].code;
            biens.splice(index, 1);
            pieces.forEach(function (piece) {
                if (!piece.biens) return;
                piece.biens = piece.biens.filter(function (code) { return code !== gone; });
            });
        } else if (kind === 'public') {
            if (publics.length < 2) {
                $('modal-parametres-error').textContent = 'Gardez au moins un type de dossier.';
                return;
            }
            publics.splice(index, 1);
        } else if (kind === 'etape') {
            if (etapes.length < 2) {
                $('modal-parametres-error').textContent = 'Gardez au moins une étape.';
                return;
            }
            etapes.splice(index, 1);
        } else if (kind === 'fonction') {
            if (fonctions.length < 2) {
                $('modal-parametres-error').textContent = 'Gardez au moins une fonction.';
                return;
            }
            fonctions.splice(index, 1);
        } else if (kind === 'subtype') {
            var type = pieces[selectedType];
            if (type && type.subtypes) type.subtypes.splice(index, 1);
            selectedSub = -1;
        } else if (kind === 'filtre') {
            var parent = pieces[selectedType];
            var sub = parent && parent.subtypes && parent.subtypes[selectedSub];
            if (sub && sub.filtres) sub.filtres.splice(index, 1);
        } else if (pieces[index] && !pieces[index].sur) {
            var dropped = pieces[index].code;
            pieces.splice(index, 1);
            biens.forEach(function (bien) {
                bien.documents = (bien.documents || []).filter(function (doc) { return doc.code !== dropped; });
            });
            selectedType = -1;
            selectedSub = -1;
        }
        paint();
    }

    function itemAt(kind, index) {
        if (kind === 'bien') return biens[index];
        if (kind === 'etape') return etapes[index];
        if (kind === 'public') return publics[index];
        if (kind === 'fonction') return fonctions[index];
        if (kind === 'piece') return pieces[index];
        if (kind === 'subtype') {
            var type = pieces[selectedType];
            return type && type.subtypes ? type.subtypes[index] : null;
        }
        if (kind === 'filtre') {
            var parent = pieces[selectedType];
            var sub = parent && parent.subtypes ? parent.subtypes[selectedSub] : null;
            return sub && sub.filtres ? sub.filtres[index] : null;
        }
        return null;
    }

    function openName(kind, editing) {
        var titles = editing ? {
            piece: 'Modifier le type de pièce',
            bien: 'Modifier le type de bien',
            etape: 'Modifier l\'étape',
            public: 'Modifier le type de dossier',
            fonction: 'Modifier la fonction',
            subtype: 'Modifier le sous-type',
            filtre: 'Modifier le sous-filtre'
        } : {
            piece: 'Ajouter type de pièce',
            bien: 'Ajouter type de bien',
            etape: 'Ajouter une étape',
            public: 'Ajouter type de dossier',
            fonction: 'Ajouter fonction',
            subtype: 'Créer un sous-type',
            filtre: 'Ajouter un sous-filtre'
        };
        $('modal-param-add-title').textContent = titles[kind] || (editing ? 'Modifier' : 'Ajouter');
        $('param-add-submit').textContent = editing ? 'Enregistrer' : 'Ajouter';
        $('modal-param-add-error').textContent = '';
        $('form-param-add').reset();
        $('modal-param-add').classList.remove('is-hidden');
        $('modal-param-add').setAttribute('aria-hidden', 'false');
        $('param-add-label').focus();
    }

    function ask(kind) {
        pending = { kind: kind, edit: false };
        openName(kind, false);
    }

    function askEdit(kind, index) {
        var item = itemAt(kind, index);
        if (!item) return;
        pending = { kind: kind, edit: true, index: index };
        openName(kind, true);
        $('param-add-label').value = item.label;
        $('param-add-label').select();
    }

    function closeAdd() {
        pending = null;
        if (!$('modal-param-add')) return;
        $('modal-param-add').classList.add('is-hidden');
        $('modal-param-add').setAttribute('aria-hidden', 'true');
    }

    function confirmAdd(event) {
        event.preventDefault();
        var label = $('param-add-label').value.trim();
        if (!label || !pending) return;
        if (pending.edit) {
            var current = itemAt(pending.kind, pending.index);
            if (current) current.label = label;
            closeAdd();
            paint();
            return;
        }
        if (pending.kind === 'bien') {
            biens.push({
                code: '',
                label: label,
                parties: [{ code: 'bien', label: 'Le bien' }],
                documents: []
            });
        }
        else if (pending.kind === 'etape') {
            etapes.push({
                code: codeAction({ titre: label }, etapes),
                label: label,
                documents: [],
                actions: []
            });
        }
        else if (pending.kind === 'public') publics.push({ code: '', label: label, documents: [] });
        else if (pending.kind === 'fonction') fonctions.push({ code: '', label: label });
        else if (pending.kind === 'subtype') {
            var type = pieces[selectedType];
            if (type) {
                if (!type.subtypes) type.subtypes = [];
                type.subtypes.push({ code: '', label: label, multiple: true, filtres: [] });
                selectedSub = type.subtypes.length - 1;
            }
        } else if (pending.kind === 'filtre') {
            var current = pieces[selectedType];
            var sub = current && current.subtypes && current.subtypes[selectedSub];
            if (sub) sub.filtres.push({ code: '', label: label });
        } else {
            pieces.push({
                code: '',
                label: label,
                photo: false,
                sur: '',
                biens: biens.map(function (item) { return item.code; }),
                subtypes: []
            });
            selectedType = pieces.length - 1;
            selectedSub = -1;
        }
        closeAdd();
        paint();
    }

    function show(next) {
        tab = next;
        document.querySelectorAll('[data-param-tab]').forEach(function (button) {
            button.classList.toggle('is-on', button.getAttribute('data-param-tab') === next);
        });
        $('modal-parametres-error').textContent = '';
        paint();
    }

    function reglagesPayload() {
        return {
            biens: biens.map(function (item) {
                return {
                    code: item.code,
                    label: item.label,
                    parties: partiesDuBien(item),
                    documents: (item.documents || []).map(function (doc) {
                        return { code: doc.code, obligatoire: doc.obligatoire === true, parPartie: doc.parPartie === true };
                    })
                };
            }),
            pieces: pieces.map(function (item) {
                return {
                    code: item.code,
                    label: item.label,
                    photo: item.photo === true,
                    biens: item.biens,
                    subtypes: (item.subtypes || []).map(function (sub) {
                        return { code: sub.code, label: sub.label, multiple: sub.multiple !== false, filtres: sub.filtres || [] };
                    }),
                    action: item.action || 'relance-vendeur'
                };
            }),
            fonctions: fonctions.map(function (item) { return { code: item.code, label: item.label }; }),
            publics: publics.map(function (item) {
                return {
                    code: item.code,
                    label: item.label,
                    documents: (item.documents || []).map(function (doc) { return { code: doc.code, obligatoire: doc.obligatoire === true }; })
                };
            }),
            etapes: etapes.map(function (item) {
                return {
                    code: item.code,
                    label: item.label,
                    documents: (item.documents || []).map(function (doc) {
                        return { code: doc.code, obligatoire: doc.obligatoire === true };
                    }),
                    actions: (item.actions || []).map(actionVue)
                };
            })
        };
    }

    function remember(saved) {
        var metier = hooks.getMetier() || {};
        metier.biens = saved.biens;
        metier.pieces = foldPhotos(saved.pieces || []);
        metier.fonctions = saved.fonctions;
        metier.publics = saved.publics;
        metier.etapes = saved.etapes;
        hooks.setMetier(metier);
        etapes = (saved.etapes || []).map(function (item) {
            return {
                code: item.code,
                label: item.label,
                documents: (item.documents || []).map(function (doc) {
                    return { code: doc.code, obligatoire: doc.obligatoire === true };
                }),
                actions: (item.actions || []).map(actionVue)
            };
        });
        if (hooks.reloadDossier) return hooks.reloadDossier();
    }

    function persist() {
        return hooks.api('/parametres', { method: 'PUT', json: reglagesPayload() }).then(remember);
    }

    function save() {
        $('modal-parametres-error').textContent = '';
        persist().then(function () {
            close();
        }).catch(function (error) {
            $('modal-parametres-error').textContent = error.message;
        });
    }

    function isSubtype(code) {
        return pieces.some(function (item) {
            return (item.subtypes || []).some(function (sub) { return sub.code === code; });
        });
    }

    function pieceLabel(code) {
        var found = pieces.filter(function (item) { return item.code === code; })[0];
        if (found) return found.label;
        var label = code;
        pieces.forEach(function (item) {
            (item.subtypes || []).forEach(function (sub) {
                if (sub.code === code) label = item.label + ' — ' + (sub.label || sub.code);
            });
        });
        return label;
    }

    function subtypeRow(code) {
        var found = null;
        pieces.forEach(function (item) {
            (item.subtypes || []).forEach(function (sub) {
                if (sub.code === code) found = sub;
            });
        });
        return found;
    }

    function parentPiece(code) {
        var found = null;
        pieces.forEach(function (item) {
            if ((item.subtypes || []).some(function (sub) { return sub.code === code; })) found = item;
        });
        return found;
    }

    function compositionTarget() {
        var list = compositionKind === 'etape' ? etapes : (compositionKind === 'bien' ? biens : publics);
        return list[dossierIndex] || null;
    }

    function codeAction(action, actions) {
        if (/^[a-z0-9-]{2,40}$/.test(action.code || '')) return action.code;
        var base = String(action.titre || 'action').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'action';
        var code = base;
        var n = 2;
        var used = {};
        (actions || []).forEach(function (item) {
            if (item !== action && item.code) used[item.code] = true;
        });
        while (used[code]) {
            code = (base + '-' + n).slice(0, 40);
            n += 1;
        }
        action.code = code;
        return code;
    }

    function actionVue(action) {
        var kinds = ['rendez-vous', 'etape-suivante', 'depot', 'rappel', 'validation'];
        var brut = action.canal || 'echange';
        var canal = kinds.indexOf(brut) >= 0 ? brut : 'echange';
        var message = canal === 'echange' || canal === 'rappel';
        var canaux = message ? canauxAction(action, brut).filter(function (value) {
            return canal === 'echange' || value !== 'tel';
        }) : [];
        var envoi = envoiDe(canaux);
        var envoyer = canal === 'depot' && action.envoyer !== false;
        var veutMail = ((canal === 'echange' || canal === 'rappel') && canaux.indexOf('mail') >= 0) || envoyer;
        var veutSms = (canal === 'echange' || canal === 'rappel') && canaux.indexOf('sms') >= 0;
        var delai = canal === 'depot' || canal === 'rappel';
        var jours = canal === 'depot' ? (Number(action.jours) > 0 ? Number(action.jours) : 7) : (canal === 'rappel' ? (Number(action.jours) > 0 ? Number(action.jours) : 1) : 0);
        var rawDocs = Array.isArray(action.documents) ? action.documents.filter(function (code) { return code; }) : [];
        var specific = rawDocs.filter(function (code) { return code !== '*'; });
        var documents = canal === 'depot'
            ? specific.slice(0, 1)
            : (canal === 'echange' && !specific.length && rawDocs.indexOf('*') >= 0 ? ['*'] : specific);
        return {
            code: action.code || '',
            titre: action.titre || '',
            canal: canal,
            envoi: envoi,
            canaux: canaux,
            associer: canal === 'rendez-vous' && action.associer === true,
            rappel: canal === 'rendez-vous' && action.rappel !== false,
            duree: canal === 'rendez-vous' ? (Number(action.duree) > 0 ? Number(action.duree) : 120) : 0,
            jours: jours,
            apres: delai ? (action.apres || '') : '',
            apresEtape: delai ? (action.apresEtape || '') : '',
            destinataire: canal === 'rappel' && /^[a-z0-9-]{2,40}$/.test(action.destinataire || '') ? action.destinataire : '',
            envoyer: envoyer,
            documents: documents,
            template: veutMail ? (action.template || '') : '',
            templateSms: veutSms ? (action.templateSms || '') : '',
            issues: canal === 'validation' ? (action.issues || []).map(function (item) {
                return { code: item.code || '', label: item.label || '' };
            }) : []
        };
    }

    function canalLabel(code) {
        if (code === 'echange') return 'Échanger avec le client';
        if (code === 'etape-suivante') return 'Passer à l\'étape suivante';
        if (code === 'depot') return 'Déposer un document';
        if (code === 'rappel') return 'Rappel';
        if (code === 'validation') return 'Validation';
        return 'Prendre un rendez-vous';
    }

    function dureeLabel(minutes) {
        var n = Number(minutes) > 0 ? Number(minutes) : 120;
        if (n % 60 === 0) return (n / 60) + ' h';
        var heures = Math.floor(n / 60);
        var reste = n % 60;
        return (heures ? heures + ' h ' : '') + reste + ' min';
    }

    function canauxCoches() {
        var list = [];
        if ($('etape-action-mail-check') && $('etape-action-mail-check').checked) list.push('mail');
        if ($('etape-action-tel-check') && $('etape-action-tel-check').checked) list.push('tel');
        if ($('etape-action-sms-check') && $('etape-action-sms-check').checked) list.push('sms');
        return list;
    }

    function canauxAction(action, brut) {
        var order = ['mail', 'tel', 'sms'];
        var given = Array.isArray(action.canaux) ? action.canaux : [];
        var picked = given.filter(function (value) { return order.indexOf(value) >= 0; });
        if (picked.length) return order.filter(function (value) { return picked.indexOf(value) >= 0; });
        if (action.envoi === 'les-deux') return ['mail', 'sms'];
        if (action.envoi === 'sms' || brut === 'sms') return ['sms'];
        if (action.envoi === 'appel' || action.envoi === 'telephone' || brut === 'telephone') return ['tel'];
        if (action.envoi === 'selection') return ['mail', 'tel', 'sms'];
        return ['mail'];
    }

    function envoiDe(canaux) {
        var mail = canaux.indexOf('mail') >= 0;
        var sms = canaux.indexOf('sms') >= 0;
        var tel = canaux.indexOf('tel') >= 0;
        if (tel && !mail && !sms) return 'appel';
        if (mail && sms) return 'les-deux';
        if (sms) return 'sms';
        return 'mail';
    }

    function canauxLabel(action) {
        return canauxAction(action, action.canal).map(function (code) {
            if (code === 'tel') return 'Téléphone';
            if (code === 'sms') return 'SMS';
            return 'Mail';
        }).join(', ');
    }

    function paintEtapeActions(target, show) {
        var box = $('etape-actions');
        if (!box) return;
        box.hidden = !show;
        if (!show) return;
        if (!target.actions) target.actions = [];
        $('etape-actions-list').innerHTML = target.actions.map(function (action, index) {
            var requis = (action.documents || []).filter(function (code) { return code && code !== '*'; });
            var porte = requis.length
                ? ' · Requis : ' + requis.map(pieceLabel).join(', ')
                : ((action.documents || []).indexOf('*') >= 0 ? ' · Tous les documents' : '');
            var modele = modeles.filter(function (item) {
                return item.slug === action.template || item.id === action.template;
            })[0];
            var lie = '';
            if (action.canal === 'rendez-vous') {
                lie = ' · ' + dureeLabel(action.duree) + (action.rappel !== false ? ' · Rappel autorisé' : '') + (action.associer ? ' · Association' : '');
            }
            if (action.canal === 'depot') {
                lie = ' · ' + (action.jours || 7) + ' jours' + (titreApres(action) ? ' après ' + titreApres(action) : '') + (action.envoyer !== false ? ' · Envoi client' : '');
            }
            if (action.canal === 'rappel') {
                lie = ' · ' + (action.jours || 1) + ' jours' + (titreApres(action) ? ' après ' + titreApres(action) : '')
                    + (action.destinataire ? ' · ' + roleLabel(action.destinataire) : '');
            }
            if (action.canal === 'validation') {
                lie = (action.issues || []).length ? ' · ' + action.issues.map(function (item) { return item.label; }).join(', ') : '';
            }
            var contact = action.canal === 'echange' ? ' · ' + canauxLabel(action) : '';
            var via = action.template
                ? ' · ' + (modele ? modele.name : action.template)
                : '';
            return '<div class="affaire-setting"><strong>' + esc(action.titre) + '</strong>'
                + '<span class="affaire-hint">' + esc(canalLabel(action.canal) + lie + contact + porte + via) + '</span>'
                + '<button type="button" class="affaire-mini" data-action-edit="' + index + '">Modifier</button>'
                + '<button type="button" class="affaire-setting-x" data-action-del="' + index + '" aria-label="Retirer">×</button></div>';
        }).join('') || '<p class="affaire-empty-state">Aucune action.</p>';
        $('etape-actions-list').querySelectorAll('[data-action-edit]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                event.stopPropagation();
                openActionModal(Number(button.getAttribute('data-action-edit')));
            });
        });
        $('etape-actions-list').querySelectorAll('[data-action-del]').forEach(function (button) {
            button.addEventListener('click', function () {
                var index = Number(button.getAttribute('data-action-del'));
                var gone = target.actions[index];
                target.actions.splice(index, 1);
                persist().then(function () {
                    paintComposition();
                }).catch(function (error) {
                    if (gone) target.actions.splice(index, 0, gone);
                    $('modal-parametres-error').textContent = error.message || 'Suppression impossible.';
                    paintComposition();
                });
            });
        });
    }

    function chosenRow(doc, pourBien, pourEtape, nested) {
        var sub = subtypeRow(doc.code);
        var name = sub ? (sub.label || sub.code) : pieceLabel(doc.code);
        var cls = 'affaire-setting' + (nested ? ' affaire-setting--sub' : '');
        if (pourEtape) {
            return '<div class="' + cls + '"><strong>' + esc(name) + '</strong>'
                + '<button type="button" class="affaire-setting-x" data-doc-del="' + esc(doc.code) + '" aria-label="Retirer">×</button></div>';
        }
        var par = pourBien && !isSubtype(doc.code)
            ? '<label class="affaire-check"><input type="checkbox" data-par-partie="' + esc(doc.code) + '"'
                + (doc.parPartie ? ' checked' : '') + '> Pour chaque sous-partie</label>'
            : '';
        return '<div class="' + cls + '"><strong>' + esc(name) + '</strong>'
            + '<label class="affaire-check"><input type="checkbox" data-obligatoire="' + esc(doc.code) + '"'
            + (doc.obligatoire ? ' checked' : '') + '> Obligatoire</label>'
            + par
            + '<button type="button" class="affaire-setting-x" data-doc-del="' + esc(doc.code) + '" aria-label="Retirer">×</button></div>';
    }

    function chosenDocsHtml(documents, pourBien, pourEtape) {
        var used = {};
        var html = '';
        pieces.forEach(function (item) {
            var parentDoc = (documents || []).filter(function (doc) { return doc.code === item.code; })[0];
            var subs = (documents || []).filter(function (doc) {
                return (item.subtypes || []).some(function (sub) { return sub.code === doc.code; });
            });
            if (!parentDoc && !subs.length) return;
            if (parentDoc) {
                html += chosenRow(parentDoc, pourBien, pourEtape, false);
                used[parentDoc.code] = true;
            } else {
                html += '<div class="affaire-setting"><strong>' + esc(item.label) + '</strong></div>';
            }
            subs.forEach(function (doc) {
                html += chosenRow(doc, pourBien, pourEtape, true);
                used[doc.code] = true;
            });
        });
        (documents || []).forEach(function (doc) {
            if (!used[doc.code]) html += chosenRow(doc, pourBien, pourEtape, !!parentPiece(doc.code));
        });
        return html;
    }

    function availableDocsHtml(taken) {
        return pieces.map(function (item) {
            var subs = (item.subtypes || []).filter(function (sub) {
                return sub.code && taken.indexOf(sub.code) < 0;
            });
            var parentFree = taken.indexOf(item.code) < 0;
            if (!parentFree && !subs.length) return '';
            if (!subs.length) {
                return '<button type="button" class="affaire-setting" data-doc-add="' + esc(item.code) + '"><strong>'
                    + esc(item.label) + '</strong></button>';
            }
            var open = !!openParents[item.code];
            var add = parentFree
                ? '<button type="button" class="affaire-mini" data-doc-add="' + esc(item.code) + '">Ajouter</button>'
                : '';
            var head = '<div class="affaire-setting"><button type="button" data-expand="' + esc(item.code) + '"><strong>'
                + (open ? '▾ ' : '▸ ') + esc(item.label) + '</strong></button>' + add + '</div>';
            if (!open) return head;
            return head + subs.map(function (sub) {
                return '<button type="button" class="affaire-setting affaire-setting--sub" data-doc-add="' + esc(sub.code) + '"><strong>'
                    + esc(sub.label || sub.code) + '</strong></button>';
            }).join('');
        }).join('');
    }

    function docMeta(code) {
        var label = '';
        var parent = false;
        pieces.forEach(function (item) {
            if (item.code === code) {
                label = item.label;
                parent = true;
            }
            (item.subtypes || []).forEach(function (sub) {
                if (sub.code === code) label = sub.label || sub.code;
            });
        });
        return { label: label || code, partie: parent };
    }

    function tagRow(list, code) {
        return (list || []).filter(function (doc) { return doc.code === code; })[0] || null;
    }

    function cycleTag(list, code, partie) {
        var index = -1;
        list.forEach(function (doc, i) { if (doc.code === code) index = i; });
        if (index < 0) {
            var row = { code: code, obligatoire: false };
            if (partie) row.parPartie = code === 'dpe';
            list.push(row);
            return;
        }
        if (!list[index].obligatoire) {
            list[index].obligatoire = true;
            return;
        }
        list.splice(index, 1);
    }

    function tagChips(kind, rows, code, partie) {
        return rows.map(function (item) {
            if (!item.documents) item.documents = [];
            var doc = tagRow(item.documents, code);
            var state = !doc ? 0 : (doc.obligatoire ? 2 : 1);
            var cls = 'affaire-chip' + (state ? ' is-on' : '') + (state === 2 ? ' is-required' : '');
            var html = '<button type="button" class="' + cls + '" data-tag-kind="' + kind + '" data-tag-code="' + esc(item.code) + '">'
                + esc(item.label) + (state === 2 ? ' · Obligatoire' : '') + '</button>';
            return '<span class="affaire-tag">' + html + '</span>';
        }).join('');
    }

    function paintActionNeeds() {
        var box = $('piece-tags-actions');
        if (!box) return;
        var html = etapes.map(function (etape) {
            var actions = etape.actions || [];
            if (!actions.length) return '';
            return '<p class="affaire-label">' + esc(etape.label) + '</p><div class="affaire-chipset">'
                + actions.map(function (action) {
                    var on = (action.documents || []).indexOf(tagCode) >= 0;
                    return '<button type="button" class="affaire-chip' + (on ? ' is-on is-required' : '') + '" data-need-etape="'
                        + esc(etape.code) + '" data-need-action="' + esc(action.code) + '">'
                        + esc(action.titre) + (on ? ' · Requis' : '') + '</button>';
                }).join('')
                + '</div>';
        }).join('');
        box.innerHTML = html || '<p class="affaire-empty-state">Aucune action. Créez-les sur une étape.</p>';
        box.querySelectorAll('[data-need-action]').forEach(function (button) {
            button.addEventListener('click', function () {
                var etape = etapes.filter(function (item) { return item.code === button.getAttribute('data-need-etape'); })[0];
                var action = etape && (etape.actions || []).filter(function (item) {
                    return item.code === button.getAttribute('data-need-action');
                })[0];
                if (!action) return;
                var docs = (action.documents || []).filter(function (code) { return code && code !== '*'; });
                var on = docs.indexOf(tagCode) >= 0;
                if (action.canal === 'depot') action.documents = on ? [] : [tagCode];
                else action.documents = on ? docs.filter(function (code) { return code !== tagCode; }) : docs.concat([tagCode]);
                paintActionNeeds();
                if (compositionKind === 'etape') paintEtapeActions(compositionTarget(), true);
            });
        });
    }

    function paintPieceTags() {
        if (!tagCode || !$('piece-tags-title')) return;
        var meta = docMeta(tagCode);
        $('piece-tags-title').textContent = meta.label;
        $('piece-tags-biens').innerHTML = tagChips('bien', biens, tagCode, meta.partie) || '<p class="affaire-empty-state">Aucun type de bien.</p>';
        $('piece-tags-dossiers').innerHTML = tagChips('public', publics, tagCode, false) || '<p class="affaire-empty-state">Aucun type de dossier.</p>';
        $('piece-tags-etapes').innerHTML = tagChips('etape', etapes, tagCode, false) || '<p class="affaire-empty-state">Aucune étape.</p>';
        paintActionNeeds();
        document.querySelectorAll('#modal-piece-tags [data-tag-kind]').forEach(function (button) {
            button.addEventListener('click', function () {
                var kind = button.getAttribute('data-tag-kind');
                var code = button.getAttribute('data-tag-code');
                var list = kind === 'bien' ? biens : (kind === 'etape' ? etapes : publics);
                var target = list.filter(function (item) { return item.code === code; })[0];
                if (!target) return;
                if (!target.documents) target.documents = [];
                if (kind === 'etape') {
                    etapes.forEach(function (etape) {
                        if (etape.code === target.code || !etape.documents) return;
                        etape.documents = etape.documents.filter(function (doc) { return doc.code !== tagCode; });
                    });
                }
                cycleTag(target.documents, tagCode, kind === 'bien' && docMeta(tagCode).partie);
                paintPieceTags();
            });
        });
    }

    function openPieceTags(code) {
        if (!code || !$('modal-piece-tags')) return;
        tagCode = code;
        paintPieceTags();
        $('modal-piece-tags').classList.remove('is-hidden');
        $('modal-piece-tags').setAttribute('aria-hidden', 'false');
    }

    function closePieceTags() {
        tagCode = '';
        if (!$('modal-piece-tags')) return;
        $('modal-piece-tags').classList.add('is-hidden');
        $('modal-piece-tags').setAttribute('aria-hidden', 'true');
    }

    function paintComposition() {
        var target = compositionTarget();
        if (!target) return;
        if (!target.documents) target.documents = [];
        var pourBien = compositionKind === 'bien';
        var pourEtape = compositionKind === 'etape';
        var split = document.querySelector('#modal-dossier-type .affaire-split');
        if (split) split.classList.add('is-hidden');
        $('dossier-type-title').textContent = target.label;
        $('dossier-type-left-title').textContent = pourEtape ? 'À cette étape' : (pourBien ? 'Documents de ce type' : 'Dans ce dossier');
        $('dossier-type-hint').textContent = pourEtape
            ? 'Les actions de cette étape. Les documents se choisissent par double-clic sur le type de pièce.'
            : 'Les sous-parties de ce type de bien. Un appartement peut avoir le bien et les parties communes.';
        paintParties(target, pourBien);
        paintEtapeActions(target, pourEtape);
        var taken = target.documents.map(function (doc) { return doc.code; });
        $('dossier-type-left').innerHTML = chosenDocsHtml(target.documents, pourBien, pourEtape)
            || '<p class="affaire-empty-state">Aucun document.</p>';
        $('dossier-type-right').innerHTML = availableDocsHtml(taken)
            || '<p class="affaire-empty-state">Tous les documents sont déjà dans la liste.</p>';
        $('dossier-type-right').querySelectorAll('[data-expand]').forEach(function (button) {
            button.addEventListener('click', function () {
                var code = button.getAttribute('data-expand');
                openParents[code] = !openParents[code];
                paintComposition();
            });
        });
        $('dossier-type-right').querySelectorAll('[data-doc-add]').forEach(function (button) {
            button.addEventListener('click', function () {
                var added = button.getAttribute('data-doc-add');
                target.documents.push(compositionKind === 'etape'
                    ? { code: added, obligatoire: false }
                    : { code: added, obligatoire: false, parPartie: added === 'dpe' });
                paintComposition();
            });
        });
        $('dossier-type-left').querySelectorAll('[data-doc-del]').forEach(function (button) {
            button.addEventListener('click', function () {
                target.documents = target.documents.filter(function (doc) { return doc.code !== button.getAttribute('data-doc-del'); });
                paintComposition();
            });
        });
        $('dossier-type-left').querySelectorAll('[data-obligatoire]').forEach(function (input) {
            input.addEventListener('change', function () {
                var doc = target.documents.filter(function (item) { return item.code === input.getAttribute('data-obligatoire'); })[0];
                if (doc) doc.obligatoire = input.checked;
            });
        });
        $('dossier-type-left').querySelectorAll('[data-par-partie]').forEach(function (input) {
            input.addEventListener('change', function () {
                var doc = target.documents.filter(function (item) { return item.code === input.getAttribute('data-par-partie'); })[0];
                if (doc) doc.parPartie = input.checked;
            });
        });
    }

    function paintParties(target, show) {
        var box = $('bien-parties');
        if (!box) return;
        box.hidden = !show;
        if (!show) return;
        if (!target.parties || !target.parties.length) target.parties = [{ code: 'bien', label: 'Le bien' }];
        $('bien-parties-list').innerHTML = target.parties.map(function (part, index) {
            return '<label class="affaire-setting"><input type="text" class="form-control" data-partie-label="' + index + '" value="' + esc(part.label) + '">'
                + (target.parties.length > 1
                    ? '<button type="button" class="affaire-setting-x" data-partie-del="' + index + '" aria-label="Retirer">×</button>'
                    : '')
                + '</label>';
        }).join('');
        $('bien-parties-list').querySelectorAll('[data-partie-label]').forEach(function (input) {
            input.addEventListener('change', function () {
                var part = target.parties[Number(input.getAttribute('data-partie-label'))];
                if (part) part.label = input.value.trim() || part.label;
            });
        });
        $('bien-parties-list').querySelectorAll('[data-partie-del]').forEach(function (button) {
            button.addEventListener('click', function () {
                target.parties.splice(Number(button.getAttribute('data-partie-del')), 1);
                paintComposition();
            });
        });
    }

    function openComposition(index, kind) {
        compositionKind = kind || 'public';
        dossierIndex = index;
        paintComposition();
        if (compositionKind === 'etape' && hooks.templates) {
            hooks.templates().then(function (list) {
                modeles = list || [];
                if (compositionKind === 'etape') paintComposition();
            }).catch(function () { modeles = []; });
        }
        $('modal-dossier-type').classList.remove('is-hidden');
        $('modal-dossier-type').setAttribute('aria-hidden', 'false');
    }

    function closeComposition() {
        closeActionModal();
        dossierIndex = -1;
        if (!$('modal-dossier-type')) return;
        $('modal-dossier-type').classList.add('is-hidden');
        $('modal-dossier-type').setAttribute('aria-hidden', 'true');
    }

    function mount(options) {
        hooks = options;
        $('btn-parametres').addEventListener('click', open);
        $('btn-save-parametres').addEventListener('click', save);
        $('form-param-add').addEventListener('submit', confirmAdd);
        document.querySelectorAll('[data-param-tab]').forEach(function (button) {
            button.addEventListener('click', function () { show(button.getAttribute('data-param-tab')); });
        });
        document.querySelectorAll('[data-close-parametres]').forEach(function (button) {
            button.addEventListener('click', close);
        });
        document.querySelectorAll('[data-close-param-add]').forEach(function (button) {
            button.addEventListener('click', closeAdd);
        });
        document.querySelectorAll('[data-close-dossier-type]').forEach(function (button) {
            button.addEventListener('click', closeComposition);
        });
        document.querySelectorAll('[data-close-piece-tags]').forEach(function (button) {
            button.addEventListener('click', closePieceTags);
        });
        if ($('etape-action-canal')) {
            $('etape-action-canal').addEventListener('change', fillActionForm);
        }
        ['etape-action-mail-check', 'etape-action-tel-check', 'etape-action-sms-check'].forEach(function (id) {
            if ($(id)) $(id).addEventListener('change', fillActionForm);
        });
        if ($('btn-open-etape-action')) {
            $('btn-open-etape-action').addEventListener('click', openActionModal);
        }
        document.querySelectorAll('[data-close-etape-action]').forEach(function (button) {
            button.addEventListener('click', closeActionModal);
        });
        if ($('form-etape-action')) {
            $('form-etape-action').addEventListener('submit', function (event) {
                event.preventDefault();
                var target = compositionTarget();
                if (!target || compositionKind !== 'etape') return;
                var titre = $('etape-action-titre').value.trim();
                $('etape-action-error').textContent = '';
                if (!titre) {
                    $('etape-action-error').textContent = 'Donnez un titre à l\'action.';
                    return;
                }
                var canal = $('etape-action-canal').value;
                var rdv = canal === 'rendez-vous';
                var depot = canal === 'depot';
                var relance = canal === 'rappel';
                var validation = canal === 'validation';
                var canaux = (canal === 'echange' || relance) ? canauxCoches().filter(function (value) {
                    return canal === 'echange' || value !== 'tel';
                }) : [];
                if ((canal === 'echange' || relance) && !canaux.length) {
                    $('etape-action-error').textContent = canal === 'echange' ? 'Cochez mail, téléphone ou SMS.' : 'Cochez mail ou SMS.';
                    return;
                }
                var apresValeur = (depot || relance) && $('etape-action-apres') ? $('etape-action-apres').value : '';
                var apresParts = apresValeur.split('/');
                var apresEtape = apresParts.length > 1 ? apresParts[0] : '';
                var apres = apresParts.length > 1 ? apresParts.slice(1).join('/') : '';
                if ((depot || relance) && !apres) {
                    $('etape-action-error').textContent = 'Choisissez l\'action après laquelle le délai commence.';
                    return;
                }
                var destinataire = relance && $('etape-action-destinataire') ? $('etape-action-destinataire').value : '';
                if (relance && !destinataire) {
                    $('etape-action-error').textContent = 'Choisissez le destinataire parmi les rôles.';
                    return;
                }
                if (validation && !issuesDraft.length) {
                    $('etape-action-error').textContent = 'Ajoutez au moins un résultat.';
                    return;
                }
                var envoi = envoiDe(canaux);
                var envoyer = depot && $('etape-action-envoyer') && $('etape-action-envoyer').checked;
                var veutMail = ((canal === 'echange' || relance) && canaux.indexOf('mail') >= 0) || envoyer;
                var veutSms = (canal === 'echange' || relance) && canaux.indexOf('sms') >= 0;
                var template = veutMail ? $('etape-action-template').value : '';
                var templateSms = veutSms ? $('etape-action-template-sms').value : '';
                if (veutMail && !template) {
                    $('etape-action-error').textContent = 'Choisissez un modèle mail dans Templates.';
                    return;
                }
                if (veutSms && !templateSms) {
                    $('etape-action-error').textContent = 'Choisissez un modèle SMS dans Templates.';
                    return;
                }
                if (!target.actions) target.actions = [];
                var previous = actionEdit >= 0 ? target.actions[actionEdit] : null;
                var created = {
                    code: previous && previous.code ? previous.code : codeAction({ titre: titre }, target.actions),
                    titre: titre,
                    canal: canal,
                    envoi: envoi,
                    canaux: canaux,
                    associer: rdv && $('etape-action-associer') && $('etape-action-associer').checked,
                    rappel: rdv && (!$('etape-action-rappel') || $('etape-action-rappel').checked),
                    duree: rdv ? Number($('etape-action-duree').value) || 120 : 0,
                    jours: depot || relance ? Number($('etape-action-jours').value) || (depot ? 7 : 1) : 0,
                    apres: apres,
                    apresEtape: apresEtape,
                    destinataire: destinataire,
                    envoyer: envoyer,
                    documents: previous && Array.isArray(previous.documents) ? previous.documents.slice() : [],
                    template: template,
                    templateSms: templateSms,
                    issues: validation ? issuesDraft.map(function (item) { return { code: item.code || '', label: item.label }; }) : []
                };
                if (previous) target.actions[actionEdit] = created;
                else target.actions.push(created);
                var etapeCode = target.code;
                var submit = $('btn-add-etape-action');
                if (submit) submit.disabled = true;
                persist().then(function () {
                    var row = etapes.filter(function (item) { return item.code === etapeCode; })[0];
                    var kept = row && (row.actions || []).some(function (item) {
                        return item.code === created.code || item.titre === titre;
                    });
                    if (!kept) {
                        $('etape-action-error').textContent = 'L\'action n\'a pas été conservée.';
                        return;
                    }
                    closeActionModal();
                    paintComposition();
                }).catch(function (error) {
                    var live = compositionTarget();
                    if (live && live.actions) {
                        if (previous) live.actions[actionEdit] = previous;
                        else live.actions = live.actions.filter(function (item) { return item !== created && item.code !== created.code; });
                    }
                    $('etape-action-error').textContent = error.message || 'Enregistrement impossible.';
                }).then(function () {
                    if (submit) submit.disabled = false;
                });
            });
        }
        if ($('etape-action-envoyer')) $('etape-action-envoyer').addEventListener('change', fillActionForm);
        if ($('btn-add-issue')) {
            $('btn-add-issue').addEventListener('click', function () {
                var label = $('etape-action-issue').value.trim();
                if (!label) return;
                issuesDraft.push({ code: '', label: label });
                $('etape-action-issue').value = '';
                paintIssues();
            });
        }
        if ($('btn-add-partie')) {
            $('btn-add-partie').addEventListener('click', function () {
                var target = compositionTarget();
                var label = $('bien-partie-label').value.trim();
                if (!target || !label) return;
                if (!target.parties) target.parties = [];
                target.parties.push({ code: '', label: label });
                $('bien-partie-label').value = '';
                paintComposition();
            });
        }
        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') return;
            if ($('modal-etape-action') && !$('modal-etape-action').classList.contains('is-hidden')) { closeActionModal(); return; }
            if ($('modal-piece-tags') && !$('modal-piece-tags').classList.contains('is-hidden')) { closePieceTags(); return; }
            if (!$('modal-dossier-type').classList.contains('is-hidden')) { closeComposition(); return; }
            if (!$('modal-param-add').classList.contains('is-hidden')) { closeAdd(); return; }
            if (!$('modal-parametres').classList.contains('is-hidden')) close();
        });
    }

    window.AffaireParametres = {
        mount: mount,
        close: close,
        foldPhotos: foldPhotos,
        isOpen: function () {
            return !$('modal-parametres').classList.contains('is-hidden')
                || !$('modal-param-add').classList.contains('is-hidden')
                || !$('modal-dossier-type').classList.contains('is-hidden')
                || ($('modal-piece-tags') && !$('modal-piece-tags').classList.contains('is-hidden'))
                || ($('modal-etape-action') && !$('modal-etape-action').classList.contains('is-hidden'));
        }
    };
})();
