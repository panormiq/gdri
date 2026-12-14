(function () {
    'use strict';

    var REQUESTS = {
        prospects: 'Automatisation des prospects',
        administratif: 'Automatisation administrative',
        tableaux: 'Tableaux de bord automatisés',
        assistant: 'Assistant IA pour entreprise',
        logiciel: 'Logiciel métier personnalisé',
        autre: 'Autre question'
    };

    function init() {
        var form = document.getElementById('auditForm');
        var request = document.getElementById('auditRequest');
        if (!form || !request) return;

        var preset = new URLSearchParams(window.location.search).get('demande');
        if (preset && Object.prototype.hasOwnProperty.call(REQUESTS, preset)) {
            request.value = preset;
        }

        request.addEventListener('change', function () {
            showRequest(form, request.value);
        });
        showRequest(form, request.value);

        form.addEventListener('submit', function (event) {
            event.preventDefault();
            sendRequest(form);
        });
    }

    function showRequest(form, value) {
        var panels = form.querySelectorAll('.request-panel');
        Array.prototype.forEach.call(panels, function (panel) {
            var active = panel.getAttribute('data-request') === value;
            panel.hidden = !active;
            setEnabled(panel, active);
        });
    }

    function setEnabled(root, enabled) {
        var fields = root.querySelectorAll('input, select, textarea');
        Array.prototype.forEach.call(fields, function (field) {
            field.disabled = !enabled;
        });
    }

    function fieldText(form, name) {
        var field = form.querySelector('[name="' + name + '"]');
        if (!field || field.disabled) return '';
        if (field.tagName === 'SELECT') {
            var option = field.options[field.selectedIndex];
            return option && option.value ? option.text : '';
        }
        return String(field.value || '').trim();
    }

    function line(label, value) {
        return value ? label + ' : ' + value : '';
    }

    async function sendRequest(form) {
        var button = form.querySelector('button[type="submit"]');
        var status = document.getElementById('auditFormStatus');
        var data = new FormData(form);
        var request = String(data.get('request') || '');
        var lines = [
            line('Demande', REQUESTS[request] || request),
            line('Entreprise', String(data.get('company') || '').trim()),
            line('Origine des prospects', fieldText(form, 'leadSource')),
            line('Prospects par mois', fieldText(form, 'leadCount')),
            line('Où ils sont notés', fieldText(form, 'leadPlace')),
            line('À automatiser en premier', fieldText(form, 'leadGoal')),
            line('Relance ou information manquante', fieldText(form, 'leadDetail')),
            line('Documents', fieldText(form, 'docKind')),
            line('Action sur les documents', fieldText(form, 'docAction')),
            line('Volume de documents', fieldText(form, 'docVolume')),
            line('Emplacement des documents', fieldText(form, 'docPlace')),
            line('Étape la plus longue', fieldText(form, 'docDetail')),
            line('Sources des chiffres', fieldText(form, 'dashSources')),
            line('Indicateurs', fieldText(form, 'dashIndicators')),
            line('Rythme de mise à jour', fieldText(form, 'dashRhythm')),
            line('Qui consulte', fieldText(form, 'dashReader')),
            line('Décision aidée par le tableau', fieldText(form, 'dashDetail')),
            line('Documents de référence', fieldText(form, 'aiDocs')),
            line('Public', fieldText(form, 'aiAudience')),
            line('Canal de réponse', fieldText(form, 'aiChannel')),
            line('Action à valider', fieldText(form, 'aiLimit')),
            line('Exemple de question', fieldText(form, 'aiDetail')),
            line('Tâche à remplacer', fieldText(form, 'appTask')),
            line('Nombre d’utilisateurs', fieldText(form, 'appUsers')),
            line('Écran', fieldText(form, 'appDevice')),
            line('Outil remplacé', fieldText(form, 'appReplace')),
            line('Parcours', fieldText(form, 'appDetail')),
            line('Message', fieldText(form, 'otherDetail'))
        ].filter(function (entry) { return entry !== ''; });

        var payload = {
            name: String(data.get('name') || '').trim(),
            email: String(data.get('email') || '').trim(),
            phone: String(data.get('phone') || '').trim(),
            subject: request === 'autre' ? 'autre' : 'devis',
            message: lines.join('\n')
        };

        button.disabled = true;
        setStatus(status, 'Envoi en cours…', '');
        try {
            var response = await fetch((window.API_BASE_URL || '/api') + '/contact/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            var body = await response.json().catch(function () { return {}; });
            if (!response.ok || !body.success) throw new Error(body.message || 'Envoi impossible');
            form.reset();
            showRequest(form, '');
            setStatus(status, 'Votre demande a bien été transmise. Nous vous recontacterons prochainement.', 'success');
            status.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (error) {
            setStatus(status, error.message || 'Une erreur empêche l’envoi. Réessayez plus tard.', 'error');
        } finally {
            button.disabled = false;
        }
    }

    function setStatus(element, message, type) {
        element.textContent = message;
        element.className = 'form-status' + (type ? ' ' + type : '');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
}());
