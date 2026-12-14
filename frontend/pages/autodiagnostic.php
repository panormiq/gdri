<?php
/**
 * Autodiagnostic public des opportunités d'automatisation.
 */

require_once '../config/config.php';
require_once '../auth/session.php';
require_once '../includes/functions.php';

$page_title = 'Gadrian - Diagnostic d’automatisation';
$extra_styles = [url('assets/css/public-site.css?v=20260921-4')];
$extra_scripts = [
    url('assets/js/diagnostic-engine.js?v=20260918-7'),
    url('assets/js/sector-catalog.js?v=20260918-8'),
    url('assets/js/autodiagnostic.js?v=20260921-9')
];

require_once '../includes/header.php';
?>

<main class="public-site">
    <section class="hero public-hero public-hero--compact">
        <div class="container">
            <div class="hero-content">
                <span class="eyebrow">Gadrian · Assistant de diagnostic</span>
                <h1>Parlez de votre métier, Gadrian cherche les opportunités</h1>
                <p class="hero-description">
                    Quelques questions guidées suffisent pour faire ressortir les cas d’usage récurrents
                    de votre secteur et estimer leur potentiel.
                </p>
            </div>
        </div>
    </section>

    <section class="section">
        <div class="container">
            <div class="diagnostic-shell">
                <div class="diagnostic-card" id="diagnosticApp">
                    <div class="diagnostic-progress" aria-hidden="true">
                        <span id="diagnosticProgress"></span>
                    </div>
                    <p class="diagnostic-counter" id="diagnosticCounter" aria-live="polite">Étape 1 sur 4</p>

                    <section class="diagnostic-step assistant-experience" id="contextStep" aria-labelledby="contextTitle">
                        <div class="assistant-heading">
                            <span class="assistant-avatar" aria-hidden="true">G</span>
                            <div>
                                <span class="assistant-status"><span></span> Gadrian est disponible</span>
                                <h2 id="contextTitle">Diagnostic guidé</h2>
                            </div>
                        </div>

                        <div class="assistant-thread" aria-live="polite">
                            <div class="assistant-message">
                                <span class="assistant-message-name">Gadrian</span>
                                <p id="gadrianIntro"></p>
                            </div>

                            <form class="assistant-context-form" id="sectorForm">
                                <div class="assistant-question context-conversation-question" id="sectorChoiceQuestion" hidden>
                                    <span class="assistant-question-label" id="sectorQuestionPrompt"></span>
                                    <p class="assistant-question-help">Choisissez la catégorie la plus proche de votre activité.</p>
                                    <div class="context-choice-grid" id="sectorChoices">
                                        <button type="button" class="context-choice" data-sector="commerce et e-commerce">Commerce et e-commerce</button>
                                        <button type="button" class="context-choice" data-sector="bâtiment et artisanat">Bâtiment et artisanat</button>
                                        <button type="button" class="context-choice" data-sector="conseil et services">Conseil et services</button>
                                        <button type="button" class="context-choice" data-sector="santé et médico-social">Santé et médico-social</button>
                                        <button type="button" class="context-choice" data-sector="juridique et comptabilité">Juridique et comptabilité</button>
                                        <button type="button" class="context-choice context-choice--other" data-sector="other">Autre secteur</button>
                                    </div>
                                    <div class="context-other-field" id="customSectorField" hidden>
                                        <label for="diagnosticSector">Précisez votre secteur</label>
                                        <input type="text" id="diagnosticSector" maxlength="120" autocomplete="organization-title" placeholder="Ex. transport, industrie, association…">
                                        <button type="button" class="btn btn-outline" id="confirmCustomSector">Continuer</button>
                                    </div>
                                </div>

                                <div class="assistant-question context-conversation-question" id="problemChoiceQuestion" hidden>
                                    <span class="assistant-question-label" id="problemQuestionPrompt"></span>
                                    <p class="assistant-question-help">Vous pouvez sélectionner plusieurs réponses.</p>
                                    <div class="problem-choice-grid" id="problemChoices">
                                        <label class="problem-choice"><input type="checkbox" data-case-id="emails" value="Je passe trop de temps à gérer mes e-mails."><span>Gestion des e-mails</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="documents" value="Je passe trop de temps à traiter des documents et des PDF."><span>Documents et PDF</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="workflows" value="Je fais trop de copier-coller et de double saisie entre mes outils."><span>Copier-coller entre les outils</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="reporting" value="Je prépare manuellement des rapports et des tableaux de bord."><span>Rapports et tableaux de bord</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="recherche" value="Je perds du temps à rechercher des informations."><span>Recherche d’information</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="commercial" value="Le suivi des prospects et des relances commerciales prend trop de temps."><span>Prospects et relances</span></label>
                                        <label class="problem-choice"><input type="checkbox" data-case-id="support" value="Je traite beaucoup de demandes clients répétitives."><span>Demandes clients et support</span></label>
                                    </div>
                                    <label class="assistant-problem-label" for="diagnosticProblem">Autre difficulté ou précision</label>
                                    <textarea id="diagnosticProblem" maxlength="600" rows="3" placeholder="Décrivez librement une autre perte de temps…"></textarea>
                                    <button type="submit" class="btn btn-primary assistant-analyze-button">Analyser mes réponses</button>
                                </div>
                            </form>

                            <div class="assistant-message assistant-message--live" id="sectorLiveMessage" hidden>
                                <span class="assistant-message-name">Gadrian · analyse en temps réel</span>
                                <div class="assistant-typing" id="sectorTyping" aria-label="Analyse en cours"><i></i><i></i><i></i></div>
                                <p id="sectorResponse"></p>
                            </div>

                            <div class="assistant-question problem-contact" id="problemContactBlock" hidden>
                                <span class="assistant-question-label">Ce besoin mérite un échange humain</span>
                                <p class="assistant-question-help">Laissez vos coordonnées : GDR-Innovation vous recontactera pour comprendre le processus et chercher une réponse adaptée.</p>
                                <form id="problemContactForm">
                                    <div class="field-grid">
                                        <div class="form-field">
                                            <label for="problemContactName">Nom et prénom</label>
                                            <input type="text" id="problemContactName" name="name" maxlength="120" required autocomplete="name">
                                        </div>
                                        <div class="form-field">
                                            <label for="problemContactEmail">E-mail professionnel</label>
                                            <input type="email" id="problemContactEmail" name="email" maxlength="200" required autocomplete="email">
                                        </div>
                                        <div class="form-field">
                                            <label for="problemContactPhone">Téléphone (facultatif)</label>
                                            <input type="tel" id="problemContactPhone" name="phone" maxlength="40" autocomplete="tel">
                                        </div>
                                        <div class="form-field">
                                            <label for="problemContactCompany">Entreprise</label>
                                            <input type="text" id="problemContactCompany" name="company" maxlength="160" required autocomplete="organization">
                                        </div>
                                    </div>
                                    <label class="consent-row">
                                        <input type="checkbox" name="consent" required>
                                        <span>J’accepte que GDR-Innovation utilise ces informations pour me recontacter.</span>
                                    </label>
                                    <p class="form-status" id="problemContactStatus" role="status" aria-live="polite"></p>
                                    <button type="submit" class="btn btn-primary">Demander à être recontacté</button>
                                </form>
                            </div>

                            <div class="assistant-question" id="teamQuestion" hidden>
                                <span class="assistant-question-label">Quelle est la taille de l’équipe concernée&nbsp;?</span>
                                <p class="assistant-question-help">Ce repère ajuste les volumes, les gains et la complexité estimée.</p>
                                <div class="plan-options" id="workforceOptions">
                                    <button type="button" class="plan-option" data-workforce="1"><strong>1 personne</strong><span>Activité individuelle</span></button>
                                    <button type="button" class="plan-option" data-workforce="5"><strong>2 à 5</strong><span>Petite équipe</span></button>
                                    <button type="button" class="plan-option" data-workforce="10"><strong>6 à 10</strong><span>Équipe structurée</span></button>
                                    <button type="button" class="plan-option" data-workforce="25"><strong>11 à 25</strong><span>Plusieurs fonctions</span></button>
                                    <button type="button" class="plan-option" data-workforce="50"><strong>Plus de 25</strong><span>Organisation étendue</span></button>
                                </div>
                                <input type="hidden" id="diagnosticWorkforce">
                            </div>

                            <div class="assistant-question assistant-question--compact" id="costQuestion" hidden>
                                <label for="diagnosticHourlyCost">Quel coût horaire utiliser pour estimer la valeur du temps gagné&nbsp;?</label>
                                <div class="input-with-unit">
                                    <input type="number" id="diagnosticHourlyCost" min="10" max="250" step="1" value="35" required inputmode="decimal">
                                    <span>€/heure</span>
                                </div>
                                <small>35 € est proposé si vous ne connaissez pas le coût chargé.</small>
                            </div>
                        </div>

                        <p class="form-status error" id="contextError" role="alert"></p>
                        <div class="diagnostic-actions">
                            <span></span>
                            <button type="button" class="btn btn-primary" id="goToCases" hidden>Voir les cas proposés par Gadrian</button>
                        </div>
                    </section>

                    <section class="diagnostic-step" id="casesStep" aria-labelledby="casesTitle" hidden>
                        <span class="eyebrow">Suggestions de Gadrian</span>
                        <h2 id="casesTitle">Les pistes liées à vos réponses</h2>
                        <p id="casesIntro">Sélectionnez jusqu’à trois situations proches de votre quotidien.</p>
                        <div class="case-picker" id="casePicker"></div>
                        <p class="selection-count" id="selectionCount" aria-live="polite">0 cas sélectionné sur 3</p>
                        <p class="form-status error" id="casesError" role="alert"></p>
                        <div class="diagnostic-actions">
                            <button type="button" class="btn btn-outline" data-back="context">Précédent</button>
                            <button type="button" class="btn btn-primary" id="goToMeasures">Mesurer ces cas</button>
                        </div>
                    </section>

                    <section class="diagnostic-step" id="measuresStep" aria-labelledby="measuresTitle" hidden>
                        <span class="eyebrow">La charge réelle</span>
                        <h2 id="measuresTitle">Mesurons chaque situation</h2>
                        <div class="assistant-measure-note">
                            <span class="assistant-avatar" aria-hidden="true">G</span>
                            <p><strong>Gadrian vous guide.</strong> <span id="measureGuideText">Je vais vous présenter une question à la fois.</span></p>
                        </div>
                        <p class="case-page-counter" id="measureCaseCounter" aria-live="polite"></p>
                        <div class="measure-list" id="measureList"></div>
                        <p class="form-status error" id="measuresError" role="alert"></p>
                        <div class="diagnostic-actions">
                            <button type="button" class="btn btn-outline" id="previousMeasurePage">Précédent</button>
                            <button type="button" class="btn btn-primary" id="nextMeasurePage">Cas suivant</button>
                            <button type="button" class="btn btn-primary" id="calculateMapping" hidden>Voir mon mapping</button>
                        </div>
                    </section>

                    <section class="diagnostic-step diagnostic-result" id="diagnosticResult" aria-labelledby="resultTitle" hidden>
                        <span class="eyebrow">Votre mapping terrain</span>
                        <h2 id="resultTitle">Vos opportunités prioritaires</h2>
                        <p id="resultSummary"></p>
                        <div class="mapping-totals" id="mappingTotals"></div>
                        <div class="assistant-measure-note">
                            <span class="assistant-avatar" aria-hidden="true">G</span>
                            <p><strong>Analyse de Gadrian.</strong> <span id="resultGuideText"></span></p>
                        </div>
                        <p class="case-page-counter" id="resultCaseCounter" aria-live="polite"></p>
                        <div class="mapping-results" id="mappingResults"></div>
                        <div class="diagnostic-actions result-page-actions">
                            <button type="button" class="btn btn-outline" id="previousResultPage">Résumé précédent</button>
                            <button type="button" class="btn btn-primary" id="nextResultPage">Résumé suivant</button>
                        </div>
                        <aside class="calculation-note">
                            <h3>Comment lire ces estimations&nbsp;?</h3>
                            <p>
                                Les calculs utilisent vos volumes, le temps déclaré, le nombre de personnes et le niveau
                                de standardisation. Ils donnent un ordre de grandeur, pas une promesse contractuelle.
                            </p>
                            <p>
                                Les forfaits incluent un palier d’usage adapté au volume déclaré. Des options peuvent
                                s’ajouter et le tarif est toujours confirmé après audit et devis. Pour les e-mails,
                                le palier à 50 €/mois correspond à environ 1 000 messages standards ; l’équivalence
                                en tokens dépend de leur longueur et du modèle retenu par GDR-Innovation.
                            </p>
                        </aside>

                        <div class="diagnostic-actions" id="resultFinalActions">
                            <button type="button" class="btn btn-outline" id="restartDiagnostic">Recommencer</button>
                            <button type="button" class="btn btn-outline" id="editMeasures">Modifier mes hypothèses</button>
                            <a href="<?php echo url('pages/audit.php'); ?>" class="btn btn-primary">Demander un audit</a>
                        </div>

                        <div class="optional-contact" id="resultContactBlock">
                            <span class="eyebrow">Facultatif</span>
                            <h3>Recevoir un échange sur ce résultat</h3>
                            <p>Votre mapping sera joint à la demande pour partir directement des situations décrites.</p>
                            <form id="diagnosticLeadForm">
                                <div class="field-grid">
                                    <div class="form-field">
                                        <label for="diagnosticName">Nom et prénom</label>
                                        <input type="text" id="diagnosticName" name="name" maxlength="120" required autocomplete="name">
                                    </div>
                                    <div class="form-field">
                                        <label for="diagnosticEmail">E-mail professionnel</label>
                                        <input type="email" id="diagnosticEmail" name="email" maxlength="200" required autocomplete="email">
                                    </div>
                                    <div class="form-field">
                                        <label for="diagnosticPhone">Téléphone (facultatif)</label>
                                        <input type="tel" id="diagnosticPhone" name="phone" maxlength="40" autocomplete="tel">
                                    </div>
                                    <div class="form-field">
                                        <label for="diagnosticCompany">Entreprise</label>
                                        <input type="text" id="diagnosticCompany" name="company" maxlength="160" required autocomplete="organization">
                                    </div>
                                </div>
                                <label class="consent-row">
                                    <input type="checkbox" name="consent" required>
                                    <span>J’accepte que GDR-Innovation utilise ces informations pour répondre à ma demande.</span>
                                </label>
                                <p class="form-status" id="diagnosticFormStatus" role="status" aria-live="polite"></p>
                                <button type="submit" class="btn btn-secondary">Être recontacté</button>
                            </form>
                        </div>
                    </div>
                    <noscript>JavaScript doit être activé pour utiliser cet autodiagnostic.</noscript>
                </div>
            </div>
        </div>
    </section>
</main>

<?php require_once '../includes/footer.php'; ?>
