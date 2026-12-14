/**
 * FICHIER : modules/affaire/frontend/assets/js/affaire-bien.js
 * RÔLE : Fiche du bien — adresse, superficie, photo principale et carousel.
 */

(function () {
    var hooks = {};
    var photos = [];
    var urls = [];
    var index = 0;
    var token = 0;
    var shown = {};

    function $(id) { return document.getElementById(id); }

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function dossier() {
        return (hooks.detail && hooks.detail().dossier) || {};
    }

    function photoPieces(pieces) {
        return (pieces || []).filter(function (item) {
            return !item.personneId && (item.kind === 'photos' || String(item.kind || '').indexOf('photos-') === 0);
        }).sort(function (a, b) {
            if (a.kind === 'photos-principale') return -1;
            if (b.kind === 'photos-principale') return 1;
            return String(a.uploadedAt || '').localeCompare(String(b.uploadedAt || ''));
        });
    }

    function revoke() {
        urls.forEach(function (url) { URL.revokeObjectURL(url); });
        urls = [];
    }

    function paintThumbs() {
        var box = $('bien-thumbs');
        box.innerHTML = photos.map(function (photo, i) {
            return '<button type="button" class="affaire-thumb" data-thumb="' + i + '" aria-label="Photo ' + (i + 1) + '">'
                + '<img alt="' + esc(photo.filename || 'Photo') + '"></button>';
        }).join('');
        box.querySelectorAll('[data-thumb]').forEach(function (button) {
            button.addEventListener('click', function () {
                show(Number(button.getAttribute('data-thumb')));
            });
        });
    }

    function show(next) {
        var empty = !photos.length;
        $('bien-photo').classList.toggle('is-hidden', empty);
        $('bien-photo-empty').classList.toggle('is-hidden', !empty);
        $('bien-photo-prev').disabled = photos.length < 2;
        $('bien-photo-next').disabled = photos.length < 2;
        if (empty) {
            $('bien-photo-count').textContent = '';
            return;
        }
        index = (next + photos.length) % photos.length;
        var photo = photos[index];
        $('bien-photo').alt = photo.filename || 'Photo du bien';
        if (photo.url) $('bien-photo').src = photo.url;
        else $('bien-photo').removeAttribute('src');
        $('bien-photo-count').textContent = (index + 1) + ' / ' + photos.length;
        document.querySelectorAll('[data-thumb]').forEach(function (button) {
            button.classList.toggle('is-on', Number(button.getAttribute('data-thumb')) === index);
        });
    }

    function loadPhotos(list) {
        var generation = ++token;
        revoke();
        photos = list.map(function (item) {
            return { id: item.id, filename: item.filename, url: '' };
        });
        paintThumbs();
        show(0);
        list.forEach(function (item, i) {
            fetch(hooks.fileUrl(item.id), { headers: hooks.headers() }).then(function (res) {
                if (!res.ok) throw new Error('Photo indisponible');
                return res.blob();
            }).then(function (blob) {
                if (generation !== token) return;
                var url = URL.createObjectURL(blob);
                urls.push(url);
                photos[i].url = url;
                var thumb = document.querySelector('[data-thumb="' + i + '"] img');
                if (thumb) thumb.src = url;
                if (i === index) $('bien-photo').src = url;
            }).catch(function () { /* la vignette reste vide */ });
        });
    }

    function paintBiens(selected) {
        var list = hooks.biens ? hooks.biens() : [];
        var current = selected || 'maison';
        if (!list.some(function (item) { return item.code === current; })) current = (list[0] && list[0].code) || '';
        $('bien-biens').innerHTML = list.map(function (bien) {
            return '<label><input type="radio" name="bien-type" value="' + esc(bien.code) + '"'
                + (bien.code === current ? ' checked' : '') + '>' + esc(bien.label) + '</label>';
        }).join('');
    }

    function bienValue() {
        var checked = document.querySelector('input[name="bien-type"]:checked');
        return checked ? checked.value : (shown.bien || 'maison');
    }

    function addressOf(row) {
        var adresse = row && row.adresse;
        if (!adresse || typeof adresse !== 'object') return {};
        return adresse;
    }

    function fillForm(row) {
        var adresse = addressOf(row);
        $('bien-adresse').value = adresse.adresse || '';
        $('bien-complement').value = adresse.complement || '';
        $('bien-cp').value = adresse.codePostal || '';
        $('bien-ville').value = adresse.ville || '';
        $('bien-pays').value = adresse.pays || 'France';
        $('bien-titre').value = row.titre || '';
        $('bien-reference').value = row.reference || '';
        $('bien-surface').value = row.superficie == null ? '' : String(row.superficie);
        paintBiens(row.bien);
    }

    function showValues(row) {
        var adresse = addressOf(row);
        var line = row.adresseLigne || [adresse.adresse, adresse.codePostal, adresse.ville].filter(Boolean).join(' ');
        var type = (hooks.biens ? hooks.biens() : []).filter(function (item) { return item.code === row.bien; })[0];
        var surface = row.superficie == null || row.superficie === '' ? '—' : String(row.superficie) + ' m²';
        $('bien-show-type').textContent = type ? type.label : '';
        $('bien-show-title').textContent = row.titre || 'Sans titre';
        $('bien-show-address').textContent = line || 'Adresse à renseigner';
        $('bien-show-surface').textContent = surface;
    }

    function openEdit() {
        fillForm(shown);
        $('modal-bien-error').textContent = '';
        $('modal-bien').classList.remove('is-hidden');
        $('modal-bien').setAttribute('aria-hidden', 'false');
        $('bien-titre').focus();
    }

    function closeEdit() {
        $('modal-bien').classList.add('is-hidden');
        $('modal-bien').setAttribute('aria-hidden', 'true');
    }

    function paint(detail) {
        var row = (detail && detail.dossier) || {};
        shown = row;
        showValues(row);
        $('bien-photo').alt = row.adresseLigne || row.titre || 'Photo du bien';
        loadPhotos(photoPieces((detail && detail.pieces) || []));
        if (window.AffaireActions) AffaireActions.paint(detail);
    }

    function payload() {
        return {
            titre: $('bien-titre').value,
            reference: $('bien-reference').value,
            bien: bienValue(),
            superficie: $('bien-surface').value,
            adresse: {
                adresse: $('bien-adresse').value,
                complement: $('bien-complement').value,
                codePostal: $('bien-cp').value,
                ville: $('bien-ville').value,
                pays: $('bien-pays').value
            }
        };
    }

    function mount(next) {
        hooks = next || {};
        $('bien-fiche').addEventListener('dblclick', openEdit);
        $('bien-photo-prev').addEventListener('click', function () { show(index - 1); });
        $('bien-photo-next').addEventListener('click', function () { show(index + 1); });
        document.querySelectorAll('[data-close-bien]').forEach(function (button) {
            button.addEventListener('click', closeEdit);
        });
        $('form-bien').addEventListener('submit', function (event) {
            event.preventDefault();
            $('modal-bien-error').textContent = '';
            hooks.save(payload()).then(function () {
                closeEdit();
                return hooks.reload();
            }).then(function () {
                if (hooks.notice) hooks.notice('Fiche enregistrée.');
            }).catch(function (error) {
                $('modal-bien-error').textContent = error.message;
            });
        });
    }

    window.AffaireBien = {
        mount: mount,
        paint: paint,
        dossier: dossier,
        isOpen: function () { return !$('modal-bien').classList.contains('is-hidden'); },
        close: closeEdit
    };
})();
