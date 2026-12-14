(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.GadrianSectors = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    var SECTORS = [
        { id: 'btp', name: 'Bâtiment et travaux', aliases: ['btp', 'batiment', 'construction', 'artisan', 'plomberie', 'electricien', 'architecture'], cases: ['documents', 'commercial', 'finance', 'workflows', 'emails'] },
        { id: 'commerce', name: 'Commerce et e-commerce', aliases: ['commerce', 'magasin', 'boutique', 'ecommerce', 'e commerce', 'retail', 'vente en ligne'], cases: ['support', 'commercial', 'marketing', 'reporting', 'emails'] },
        { id: 'sante', name: 'Santé et médico-social', aliases: ['sante', 'medical', 'medecin', 'cabinet medical', 'clinique', 'hopital', 'pharmacie', 'medico social'], cases: ['documents', 'emails', 'support', 'finance', 'reporting'] },
        { id: 'industrie', name: 'Industrie et production', aliases: ['industrie', 'usine', 'production', 'manufacture', 'fabrication'], cases: ['workflows', 'documents', 'reporting', 'analyse', 'finance'] },
        { id: 'services', name: 'Conseil et services', aliases: ['service', 'conseil', 'consulting', 'agence', 'bureau etude', 'prestataire'], cases: ['emails', 'reunions', 'documents', 'commercial', 'reporting'] },
        { id: 'immobilier', name: 'Immobilier', aliases: ['immobilier', 'agence immobiliere', 'syndic', 'gestion locative', 'promoteur'], cases: ['emails', 'documents', 'commercial', 'finance', 'reporting'] },
        { id: 'transport', name: 'Transport et logistique', aliases: ['transport', 'logistique', 'livraison', 'entrepot', 'supply chain'], cases: ['workflows', 'documents', 'support', 'reporting', 'analyse'] },
        { id: 'hotellerie', name: 'Hôtellerie et restauration', aliases: ['hotel', 'hotellerie', 'restaurant', 'restauration', 'tourisme', 'camping'], cases: ['support', 'emails', 'marketing', 'finance', 'rh'] },
        { id: 'association', name: 'Association', aliases: ['association', 'ong', 'fondation', 'federation', 'club'], cases: ['emails', 'documents', 'finance', 'marketing', 'reporting'] },
        { id: 'public', name: 'Administration et secteur public', aliases: ['administration', 'secteur public', 'collectivite', 'mairie', 'service public', 'commune'], cases: ['emails', 'documents', 'workflows', 'support', 'reporting'] },
        { id: 'juridique', name: 'Juridique et comptabilité', aliases: ['avocat', 'juridique', 'notaire', 'expert comptable', 'comptabilite', 'cabinet comptable', 'assurance'], cases: ['documents', 'emails', 'recherche', 'finance', 'reporting'] },
        { id: 'education', name: 'Éducation et formation', aliases: ['education', 'ecole', 'formation', 'universite', 'enseignement', 'organisme formation'], cases: ['emails', 'documents', 'recherche', 'support', 'reporting'] },
        { id: 'rh', name: 'Recrutement et ressources humaines', aliases: ['recrutement', 'ressources humaines', 'rh', 'interim', 'cabinet recrutement'], cases: ['rh', 'documents', 'emails', 'reunions', 'reporting'] },
        { id: 'agriculture', name: 'Agriculture et agroalimentaire', aliases: ['agriculture', 'agricole', 'agroalimentaire', 'exploitation agricole', 'viticulture'], cases: ['finance', 'documents', 'reporting', 'workflows', 'analyse'] },
        { id: 'informatique', name: 'Numérique et informatique', aliases: ['informatique', 'numerique', 'logiciel', 'saas', 'developpement web', 'esn', 'tech'], cases: ['support', 'commercial', 'reunions', 'reporting', 'recherche'] }
    ];

    var GENERIC_CASES = ['emails', 'documents', 'workflows', 'reporting', 'commercial'];
    var CASE_KEYWORDS = {
        emails: ['email', 'mail', 'messagerie', 'boite de reception', 'message entrant'],
        documents: ['document', 'pdf', 'piece jointe', 'dossier', 'fichier', 'scan'],
        recherche: ['chercher', 'recherche', 'information', 'procedure', 'connaissance', 'retrouver'],
        reunions: ['reunion', 'compte rendu', 'decision', 'visioconference'],
        commercial: ['prospect', 'devis', 'offre', 'relance commerciale', 'crm', 'vente'],
        support: ['support', 'sav', 'reclamation', 'ticket', 'demande client'],
        reporting: ['rapport', 'reporting', 'indicateur', 'tableau de bord', 'kpi'],
        workflows: ['copier coller', 'double saisie', 'entre outils', 'transfert', 'workflow'],
        marketing: ['contenu', 'publication', 'reseaux sociaux', 'campagne', 'marketing'],
        rh: ['rh', 'salarie', 'candidat', 'recrutement', 'formation', 'onboarding'],
        finance: ['facture', 'comptabilite', 'paiement', 'justificatif', 'administratif'],
        analyse: ['analyse', 'donnee', 'statistique', 'prevision', 'anomalie']
    };

    function normalize(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    function tokenScore(input, alias) {
        var inputTokens = normalize(input).split(' ').filter(function (token) { return token.length > 2; });
        var aliasTokens = normalize(alias).split(' ').filter(function (token) { return token.length > 2; });
        if (!inputTokens.length || !aliasTokens.length) return 0;
        var matches = aliasTokens.filter(function (token) { return inputTokens.indexOf(token) !== -1; }).length;
        return matches / aliasTokens.length;
    }

    function scoreSector(input, sector) {
        var normalized = normalize(input);
        if (!normalized) return 0;
        return sector.aliases.reduce(function (best, alias) {
            var normalizedAlias = normalize(alias);
            var score = tokenScore(normalized, normalizedAlias);
            if (normalized === normalizedAlias) score = 1;
            else if (normalized.length >= 4 && (normalized.indexOf(normalizedAlias) !== -1 || normalizedAlias.indexOf(normalized) !== -1)) {
                score = Math.max(score, 0.9);
            }
            return Math.max(best, score);
        }, 0);
    }

    function resolveLocal(input) {
        var ranked = SECTORS.map(function (sector) {
            return { sector: sector, score: scoreSector(input, sector) };
        }).sort(function (a, b) { return b.score - a.score; });
        var best = ranked[0];
        if (!best || best.score < 0.6) return null;
        return {
            sectorId: best.sector.id,
            sectorName: best.sector.name,
            cases: best.sector.cases.slice(0, 5),
            confidence: best.score,
            source: 'catalog'
        };
    }

    function matchProblemCases(problem) {
        var normalizedProblem = normalize(problem);
        if (!normalizedProblem) return [];
        return Object.keys(CASE_KEYWORDS).map(function (caseId) {
            var score = CASE_KEYWORDS[caseId].reduce(function (sum, keyword) {
                return sum + (normalizedProblem.indexOf(normalize(keyword)) !== -1 ? 1 : 0);
            }, 0);
            return { id: caseId, score: score };
        }).filter(function (item) {
            return item.score > 0;
        }).sort(function (a, b) {
            return b.score - a.score;
        }).map(function (item) {
            return item.id;
        });
    }

    function prioritizeCases(baseCases, problem) {
        var base = Array.isArray(baseCases) ? baseCases : [];
        var matched = matchProblemCases(problem);
        return Array.from(new Set(matched.concat(base))).slice(0, 5);
    }

    return {
        SECTORS: SECTORS,
        GENERIC_CASES: GENERIC_CASES,
        CASE_KEYWORDS: CASE_KEYWORDS,
        normalize: normalize,
        scoreSector: scoreSector,
        resolveLocal: resolveLocal,
        matchProblemCases: matchProblemCases,
        prioritizeCases: prioritizeCases
    };
}));
