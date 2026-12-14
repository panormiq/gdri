(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.GdriDiagnostic = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    var WEEKS_PER_MONTH = 4.33;
    var WORKING_WEEKS_PER_YEAR = 47;

    var USE_CASES = [
        {
            id: 'emails',
            title: 'E-mails',
            question: 'Recevez-vous beaucoup de demandes similaires ?',
            occurrenceLabel: 'e-mails traités',
            subtasks: [
                { id: 'tri', label: 'Trier et catégoriser les messages' },
                { id: 'priorite', label: 'Détecter les urgences et les priorités' },
                { id: 'routage', label: 'Transférer au bon service ou collaborateur' },
                { id: 'reponse', label: 'Préparer ou envoyer des réponses récurrentes' },
                { id: 'donnees', label: 'Extraire les informations vers un autre outil' }
            ],
            defaultSubtasks: ['tri', 'priorite', 'routage'],
            questions: {
                occurrences: 'Combien d’e-mails une personne traite-t-elle chaque semaine ?',
                minutes: 'Combien de minutes faut-il en moyenne pour traiter un e-mail ?',
                people: 'Combien de personnes participent au traitement de ces e-mails ?',
                standardization: 'Le traitement de ces e-mails suit-il généralement les mêmes étapes ?'
            },
            defaults: {
                occurrences: 157,
                minutes: 5,
                people: 1,
                standardization: 2
            },
            benchmark: {
                text: 'Repère OICN 2025 : 157 e-mails reçus par personne et par semaine.',
                url: 'https://www.infobesite.org/contenureferentiel'
            },
            solution: 'Qualifier les demandes, détecter l’intention et orienter ou préparer une réponse.',
            validation: 'Validation humaine recommandée avant envoi.',
            baseComplexity: 1,
            monthlyCapacity: 1000
        },
        {
            id: 'documents',
            title: 'Documents',
            question: 'Traitez-vous régulièrement des PDF ou documents ?',
            occurrenceLabel: 'documents traités',
            subtasks: [
                { id: 'classement', label: 'Reconnaître et classer les documents' },
                { id: 'extraction', label: 'Extraire les champs et informations utiles' },
                { id: 'controle', label: 'Contrôler les pièces manquantes ou incohérentes' },
                { id: 'renommage', label: 'Renommer, convertir et organiser les fichiers' },
                { id: 'integration', label: 'Reporter les données dans un logiciel métier' }
            ],
            defaultSubtasks: ['extraction', 'controle', 'integration'],
            questions: {
                occurrences: 'Combien de documents une personne traite-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande en moyenne le traitement d’un document ?',
                people: 'Combien de personnes participent à ce traitement documentaire ?',
                standardization: 'Les documents contiennent-ils généralement les mêmes informations ?'
            },
            solution: 'Extraire les informations utiles, contrôler les champs et préparer leur intégration.',
            validation: 'Contrôle humain recommandé sur les données sensibles.',
            baseComplexity: 2,
            monthlyCapacity: 500
        },
        {
            id: 'recherche',
            title: 'Recherche interne',
            question: 'Vos collaborateurs cherchent-ils souvent de l’information ?',
            occurrenceLabel: 'recherches effectuées',
            subtasks: [
                { id: 'procedures', label: 'Retrouver une procédure ou une règle interne' },
                { id: 'documents', label: 'Rechercher dans des documents et dossiers' },
                { id: 'faq', label: 'Répondre aux questions internes récurrentes' },
                { id: 'synthese', label: 'Comparer plusieurs sources et produire une synthèse' },
                { id: 'expert', label: 'Orienter vers le bon expert ou service' }
            ],
            defaultSubtasks: ['procedures', 'documents', 'faq'],
            questions: {
                occurrences: 'Combien de recherches internes une personne effectue-t-elle chaque semaine ?',
                minutes: 'Combien de minutes faut-il en moyenne pour trouver une réponse fiable ?',
                people: 'Combien de collaborateurs rencontrent ce besoin ?',
                standardization: 'Les réponses recherchées se trouvent-elles dans des sources identifiées ?'
            },
            solution: 'Centraliser les sources autorisées et assister la recherche de réponses internes.',
            validation: 'Sources et droits d’accès à valider.',
            baseComplexity: 2,
            monthlyCapacity: 1000
        },
        {
            id: 'reunions',
            title: 'Réunions',
            question: 'Passez-vous du temps à faire des comptes rendus ?',
            occurrenceLabel: 'réunions documentées',
            subtasks: [
                { id: 'transcription', label: 'Transcrire les échanges' },
                { id: 'compte-rendu', label: 'Rédiger le compte rendu' },
                { id: 'decisions', label: 'Identifier les décisions prises' },
                { id: 'actions', label: 'Extraire les actions, responsables et échéances' },
                { id: 'suivi', label: 'Relancer et suivre les actions après la réunion' }
            ],
            defaultSubtasks: ['compte-rendu', 'decisions', 'actions'],
            questions: {
                occurrences: 'Combien de réunions doivent être documentées chaque semaine ?',
                minutes: 'Combien de minutes sont consacrées au compte rendu et au suivi d’une réunion ?',
                people: 'Combien de personnes préparent ou exploitent ces comptes rendus ?',
                standardization: 'Les comptes rendus suivent-ils généralement la même structure ?'
            },
            solution: 'Préparer un compte rendu, les décisions et les actions à suivre.',
            validation: 'Relecture par un participant recommandée.',
            baseComplexity: 1,
            monthlyCapacity: 50
        },
        {
            id: 'commercial',
            title: 'Qualification et suivi commercial',
            question: 'Passez-vous du temps à qualifier les prospects et à organiser leurs relances ?',
            occurrenceLabel: 'prospects ou opportunités traités',
            subtasks: [
                { id: 'prospection', label: 'Trouver et enrichir de nouveaux prospects' },
                { id: 'qualification', label: 'Qualifier les demandes et les opportunités' },
                { id: 'suivi', label: 'Assurer le suivi et préparer les relances' },
                { id: 'offre', label: 'Préparer une offre, une proposition ou un devis' },
                { id: 'crm', label: 'Mettre à jour le CRM et les comptes rendus' }
            ],
            defaultSubtasks: ['qualification', 'suivi'],
            questions: {
                occurrences: 'Combien de prospects ou d’opportunités traitez-vous chaque semaine ?',
                minutes: 'Combien de minutes consacrez-vous en moyenne à chaque dossier commercial ?',
                people: 'Combien de personnes participent à la qualification et au suivi ?',
                standardization: 'Ces actions commerciales suivent-elles généralement les mêmes critères ?'
            },
            solution: 'Qualifier les demandes, préparer les relances et actualiser le suivi commercial.',
            validation: 'Décision commerciale conservée par l’équipe.',
            baseComplexity: 2,
            monthlyCapacity: 250
        },
        {
            id: 'support',
            title: 'Support',
            question: 'Recevez-vous beaucoup de demandes clients répétitives ?',
            occurrenceLabel: 'demandes traitées',
            subtasks: [
                { id: 'classement', label: 'Catégoriser et prioriser les demandes' },
                { id: 'faq', label: 'Répondre aux questions fréquentes' },
                { id: 'suggestion', label: 'Suggérer une réponse au conseiller' },
                { id: 'escalade', label: 'Détecter et escalader les cas sensibles' },
                { id: 'base', label: 'Enrichir la base de connaissances' }
            ],
            defaultSubtasks: ['classement', 'faq', 'escalade'],
            questions: {
                occurrences: 'Combien de demandes de support une personne traite-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande en moyenne une demande client ?',
                people: 'Combien de personnes assurent ce support ?',
                standardization: 'Les demandes reviennent-elles avec des réponses ou procédures connues ?'
            },
            solution: 'Classer les demandes, suggérer une réponse et escalader les cas sensibles.',
            validation: 'Validation humaine selon le niveau de risque.',
            baseComplexity: 2,
            monthlyCapacity: 1000
        },
        {
            id: 'reporting',
            title: 'Reporting',
            question: 'Produisez-vous régulièrement des rapports manuels ?',
            occurrenceLabel: 'rapports produits',
            subtasks: [
                { id: 'collecte', label: 'Collecter les données depuis plusieurs sources' },
                { id: 'consolidation', label: 'Consolider les fichiers et indicateurs' },
                { id: 'controle', label: 'Contrôler les écarts et données manquantes' },
                { id: 'tableau', label: 'Mettre à jour les tableaux de bord' },
                { id: 'commentaire', label: 'Rédiger les commentaires et synthèses' }
            ],
            defaultSubtasks: ['collecte', 'consolidation', 'tableau'],
            questions: {
                occurrences: 'Combien de rapports ou tableaux sont préparés chaque semaine ?',
                minutes: 'Combien de minutes demande la préparation complète d’un rapport ?',
                people: 'Combien de personnes contribuent au reporting ?',
                standardization: 'Les rapports utilisent-ils les mêmes sources et la même structure ?'
            },
            solution: 'Collecter les données, appliquer les contrôles et préparer les indicateurs.',
            validation: 'Validation des chiffres avant diffusion.',
            baseComplexity: 2,
            monthlyCapacity: 50
        },
        {
            id: 'workflows',
            title: 'Workflows inter-outils',
            question: 'Vos équipes font-elles des copier-coller entre outils ?',
            occurrenceLabel: 'transferts réalisés',
            subtasks: [
                { id: 'copie', label: 'Copier des données entre plusieurs outils' },
                { id: 'creation', label: 'Créer automatiquement un dossier ou une tâche' },
                { id: 'notification', label: 'Notifier la bonne personne au bon moment' },
                { id: 'validation', label: 'Orchestrer les demandes de validation' },
                { id: 'trace', label: 'Tracer les statuts, erreurs et exceptions' }
            ],
            defaultSubtasks: ['copie', 'notification', 'trace'],
            questions: {
                occurrences: 'Combien de transferts ou mises à jour une personne réalise-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande chaque transfert entre outils ?',
                people: 'Combien de personnes réalisent ces manipulations ?',
                standardization: 'Ces transferts suivent-ils des règles et étapes stables ?'
            },
            solution: 'Synchroniser les étapes répétitives et tracer les exceptions entre vos outils.',
            validation: 'Supervision des exceptions recommandée.',
            baseComplexity: 2,
            monthlyCapacity: 1000
        },
        {
            id: 'marketing',
            title: 'Marketing',
            question: 'Produisez-vous régulièrement du contenu ?',
            occurrenceLabel: 'contenus produits',
            subtasks: [
                { id: 'idees', label: 'Trouver des idées et construire un angle' },
                { id: 'redaction', label: 'Préparer une première version du contenu' },
                { id: 'variantes', label: 'Décliner un contenu selon les canaux' },
                { id: 'planning', label: 'Organiser le calendrier éditorial' },
                { id: 'analyse', label: 'Analyser les performances et proposer des améliorations' }
            ],
            defaultSubtasks: ['redaction', 'variantes', 'planning'],
            questions: {
                occurrences: 'Combien de contenus une personne prépare-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande en moyenne un contenu, de l’idée à la validation ?',
                people: 'Combien de personnes participent à la production ?',
                standardization: 'Les contenus suivent-ils une ligne éditoriale et des formats définis ?'
            },
            solution: 'Préparer des variantes, structurer le calendrier et assister la production.',
            validation: 'Validation éditoriale indispensable.',
            baseComplexity: 1,
            monthlyCapacity: 50
        },
        {
            id: 'rh',
            title: 'Ressources humaines',
            question: 'Répondez-vous souvent aux mêmes questions internes ?',
            occurrenceLabel: 'demandes internes',
            subtasks: [
                { id: 'questions', label: 'Répondre aux questions RH fréquentes' },
                { id: 'onboarding', label: 'Guider l’arrivée et l’intégration des collaborateurs' },
                { id: 'documents', label: 'Préparer et contrôler les documents RH' },
                { id: 'recrutement', label: 'Trier les candidatures et préparer les entretiens' },
                { id: 'suivi', label: 'Suivre les échéances, formations et entretiens' }
            ],
            defaultSubtasks: ['questions', 'onboarding', 'documents'],
            questions: {
                occurrences: 'Combien de demandes ou dossiers RH une personne traite-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande en moyenne une demande RH ?',
                people: 'Combien de personnes participent à ce traitement ?',
                standardization: 'Ces demandes s’appuient-elles sur des règles et documents validés ?'
            },
            solution: 'Orienter vers l’information validée et préparer les réponses récurrentes.',
            validation: 'Validation RH pour les situations individuelles.',
            baseComplexity: 2,
            monthlyCapacity: 500
        },
        {
            id: 'finance',
            title: 'Finance et administratif',
            question: 'Saisissez-vous manuellement des factures ou des données ?',
            occurrenceLabel: 'pièces saisies',
            subtasks: [
                { id: 'factures', label: 'Lire et saisir les factures ou justificatifs' },
                { id: 'controle', label: 'Contrôler les montants, références et pièces' },
                { id: 'rapprochement', label: 'Rapprocher les paiements et documents' },
                { id: 'relances', label: 'Préparer les relances et suivis d’échéance' },
                { id: 'export', label: 'Préparer les exports et écritures pour les outils comptables' }
            ],
            defaultSubtasks: ['factures', 'controle', 'rapprochement'],
            questions: {
                occurrences: 'Combien de pièces administratives ou financières une personne traite-t-elle chaque semaine ?',
                minutes: 'Combien de minutes demande en moyenne le traitement d’une pièce ?',
                people: 'Combien de personnes participent à la saisie et au contrôle ?',
                standardization: 'Les pièces suivent-elles des règles de saisie et de contrôle stables ?'
            },
            solution: 'Extraire, rapprocher et préparer les écritures ou mises à jour administratives.',
            validation: 'Contrôle humain requis avant validation comptable.',
            baseComplexity: 2,
            monthlyCapacity: 500
        },
        {
            id: 'analyse',
            title: 'Analyse de données',
            question: 'Avez-vous beaucoup de données difficiles à exploiter ?',
            occurrenceLabel: 'analyses réalisées',
            subtasks: [
                { id: 'nettoyage', label: 'Nettoyer et structurer les données' },
                { id: 'requete', label: 'Interroger les données en langage courant' },
                { id: 'anomalies', label: 'Détecter les anomalies et variations' },
                { id: 'prevision', label: 'Produire des tendances ou prévisions' },
                { id: 'synthese', label: 'Créer une synthèse et des recommandations' }
            ],
            defaultSubtasks: ['nettoyage', 'anomalies', 'synthese'],
            questions: {
                occurrences: 'Combien d’analyses doivent être réalisées chaque semaine ?',
                minutes: 'Combien de minutes demande une analyse, de la préparation à la synthèse ?',
                people: 'Combien de personnes préparent ou exploitent ces analyses ?',
                standardization: 'Les analyses utilisent-elles des sources et indicateurs récurrents ?'
            },
            solution: 'Structurer les données, détecter les tendances et préparer une synthèse exploitable.',
            validation: 'Interprétation finale conservée par le métier.',
            baseComplexity: 2,
            monthlyCapacity: 50
        }
    ];

    var DEFAULT_MEASURES = {
        emails: { occurrences: 157, minutes: 5, standardization: 2 },
        documents: { occurrences: 40, minutes: 10, standardization: 2 },
        recherche: { occurrences: 25, minutes: 8, standardization: 2 },
        reunions: { occurrences: 5, minutes: 20, standardization: 2 },
        commercial: { occurrences: 20, minutes: 15, standardization: 2 },
        support: { occurrences: 80, minutes: 8, standardization: 2 },
        reporting: { occurrences: 3, minutes: 90, standardization: 2 },
        workflows: { occurrences: 100, minutes: 3, standardization: 3 },
        marketing: { occurrences: 5, minutes: 60, standardization: 1 },
        rh: { occurrences: 15, minutes: 10, standardization: 2 },
        finance: { occurrences: 40, minutes: 8, standardization: 2 },
        analyse: { occurrences: 3, minutes: 120, standardization: 1 }
    };

    USE_CASES.forEach(function (useCase) {
        useCase.defaults = Object.assign({}, DEFAULT_MEASURES[useCase.id] || {}, useCase.defaults || {});
    });

    var STANDARDIZATION = [
        { id: 0, label: 'Chaque cas est très différent', rate: 0.25 },
        { id: 1, label: 'Quelques étapes reviennent', rate: 0.45 },
        { id: 2, label: 'La plupart des étapes sont identiques', rate: 0.70 },
        { id: 3, label: 'Le processus suit des règles très stables', rate: 0.85 }
    ];

    var PRICING = {
        small: {
            id: 'small',
            title: 'Petite automatisation',
            setup: 0,
            monthlyBase: 50,
            description: 'Mise en place offerte, puis 50 €/mois par palier d’usage IA.'
        },
        medium: {
            id: 'medium',
            title: 'Automatisation moyenne',
            setup: 1000,
            monthlyBase: 100,
            description: 'Mise en place à partir de 1 000 €, puis forfait d’usage.'
        },
        large: {
            id: 'large',
            title: 'Automatisation métier',
            setup: null,
            monthlyBase: null,
            description: 'Architecture et tarif sur devis.'
        }
    };

    function clampNumber(value, min, max, fallback) {
        var number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        return Math.max(min, Math.min(max, number));
    }

    function round(value, decimals) {
        var power = Math.pow(10, decimals || 0);
        return Math.round((value + Number.EPSILON) * power) / power;
    }

    function findUseCase(id) {
        return USE_CASES.find(function (item) { return item.id === id; }) || null;
    }

    function complexityFor(useCase, input) {
        var monthlyOccurrences = input.occurrences * WEEKS_PER_MONTH;
        var score = useCase.baseComplexity;
        if (monthlyOccurrences > useCase.monthlyCapacity * 2) score += 1;
        if (input.people > 10) score += 1;
        if (input.standardization <= 1) score += 1;

        if (score >= 4) return PRICING.large;
        if (score >= 2) return PRICING.medium;
        return PRICING.small;
    }

    function potentialLabel(hoursPerWeek) {
        if (hoursPerWeek >= 8) return 'Élevé';
        if (hoursPerWeek >= 2) return 'Significatif';
        return 'À confirmer';
    }

    function evaluateCase(caseId, values, hourlyCost) {
        var useCase = findUseCase(caseId);
        if (!useCase) return null;

        var input = {
            occurrences: clampNumber(values && values.occurrences, 0, 1000000, 0),
            minutes: clampNumber(values && values.minutes, 0, 1440, 0),
            people: clampNumber(values && values.people, 1, 10000, 1),
            standardization: Math.round(clampNumber(values && values.standardization, 0, 3, 0)),
            subtasks: Array.isArray(values && values.subtasks)
                ? values.subtasks.filter(function (id) {
                    return Array.isArray(useCase.subtasks) && useCase.subtasks.some(function (item) { return item.id === id; });
                })
                : []
        };
        var hourly = clampNumber(hourlyCost, 10, 1000, 35);
        var standardization = STANDARDIZATION[input.standardization];
        var currentHoursWeek = input.occurrences * input.minutes * input.people / 60;
        var gainHoursWeek = currentHoursWeek * standardization.rate;
        var gainHoursMonth = gainHoursWeek * WEEKS_PER_MONTH;
        var gainHoursYear = gainHoursWeek * WORKING_WEEKS_PER_YEAR;
        var annualValue = gainHoursYear * hourly;
        var complexity = complexityFor(useCase, input);
        var monthlyOccurrences = input.occurrences * WEEKS_PER_MONTH;
        var tierCount = Math.max(1, Math.ceil(monthlyOccurrences / useCase.monthlyCapacity));
        var setupCost = complexity.setup;
        var monthlyCost = complexity.monthlyBase === null ? null : complexity.monthlyBase * tierCount;
        var annualCost = monthlyCost === null ? null : setupCost + monthlyCost * 12;
        var annualNetBenefit = annualCost === null ? null : annualValue - annualCost;
        var roiPercent = annualCost && annualCost > 0 ? (annualNetBenefit / annualCost) * 100 : null;
        var monthlyValue = annualValue / 12;
        var monthlyMargin = monthlyCost === null ? null : monthlyValue - monthlyCost;
        var paybackMonths = null;

        if (monthlyMargin > 0) {
            paybackMonths = setupCost === 0 ? 0 : setupCost / monthlyMargin;
        }

        var complexityWeight = complexity.id === 'small' ? 1 : complexity.id === 'medium' ? 0.8 : 0.55;
        var priorityScore = annualValue * (0.6 + standardization.rate * 0.4) * complexityWeight;

        return {
            id: useCase.id,
            title: useCase.title,
            occurrenceLabel: useCase.occurrenceLabel,
            solution: useCase.solution,
            validation: useCase.validation,
            input: input,
            standardizationLabel: standardization.label,
            selectedSubtasks: input.subtasks.map(function (id) {
                return useCase.subtasks.find(function (item) { return item.id === id; }).label;
            }),
            automationRate: standardization.rate,
            currentHoursWeek: round(currentHoursWeek, 1),
            gainHoursWeek: round(gainHoursWeek, 1),
            gainHoursMonth: round(gainHoursMonth, 1),
            gainHoursYear: round(gainHoursYear, 0),
            annualValue: round(annualValue, 0),
            potential: potentialLabel(gainHoursWeek),
            complexity: complexity,
            usageTier: tierCount,
            includedMonthlyVolume: useCase.monthlyCapacity,
            setupCost: setupCost,
            monthlyCost: monthlyCost,
            annualCost: annualCost === null ? null : round(annualCost, 0),
            annualNetBenefit: annualNetBenefit === null ? null : round(annualNetBenefit, 0),
            roiPercent: roiPercent === null ? null : round(roiPercent, 0),
            paybackMonths: paybackMonths === null ? null : round(paybackMonths, 1),
            priorityScore: round(priorityScore, 0)
        };
    }

    function evaluateMapping(selectedCases, hourlyCost) {
        var inputs = Array.isArray(selectedCases) ? selectedCases.slice(0, 3) : [];
        var results = inputs.map(function (item) {
            return evaluateCase(item.id, item, hourlyCost);
        }).filter(Boolean).sort(function (a, b) {
            return b.priorityScore - a.priorityScore;
        });

        return {
            hourlyCost: clampNumber(hourlyCost, 10, 1000, 35),
            results: results,
            totals: {
                currentHoursWeek: round(results.reduce(function (sum, item) { return sum + item.currentHoursWeek; }, 0), 1),
                gainHoursWeek: round(results.reduce(function (sum, item) { return sum + item.gainHoursWeek; }, 0), 1),
                gainHoursYear: round(results.reduce(function (sum, item) { return sum + item.gainHoursYear; }, 0), 0),
                annualValue: round(results.reduce(function (sum, item) { return sum + item.annualValue; }, 0), 0)
            }
        };
    }

    return {
        USE_CASES: USE_CASES,
        DEFAULT_MEASURES: DEFAULT_MEASURES,
        STANDARDIZATION: STANDARDIZATION,
        PRICING: PRICING,
        WEEKS_PER_MONTH: WEEKS_PER_MONTH,
        WORKING_WEEKS_PER_YEAR: WORKING_WEEKS_PER_YEAR,
        findUseCase: findUseCase,
        complexityFor: complexityFor,
        evaluateCase: evaluateCase,
        evaluateMapping: evaluateMapping
    };
}));
