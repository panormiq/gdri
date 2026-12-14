<?php
/**
 * Demande publique d'audit de processus.
 */

require_once '../config/config.php';
require_once '../auth/session.php';
require_once '../includes/functions.php';

$page_title = 'Décrire votre projet';
$page_description = 'Décrivez votre besoin. Le formulaire s’adapte à la demande, et le tarif réel est fixé suivant devis.';
$extra_styles = [url('assets/css/public-site.css')];
$extra_scripts = [url('assets/js/audit-form.js?v=20261109b')];

require_once '../includes/header.php';
?>

<main class="public-site">
    <section class="hero public-hero public-hero--compact">
        <div class="container">
            <div class="hero-content">
                <span class="eyebrow">Contact</span>
                <h1>Décrivez votre projet</h1>
                <p class="hero-description">
                    Choisissez la demande qui vous concerne. Les questions s’adaptent,
                    et le tarif réel est fixé suivant devis.
                </p>
            </div>
        </div>
    </section>

    <section class="section">
        <div class="container">
            <div class="audit-shell">
                <div class="audit-form-card">
                    <div class="section-title">
                        <span class="eyebrow">Votre demande</span>
                        <h2>Quelques informations pour préparer le devis</h2>
                        <p>Les champs marqués d’un astérisque sont nécessaires pour vous répondre.</p>
                    </div>

                    <form id="auditForm">
                        <div class="field-grid">
                            <div class="form-field">
                                <label for="auditName">Nom et prénom *</label>
                                <input type="text" id="auditName" name="name" maxlength="120" required autocomplete="name">
                            </div>
                            <div class="form-field">
                                <label for="auditCompany">Entreprise *</label>
                                <input type="text" id="auditCompany" name="company" maxlength="160" required autocomplete="organization">
                            </div>
                            <div class="form-field">
                                <label for="auditEmail">E-mail professionnel *</label>
                                <input type="email" id="auditEmail" name="email" maxlength="200" required autocomplete="email">
                            </div>
                            <div class="form-field">
                                <label for="auditPhone">Téléphone</label>
                                <input type="tel" id="auditPhone" name="phone" maxlength="40" autocomplete="tel">
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditRequest">Votre demande *</label>
                                <select id="auditRequest" name="request" required>
                                    <option value="">Sélectionnez une demande</option>
                                    <option value="prospects">Automatisation des prospects</option>
                                    <option value="administratif">Automatisation administrative</option>
                                    <option value="tableaux">Tableaux de bord automatisés</option>
                                    <option value="assistant">Assistant IA pour entreprise</option>
                                    <option value="logiciel">Logiciel métier personnalisé</option>
                                    <option value="autre">Autre question</option>
                                </select>
                            </div>
                        </div>

                        <section class="request-panel" data-request="prospects" hidden>
                            <p class="request-panel-title">Prospects, suivi et relances</p>
                            <div class="form-field">
                                <label for="auditLeadSource">D’où arrivent les prospects&nbsp;? *</label>
                                <input type="text" id="auditLeadSource" name="leadSource" maxlength="200" required disabled placeholder="Ex. site, salon, bouche-à-oreille">
                            </div>
                            <div class="form-field">
                                <label for="auditLeadCount">Combien par mois&nbsp;? *</label>
                                <select id="auditLeadCount" name="leadCount" required disabled>
                                    <option value="">Sélectionnez un volume</option>
                                    <option value="moins-20">Moins de 20</option>
                                    <option value="20-100">De 20 à 100</option>
                                    <option value="plus-100">Plus de 100</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditLeadPlace">Où les notez-vous aujourd’hui&nbsp;? *</label>
                                <select id="auditLeadPlace" name="leadPlace" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="nulle-part">Nulle part, c’est dans les têtes</option>
                                    <option value="excel">Dans un tableau</option>
                                    <option value="crm">Dans un CRM</option>
                                    <option value="mail">Dans la boîte mail</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditLeadGoal">Que faut-il automatiser en premier&nbsp;? *</label>
                                <select id="auditLeadGoal" name="leadGoal" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="collecte">La collecte des contacts</option>
                                    <option value="enrichissement">L’enrichissement des fiches</option>
                                    <option value="relances">Les relances</option>
                                    <option value="ensemble">L’ensemble du suivi</option>
                                </select>
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditLeadDetail">Quelle relance ou quelle information manque le plus souvent&nbsp;? *</label>
                                <textarea id="auditLeadDetail" name="leadDetail" rows="5" minlength="20" maxlength="2000" required disabled></textarea>
                            </div>
                        </section>

                        <section class="request-panel" data-request="administratif" hidden>
                            <p class="request-panel-title">Documents, classement et extraction</p>
                            <div class="form-field">
                                <label for="auditDocKind">Quels documents&nbsp;? *</label>
                                <input type="text" id="auditDocKind" name="docKind" maxlength="200" required disabled placeholder="Ex. factures, contrats, bons de livraison">
                            </div>
                            <div class="form-field">
                                <label for="auditDocAction">Que faut-il en faire&nbsp;? *</label>
                                <select id="auditDocAction" name="docAction" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="generer">Les générer</option>
                                    <option value="classer">Les classer</option>
                                    <option value="extraire">En extraire les données</option>
                                    <option value="notifier">Prévenir quelqu’un</option>
                                    <option value="plusieurs">Plusieurs de ces actions</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditDocVolume">Combien par mois&nbsp;? *</label>
                                <select id="auditDocVolume" name="docVolume" required disabled>
                                    <option value="">Sélectionnez un volume</option>
                                    <option value="quelques">Quelques-uns</option>
                                    <option value="dizaines">Plusieurs dizaines</option>
                                    <option value="centaines">Plus d’une centaine</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditDocPlace">Où sont-ils aujourd’hui&nbsp;? *</label>
                                <select id="auditDocPlace" name="docPlace" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="mail">Dans les e-mails</option>
                                    <option value="papier">Sur papier</option>
                                    <option value="dossier">Dans un dossier partagé</option>
                                    <option value="logiciel">Dans un logiciel</option>
                                </select>
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditDocDetail">Quelle étape vous prend le plus de temps&nbsp;? *</label>
                                <textarea id="auditDocDetail" name="docDetail" rows="5" minlength="20" maxlength="2000" required disabled></textarea>
                            </div>
                        </section>

                        <section class="request-panel" data-request="tableaux" hidden>
                            <p class="request-panel-title">Chiffres, rapports et indicateurs</p>
                            <div class="form-field">
                                <label for="auditDashSources">Où sont les chiffres aujourd’hui&nbsp;? *</label>
                                <input type="text" id="auditDashSources" name="dashSources" maxlength="200" required disabled placeholder="Ex. Excel, caisse, logiciel métier">
                            </div>
                            <div class="form-field">
                                <label for="auditDashIndicators">Quels indicateurs afficher&nbsp;? *</label>
                                <input type="text" id="auditDashIndicators" name="dashIndicators" maxlength="200" required disabled placeholder="Ex. ventes, retards, stock, marge">
                            </div>
                            <div class="form-field">
                                <label for="auditDashRhythm">À quel rythme les mettre à jour&nbsp;? *</label>
                                <select id="auditDashRhythm" name="dashRhythm" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="temps-reel">En continu</option>
                                    <option value="jour">Chaque jour</option>
                                    <option value="semaine">Chaque semaine</option>
                                    <option value="mois">Chaque mois</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditDashReader">Qui doit les consulter&nbsp;? *</label>
                                <select id="auditDashReader" name="dashReader" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="ecran">Sur un écran dans l’entreprise</option>
                                    <option value="email">Dans un e-mail reçu</option>
                                    <option value="les-deux">Les deux</option>
                                </select>
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditDashDetail">Quelle décision ce tableau doit-il aider à prendre&nbsp;? *</label>
                                <textarea id="auditDashDetail" name="dashDetail" rows="5" minlength="20" maxlength="2000" required disabled></textarea>
                            </div>
                        </section>

                        <section class="request-panel" data-request="assistant" hidden>
                            <p class="request-panel-title">Questions, documents et réponses</p>
                            <div class="form-field">
                                <label for="auditAiDocs">Sur quels documents s’appuie-t-il&nbsp;? *</label>
                                <input type="text" id="auditAiDocs" name="aiDocs" maxlength="200" required disabled placeholder="Ex. procédures, devis, notices, mails types">
                            </div>
                            <div class="form-field">
                                <label for="auditAiAudience">À qui répond-il&nbsp;? *</label>
                                <select id="auditAiAudience" name="aiAudience" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="equipe">À l’équipe</option>
                                    <option value="clients">Aux clients</option>
                                    <option value="les-deux">Aux deux</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditAiChannel">Où doit-il répondre&nbsp;? *</label>
                                <select id="auditAiChannel" name="aiChannel" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="outil">Dans un outil interne</option>
                                    <option value="email">Par e-mail</option>
                                    <option value="site">Sur le site</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditAiLimit">Que ne doit-il pas faire sans validation&nbsp;? *</label>
                                <select id="auditAiLimit" name="aiLimit" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="envoyer">Écrire au client</option>
                                    <option value="modifier">Modifier un dossier</option>
                                    <option value="sensible">Tout ce qui engage l’entreprise</option>
                                    <option value="aucune">Pas de limite particulière</option>
                                </select>
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditAiDetail">Donnez un exemple de question qu’on lui poserait *</label>
                                <textarea id="auditAiDetail" name="aiDetail" rows="5" minlength="20" maxlength="2000" required disabled></textarea>
                            </div>
                        </section>

                        <section class="request-panel" data-request="logiciel" hidden>
                            <p class="request-panel-title">Application adaptée à votre façon de travailler</p>
                            <div class="form-field">
                                <label for="auditAppTask">Quelle tâche du quotidien doit-elle remplacer&nbsp;? *</label>
                                <input type="text" id="auditAppTask" name="appTask" maxlength="200" required disabled placeholder="Ex. suivre les commandes, planifier les tournées">
                            </div>
                            <div class="form-field">
                                <label for="auditAppUsers">Combien de personnes l’utiliseront&nbsp;? *</label>
                                <select id="auditAppUsers" name="appUsers" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="1-5">1 à 5</option>
                                    <option value="6-20">6 à 20</option>
                                    <option value="20+">Plus de 20</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditAppDevice">Sur quel écran&nbsp;? *</label>
                                <select id="auditAppDevice" name="appDevice" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="ordinateur">Ordinateur</option>
                                    <option value="telephone">Téléphone</option>
                                    <option value="les-deux">Les deux</option>
                                </select>
                            </div>
                            <div class="form-field">
                                <label for="auditAppReplace">Remplace-t-elle un outil déjà en place&nbsp;? *</label>
                                <select id="auditAppReplace" name="appReplace" required disabled>
                                    <option value="">Sélectionnez</option>
                                    <option value="non">Non, c’est nouveau</option>
                                    <option value="excel">Oui, un tableau</option>
                                    <option value="logiciel">Oui, un logiciel</option>
                                </select>
                            </div>
                            <div class="form-field form-field--full">
                                <label for="auditAppDetail">Décrivez le parcours, de la première action jusqu’au résultat *</label>
                                <textarea id="auditAppDetail" name="appDetail" rows="5" minlength="20" maxlength="2000" required disabled></textarea>
                            </div>
                        </section>

                        <section class="request-panel" data-request="autre" hidden>
                            <p class="request-panel-title">Autre question</p>
                            <div class="form-field form-field--full">
                                <label for="auditOtherDetail">Votre message *</label>
                                <textarea id="auditOtherDetail" name="otherDetail" rows="7" minlength="20" maxlength="3000" required disabled></textarea>
                            </div>
                        </section>

                        <label class="consent-row">
                            <input type="checkbox" name="consent" required>
                            <span>J’accepte que GDR-Innovation utilise ces informations pour étudier ma demande et me recontacter. *</span>
                        </label>
                        <p class="privacy-note">Vos informations sont uniquement transmises à GDR-Innovation pour le traitement de cette demande.</p>
                        <p class="form-status" id="auditFormStatus" role="status" aria-live="polite"></p>
                        <button type="submit" class="btn btn-primary btn-large">Envoyer ma demande</button>
                    </form>
                </div>
            </div>
        </div>
    </section>
</main>

<?php require_once '../includes/footer.php'; ?>
