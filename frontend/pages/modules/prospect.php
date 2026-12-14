<?php
/**
 * Point d'entrée Prospect — recherche d'entreprises.
 */

require_once '../../config/config.php';
require_once '../../auth/session.php';
require_once '../../includes/functions.php';
require_once '../../includes/jwt-helper.php';
require_once '../../includes/entity-console-nav.php';

if (!hasRole(ROLE_ADMIN_GDRI) && !hasRole(ROLE_ADMIN_ENTITY) && !hasRole(ROLE_USER_ENTITY)) {
    redirect(url('pages/dashboard.php'));
}

$_SESSION['gdri_workspace_mode'] = 'user';

$page_title = 'Relation';
$assetBase = '/modules/prospect/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');

$naturesPath = __DIR__ . '/../../../modules/prospect/backend/data/natures-juridiques.json';
$natures = is_file($naturesPath) ? json_decode((string) file_get_contents($naturesPath), true) : [];
if (!is_array($natures)) {
    $natures = [];
}
$depRegionPath = __DIR__ . '/../../../modules/prospect/backend/data/departement-region.json';
$departementRegion = is_file($depRegionPath) ? json_decode((string) file_get_contents($depRegionPath), true) : [];
if (!is_array($departementRegion)) {
    $departementRegion = [];
}
uasort($natures, function ($left, $right) {
    return strcasecmp(trim((string) $left), trim((string) $right));
});

$prospectEffectifs = [
    'NN' => 'Non employeur',
    '00' => '0 salarié',
    '01' => '1 ou 2',
    '02' => '3 à 5',
    '03' => '6 à 9',
    '11' => '10 à 19',
    '12' => '20 à 49',
    '21' => '50 à 99',
    '22' => '100 à 199',
    '31' => '200 à 249',
    '32' => '250 à 499',
    '41' => '500 à 999',
    '42' => '1 000 à 1 999',
    '51' => '2 000 à 4 999',
    '52' => '5 000 à 9 999',
    '53' => '10 000 et plus',
];
$prospectSections = [
    'A' => 'Agriculture',
    'B' => 'Industries extractives',
    'C' => 'Industrie',
    'D' => 'Électricité et gaz',
    'E' => 'Eau et déchets',
    'F' => 'Construction',
    'G' => 'Commerce et réparation',
    'H' => 'Transports',
    'I' => 'Hébergement et restauration',
    'J' => 'Information et communication',
    'K' => 'Finance et assurance',
    'L' => 'Immobilier',
    'M' => 'Activités spécialisées',
    'N' => 'Services administratifs',
    'O' => 'Administration publique',
    'P' => 'Enseignement',
    'Q' => 'Santé et action sociale',
    'R' => 'Arts et spectacles',
    'S' => 'Autres services',
    'T' => 'Ménages employeurs',
    'U' => 'Activités extra-territoriales',
];
$prospectRegions = [
    '11' => 'Île-de-France',
    '24' => 'Centre-Val de Loire',
    '27' => 'Bourgogne-Franche-Comté',
    '28' => 'Normandie',
    '32' => 'Hauts-de-France',
    '44' => 'Grand Est',
    '52' => 'Pays de la Loire',
    '53' => 'Bretagne',
    '75' => 'Nouvelle-Aquitaine',
    '76' => 'Occitanie',
    '84' => 'Auvergne-Rhône-Alpes',
    '93' => 'Provence-Alpes-Côte d\'Azur',
    '94' => 'Corse',
    '01' => 'Guadeloupe',
    '02' => 'Martinique',
    '03' => 'Guyane',
    '04' => 'La Réunion',
    '06' => 'Mayotte',
];
$prospectFlags = [
    'est_association' => 'Association',
    'est_entrepreneur_individuel' => 'Entrepreneur individuel',
    'est_collectivite_territoriale' => 'Collectivité territoriale',
    'est_administration' => 'Administration',
    'est_ess' => 'Économie sociale et solidaire',
    'est_societe_mission' => 'Société à mission',
    'est_siae' => 'Insertion par l\'activité (SIAE)',
    'est_organisme_formation' => 'Organisme de formation',
    'est_qualiopi' => 'Qualiopi',
    'est_rge' => 'RGE',
    'est_bio' => 'Agriculture bio',
    'est_alim_confiance' => 'Alim\'Confiance',
    'est_finess' => 'Sanitaire et social (FINESS)',
    'est_uai' => 'Établissement scolaire (UAI)',
    'est_entrepreneur_spectacle' => 'Entrepreneur du spectacle',
    'est_patrimoine_vivant' => 'Patrimoine vivant',
    'est_achats_responsables' => 'Achats responsables',
    'egapro_renseignee' => 'Index égalité professionnelle',
    'convention_collective_renseignee' => 'Convention collective renseignée',
];

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'Relation',
    'Un numéro de devis, de commande ou de dossier retrouve les échanges, le client, le fournisseur et les pièces DocHub.'
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/prospect.css?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/css/prospect.css') ?>">

<div class="prospect-app">
    <p id="relation-toast" class="relation-toast" hidden role="status"></p>
    <div id="relation-incoming" class="prospect-modal" hidden>
        <div class="prospect-modal__backdrop" data-incoming-close></div>
        <div class="prospect-modal__dialog" role="dialog" aria-labelledby="relation-incoming-title">
            <div class="prospect-modal__header">
                <h2 id="relation-incoming-title">Appel entrant détecté</h2>
                <button type="button" class="btn btn-outline btn-sm" data-incoming-close>Fermer</button>
            </div>
            <div class="prospect-modal__body">
                <p id="relation-incoming-who"></p>
                <p id="relation-incoming-detail" class="prospect-hint"></p>
                <p class="prospect-modal__actions">
                    <button type="button" class="btn btn-primary btn-sm" id="relation-incoming-open" hidden>Ouvrir dans un nouvel onglet</button>
                    <button type="button" class="btn btn-primary btn-sm" id="relation-incoming-create" hidden>Créer un contact</button>
                </p>
            </div>
        </div>
    </div>
    <nav class="relation-nav" aria-label="Relation">
        <button type="button" class="relation-nav__btn is-active" data-relation="prospect">Accueil</button>
        <button type="button" class="relation-nav__btn" data-relation="appels">Appels</button>
        <button type="button" class="relation-nav__btn" data-relation="suivi">Suivi</button>
        <button type="button" class="relation-nav__btn" data-relation="chaine">Dossier</button>
        <button type="button" class="relation-nav__btn" data-relation="offre">Offre</button>
        <button type="button" class="relation-nav__btn" data-relation="note">Note</button>
        <a class="relation-nav__btn" href="relation-appel.php">Téléphone</a>
        <a class="relation-nav__btn" href="relation-apk.php">Télécharger l'app</a>
    </nav>
    <section id="relation-appels" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2>Appels du téléphone</h2>
            <button type="button" class="btn btn-outline btn-sm" id="relation-appels-refresh">Actualiser</button>
        </div>
        <p class="prospect-hint">L'appel en cours et les derniers numéros remontent ici. Un numéro déjà dans le téléphone arrive avec son prénom et son nom.</p>
        <div id="relation-appels-list"><p class="prospect-hint">Choisissez Appels pour charger l'historique.</p></div>
    </section>
    <section id="relation-chaine" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2>Dossier</h2>
        </div>
        <p class="prospect-hint">Tapez un numéro. GDRI, client, fournisseur et DocHub filtrent la chaîne. Le tri est temporel ou par acteur. Le résumé ouvre le document.</p>
        <form id="relation-chaine-form" class="relation-suivi-search" autocomplete="off">
            <label class="prospect-client-wide">Numéro
                <input id="relation-chaine-q" type="search" placeholder="Devis, commande, réf. client, facture, dossier">
            </label>
            <button type="submit" class="btn btn-primary">Retrouver</button>
        </form>
        <div id="relation-chaine-result"><p class="prospect-hint">La chaîne s'affiche ici.</p></div>
    </section>
    <section id="relation-suivi" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2>Suivi de projet</h2>
        </div>
        <p class="prospect-hint">Un devis en cours ou un mail client sans réponse est affiché en premier. Les dossiers clôturés suivent, du plus récent au plus ancien.</p>
        <form id="relation-suivi-form" class="relation-suivi-search" autocomplete="off">
            <label class="prospect-client-wide">Mot-clé ou référence
                <input id="relation-suivi-q" type="search" placeholder="Nom, référence de dossier, numéro de devis">
            </label>
        </form>
        <div id="relation-suivi-scope" class="relation-suivi-scope" hidden></div>
        <div id="relation-suivi-priorites" class="relation-suivi-priorites" hidden></div>
        <div class="relation-suivi-tabs" role="tablist" aria-label="Catégories du suivi">
            <button type="button" data-suivi-tab="dossiers" role="tab" aria-selected="true">Dossiers</button>
            <button type="button" data-suivi-tab="devis" role="tab" aria-selected="false">Devis</button>
            <button type="button" data-suivi-tab="contacts" role="tab" aria-selected="false">Contacts effectués</button>
        </div>
        <div id="relation-suivi-list"><p class="prospect-hint">Choisissez Suivi pour charger les dossiers.</p></div>
    </section>
    <section id="relation-offre" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2>Offres</h2>
            <button type="button" class="btn btn-outline btn-sm" id="relation-offre-refresh">Actualiser</button>
        </div>
        <form id="relation-offre-form" class="prospect-client-form">
            <p class="prospect-hint prospect-client-wide">Manuel : vous écrivez le message. Un modèle part avec sa mise en page. Le numéro de téléphone propose l'appel sur l'application.</p>
            <label>Modèle
                <select name="templateId">
                    <option value="">Manuel</option>
                </select>
            </label>
            <label>Objet
                <input name="sujet" maxlength="200" required>
            </label>
            <div class="prospect-client-wide" data-manual-mail>
                <div class="prospect-editor-bar">
                    <button type="button" data-mail-cmd="bold" aria-label="Gras" title="Gras"></button>
                    <button type="button" data-mail-cmd="italic" aria-label="Italique" title="Italique"></button>
                    <button type="button" data-mail-cmd="underline" aria-label="Souligné" title="Souligné"></button>
                    <button type="button" data-mail-cmd="insertUnorderedList" aria-label="Liste" title="Liste"></button>
                    <button type="button" data-mail-cmd="createLink" aria-label="Lien" title="Lien"></button>
                </div>
                <div class="prospect-editor-sheet" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Écrivez l'offre. La signature est ajoutée à l'envoi."></div>
            </div>
            <div class="prospect-client-wide">
                <label>Pièces jointes
                    <input type="file" data-mail-files-input multiple>
                </label>
                <ul class="prospect-mail-files" data-mail-files></ul>
            </div>
            <div class="prospect-client-wide prospect-top-actions">
                <button type="button" class="btn btn-outline btn-sm" id="relation-offre-clients">Tous les clients</button>
                <button type="button" class="btn btn-outline btn-sm" id="relation-offre-all">Tous les e-mails</button>
                <button type="button" class="btn btn-outline btn-sm" id="relation-offre-none">Aucun</button>
            </div>
            <div id="relation-offre-people" class="prospect-client-wide"></div>
            <p id="relation-offre-status" class="prospect-hint prospect-client-wide"></p>
            <div class="prospect-client-wide">
                <button type="submit" class="btn btn-primary">Envoyer l'offre</button>
            </div>
        </form>
        <div id="relation-offre-list"><p class="prospect-hint">Chargement…</p></div>
    </section>
    <section id="relation-note" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2>Notes</h2>
            <button type="button" class="btn btn-outline btn-sm" id="relation-note-refresh">Actualiser</button>
        </div>
        <p class="prospect-hint">Notez un échange avec un interlocuteur.</p>
        <form id="relation-note-form" class="prospect-client-form">
            <label>Entreprise
                <select name="ficheId" required>
                    <option value="">Choisir une entreprise</option>
                </select>
            </label>
            <label>Interlocuteur
                <select name="contactId" required>
                    <option value="">Choisir un interlocuteur</option>
                </select>
            </label>
            <label class="prospect-client-wide">Échange
                <textarea name="detail" rows="5" maxlength="4000" required placeholder="Ce qui a été dit, demandé ou convenu."></textarea>
            </label>
            <label>Associer
                <select name="lienKind">
                    <option value="">Aucun numéro</option>
                    <option value="demande">Demande de prix</option>
                    <option value="devis">Devis GDRI</option>
                    <option value="commande">Commande GDRI</option>
                    <option value="refClient">Commande client</option>
                    <option value="frs">Commande fournisseur</option>
                    <option value="facture">Facture</option>
                    <option value="dochub">Dossier DocHub</option>
                </select>
            </label>
            <label>Numéro
                <input name="lienNumero" maxlength="80" placeholder="XX, YY, ZZ…">
            </label>
            <p id="relation-note-status" class="prospect-hint prospect-client-wide"></p>
            <div class="prospect-client-wide">
                <button type="submit" class="btn btn-primary">Enregistrer la note</button>
            </div>
        </form>
        <div id="relation-note-list"><p class="prospect-hint">Chargement…</p></div>
    </section>
    <section id="prospect-fiches" class="prospect-home">
        <div class="prospect-top">
            <h2>Clients, fournisseurs et prospects</h2>
            <div class="prospect-top-actions">
                <button type="button" class="btn btn-outline" id="prospect-create-contact" data-contact-create>Créer un contact</button>
                <button type="button" class="btn btn-primary" id="prospect-open-search">Chercher prospect</button>
            </div>
        </div>
        <form id="prospect-list-filter" class="prospect-filters" autocomplete="off">
            <select id="prospect-filter-type" aria-label="Type">
                <option value="">Tous les types</option>
                <option value="client">Clients</option>
                <option value="fournisseur">Fournisseurs</option>
                <option value="prospect">Prospects</option>
            </select>
            <input id="prospect-filter-q" placeholder="Nom, SIREN, activité ou étiquette" aria-label="Nom, SIREN, activité ou étiquette">
            <input id="prospect-filter-ville" placeholder="Ville" aria-label="Ville">
            <input id="prospect-filter-cp" placeholder="Code postal" aria-label="Code postal" inputmode="numeric" maxlength="5">
            <select id="prospect-filter-statut" aria-label="État">
                <option value="">Tous les états</option>
                <option value="none">Sans état</option>
                <optgroup label="Prospect">
                    <option value="interesse">Intéressé</option>
                    <option value="pas_interesse">Pas intéressé</option>
                    <option value="incertain">Incertain</option>
                </optgroup>
                <optgroup label="Client">
                    <option value="actif">Actif</option>
                    <option value="a_suivre">À suivre</option>
                    <option value="inactif">Inactif</option>
                </optgroup>
                <optgroup label="Fournisseur">
                    <option value="reference">Référencé</option>
                    <option value="a_consulter">À consulter</option>
                    <option value="inactif">Inactif</option>
                </optgroup>
            </select>
            <select id="prospect-filter-action" aria-label="Action">
                <option value="">Toutes les actions</option>
                <option value="none">Sans action</option>
                <optgroup label="Prospect">
                    <option value="a_relancer">À relancer</option>
                    <option value="attente_retour">En attente de retour</option>
                    <option value="perdu">Perdu</option>
                </optgroup>
                <optgroup label="Client">
                    <option value="attente_ref">En attente de réf pour le client</option>
                    <option value="attente_retour">En attente de retour</option>
                    <option value="perdu">Perdu</option>
                </optgroup>
                <optgroup label="Fournisseur">
                    <option value="attente_tarif">En attente de tarif</option>
                    <option value="attente_delai">En attente de délai</option>
                    <option value="arrete">Ne fournit plus</option>
                </optgroup>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="prospect-filter-clear">Effacer</button>
        </form>
        <div class="relation-pill-bar" id="prospect-list-pills">
            <input id="prospect-pill-label" data-pill-label maxlength="40" placeholder="Nouvelle étiquette, ex. Archivé, VIP" aria-label="Nouvelle étiquette">
            <button type="button" class="btn btn-primary btn-sm" id="prospect-pill-apply">Créer et poser</button>
            <span class="prospect-hint">Les pastilles restent des repères (Archivé, VIP). Les numéros de devis, de commande et de dossier se relient dans Dossier.</span>
        </div>
        <div class="prospect-table-wrap">
            <table class="prospect-table">
                <thead>
                    <tr>
                        <th></th>
                        <th>Entreprise</th>
                        <th>Étiquettes</th>
                        <th>Type</th>
                        <th>Ville</th>
                        <th>Activité</th>
                        <th>État</th>
                        <th>Action</th>
                        <th>Dernier contact</th>
                    </tr>
                </thead>
                <tbody id="prospect-fiches-list"></tbody>
            </table>
        </div>
    </section>

    <section id="relation-fiche" class="relation-journal" hidden>
        <div class="prospect-top">
            <h2 id="relation-fiche-title">Fiche</h2>
            <button type="button" class="btn btn-outline" id="relation-fiche-back">Retour à la liste</button>
        </div>
        <p id="relation-fiche-call" class="prospect-hint" role="status"></p>
        <div id="relation-fiche-body"></div>
    </section>

    <section id="prospect-client" class="prospect-client" hidden>
        <div class="prospect-top">
            <h2 id="prospect-client-title">Page client</h2>
            <button type="button" class="btn btn-outline" id="prospect-client-back">Retour à la liste</button>
        </div>
        <p id="prospect-client-meta" class="prospect-sub"></p>
        <form id="prospect-client-form" class="prospect-client-form">
            <label>Contact
                <select name="contactId" required>
                    <option value="">Choisir un contact</option>
                </select>
            </label>
            <label>Modèle
                <select name="templateId">
                    <option value="">Manuel</option>
                </select>
            </label>
            <label class="prospect-client-wide">Objet
                <input name="sujet" maxlength="200" required>
            </label>
            <div class="prospect-client-wide" data-manual-mail>
                <div class="prospect-editor-bar">
                    <button type="button" data-mail-cmd="bold" aria-label="Gras" title="Gras"></button>
                    <button type="button" data-mail-cmd="italic" aria-label="Italique" title="Italique"></button>
                    <button type="button" data-mail-cmd="underline" aria-label="Souligné" title="Souligné"></button>
                    <button type="button" data-mail-cmd="insertUnorderedList" aria-label="Liste" title="Liste"></button>
                    <button type="button" data-mail-cmd="createLink" aria-label="Lien" title="Lien"></button>
                </div>
                <div class="prospect-editor-sheet" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Écrivez le mail. La signature est ajoutée à l'envoi."></div>
            </div>
            <div class="prospect-client-wide">
                <label>Pièces jointes
                    <input type="file" data-mail-files-input multiple>
                </label>
                <ul class="prospect-mail-files" data-mail-files></ul>
            </div>
            <label class="prospect-client-wide" data-model-preview hidden>Aperçu
                <textarea name="apercu" rows="10" readonly></textarea>
            </label>
            <p class="prospect-hint prospect-client-wide" data-model-note hidden>Le modèle part avec sa mise en page. Vous pouvez encore joindre des fichiers.</p>
            <p id="prospect-client-status" class="prospect-hint prospect-client-wide"></p>
            <div class="prospect-client-wide">
                <button type="submit" class="btn btn-primary">Envoyer au client</button>
            </div>
        </form>
    </section>

    <section id="prospect-finder" class="prospect-finder" hidden>
    <div class="prospect-top">
        <h2>Recherche d'entreprises</h2>
        <button type="button" class="btn btn-outline" id="prospect-close-search">Retour à la liste</button>
    </div>
    <div class="prospect-layout">
    <form id="prospect-form" class="prospect-search" autocomplete="off">
        <div class="prospect-modes" role="tablist" aria-label="Type de recherche">
            <button type="button" class="prospect-mode is-active" id="prospect-mode-quick" role="tab" aria-selected="true" aria-controls="prospect-advanced">Recherche rapide</button>
            <button type="button" class="prospect-mode" id="prospect-mode-advanced" role="tab" aria-selected="false" aria-controls="prospect-advanced">Recherche avancée</button>
        </div>
        <section class="prospect-block">
            <div class="prospect-grid">
                <div class="prospect-field prospect-span-2">
                    <label for="prospect-q">Nom, ville ou mot-clé</label>
                    <input id="prospect-q" type="search" data-prospect="q" placeholder="Ex. boulangerie, menuiserie Dupont" autocomplete="off">
                </div>
                <div class="prospect-field">
                    <label for="prospect-cp">Code postal</label>
                    <input id="prospect-cp" data-prospect="code_postal" inputmode="numeric" maxlength="5" placeholder="75011">
                </div>
                <div class="prospect-field">
                    <label for="prospect-dep">Département</label>
                    <input id="prospect-dep" data-prospect="departement" maxlength="3" placeholder="72" autocomplete="off">
                </div>
                <div class="prospect-field">
                    <label for="prospect-naf">Code NAF</label>
                    <div class="prospect-naf">
                        <input id="prospect-naf" data-prospect="activite" maxlength="800" placeholder="10.71C ou boulangerie" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="prospect-naf-list">
                        <div id="prospect-naf-list" class="prospect-naf-list" role="listbox" hidden></div>
                    </div>
                    <p id="prospect-naf-hint" class="prospect-hint" hidden></p>
                </div>
                <div class="prospect-field">
                    <label for="prospect-etat">Statut</label>
                    <select id="prospect-etat" data-prospect="etat">
                        <option value="A" selected>Actives</option>
                        <option value="all">Toutes</option>
                        <option value="C">Cessées</option>
                    </select>
                </div>
                <div class="prospect-field">
                    <label for="prospect-source">Source</label>
                    <select id="prospect-source">
                        <option value="sirene">Sirene — Recherche d'entreprises</option>
                    </select>
                </div>
            </div>
        </section>

        <div id="prospect-advanced" class="prospect-drops" hidden>
            <details class="prospect-drop">
                <summary><span>Taille et finances</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <input type="hidden" id="prospect-effectif" data-prospect="tranche_effectif_salarie" value="">
                    <div class="prospect-field">
                        <span class="prospect-field-label">Effectif</span>
                        <div class="prospect-effectif-grid">
                            <?php foreach ($prospectEffectifs as $code => $label): ?>
                            <label class="prospect-chip">
                                <input type="checkbox" data-effectif="<?= htmlspecialchars($code) ?>">
                                <span><?= htmlspecialchars($label) ?></span>
                            </label>
                            <?php endforeach; ?>
                        </div>
                    </div>
                    <div class="prospect-grid">
                        <div class="prospect-field">
                            <label for="prospect-categorie">Catégorie</label>
                            <select id="prospect-categorie" data-prospect="categorie_entreprise">
                                <option value="">Toutes</option>
                                <option value="PME">PME</option>
                                <option value="ETI">ETI</option>
                                <option value="GE">Grande entreprise</option>
                            </select>
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-ca-min">CA minimum (€)</label>
                            <input id="prospect-ca-min" data-prospect="ca_min" inputmode="numeric" placeholder="100000">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-ca-max">CA maximum (€)</label>
                            <input id="prospect-ca-max" data-prospect="ca_max" inputmode="numeric" placeholder="2000000">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-rn-min">Résultat net minimum (€)</label>
                            <input id="prospect-rn-min" data-prospect="resultat_net_min" inputmode="numeric">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-rn-max">Résultat net maximum (€)</label>
                            <input id="prospect-rn-max" data-prospect="resultat_net_max" inputmode="numeric">
                        </div>
                    </div>
                    <p class="prospect-hint">Le CA et le résultat viennent des comptes publiés. Une entreprise sans compte publié ne ressort pas si un montant est renseigné.</p>
                    <label class="prospect-check">
                        <input type="checkbox" data-prospect="sort_by_size">
                        Trier par nombre d'établissements
                    </label>
                </div>
            </details>

            <details class="prospect-drop">
                <summary><span>Lieu</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <div class="prospect-grid">
                        <div class="prospect-field">
                            <label for="prospect-region">Région</label>
                            <select id="prospect-region" data-prospect="region" autocomplete="off">
                                <option value="" selected>Toutes</option>
                                <?php foreach ($prospectRegions as $code => $label): ?>
                                <option value="<?= htmlspecialchars($code) ?>"><?= htmlspecialchars($label) ?></option>
                                <?php endforeach; ?>
                            </select>
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-commune">Code commune INSEE</label>
                            <input id="prospect-commune" data-prospect="code_commune" maxlength="5" placeholder="75111">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-epci">N° EPCI (SIREN)</label>
                            <input id="prospect-epci" data-prospect="epci" inputmode="numeric" maxlength="9" placeholder="200054781">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-collectivite">Code collectivité</label>
                            <input id="prospect-collectivite" data-prospect="code_collectivite_territoriale" maxlength="12" placeholder="75D">
                        </div>
                    </div>
                </div>
            </details>

            <details class="prospect-drop">
                <summary><span>Activité et forme</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <div class="prospect-grid">
                        <div class="prospect-field">
                            <label for="prospect-section">Secteur</label>
                            <select id="prospect-section" data-prospect="section_activite_principale">
                                <option value="">Tous</option>
                                <?php foreach ($prospectSections as $code => $label): ?>
                                <option value="<?= htmlspecialchars($code) ?>"><?= htmlspecialchars($label) ?></option>
                                <?php endforeach; ?>
                            </select>
                        </div>
                        <div class="prospect-field prospect-span-2">
                            <label for="prospect-nature">Forme juridique</label>
                            <select id="prospect-nature" data-prospect="nature_juridique">
                                <option value="">Toutes</option>
                                <?php foreach ($natures as $code => $label): ?>
                                <option value="<?= htmlspecialchars((string) $code) ?>"><?= htmlspecialchars(trim((string) $label)) ?></option>
                                <?php endforeach; ?>
                            </select>
                        </div>
                    </div>
                </div>
            </details>

            <details class="prospect-drop">
                <summary><span>Dirigeant</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <div class="prospect-grid">
                        <div class="prospect-field">
                            <label for="prospect-nom">Nom</label>
                            <input id="prospect-nom" data-prospect="nom_personne" autocomplete="off">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-prenoms">Prénoms</label>
                            <input id="prospect-prenoms" data-prospect="prenoms_personne" autocomplete="off">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-type-personne">Rôle</label>
                            <select id="prospect-type-personne" data-prospect="type_personne">
                                <option value="">Dirigeant ou élu</option>
                                <option value="dirigeant">Dirigeant</option>
                                <option value="elu">Élu</option>
                            </select>
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-naiss-min">Naissance à partir de</label>
                            <input id="prospect-naiss-min" data-prospect="date_naissance_personne_min" type="date">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-naiss-max">Naissance jusqu'au</label>
                            <input id="prospect-naiss-max" data-prospect="date_naissance_personne_max" type="date">
                        </div>
                    </div>
                </div>
            </details>

            <details class="prospect-drop">
                <summary><span>Identifiants</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <div class="prospect-grid">
                        <div class="prospect-field">
                            <label for="prospect-idcc">N° convention collective</label>
                            <input id="prospect-idcc" data-prospect="id_convention_collective" inputmode="numeric" maxlength="5" placeholder="0843">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-finess">N° FINESS</label>
                            <input id="prospect-finess" data-prospect="id_finess" inputmode="numeric" maxlength="9">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-rge">Identifiant RGE</label>
                            <input id="prospect-rge" data-prospect="id_rge" maxlength="40">
                        </div>
                        <div class="prospect-field">
                            <label for="prospect-uai">Identifiant UAI</label>
                            <input id="prospect-uai" data-prospect="id_uai" maxlength="20">
                        </div>
                    </div>
                </div>
            </details>

            <details class="prospect-drop">
                <summary><span>Labels</span><span class="prospect-drop-count" hidden></span></summary>
                <div class="prospect-drop-body">
                    <div class="prospect-flags">
                        <?php foreach ($prospectFlags as $key => $label): ?>
                        <label class="prospect-check">
                            <input type="checkbox" data-prospect="<?= htmlspecialchars($key) ?>">
                            <?= htmlspecialchars($label) ?>
                        </label>
                        <?php endforeach; ?>
                    </div>
                </div>
            </details>
        </div>

        <div class="prospect-actions">
            <button id="prospect-reset" class="btn btn-outline" type="button">Effacer les filtres</button>
            <button id="prospect-submit" class="btn btn-primary" type="submit">Rechercher</button>
        </div>
    </form>

    <aside id="prospect-assist" class="prospect-assist">
        <h2>Assistant</h2>
        <p class="prospect-hint">Décrivez qui vous cherchez. L'assistant remplit les critères, puis vous lancez la recherche.</p>
        <label class="prospect-field-label" for="prospect-besoin">Besoin</label>
        <textarea id="prospect-besoin" rows="7" maxlength="500" placeholder="Ex. boulangeries de plus de 10 000 salariés à Paris"></textarea>
        <button type="button" class="btn btn-primary" id="prospect-assist-go">Préremplir la recherche</button>
        <p id="prospect-assist-status" class="prospect-hint"></p>
    </aside>
    </div>

    <div id="prospect-status" class="prospect-status">Indiquez au moins un critère, puis lancez la recherche.</div>

    <section id="prospect-history" class="prospect-history" aria-label="Historique des recherches">
        <div class="prospect-history-head">
            <h2>Recherches</h2>
            <p>Les recherches non enregistrées sont effacées au bout de 24 h. Une recherche enregistrée est conservée.</p>
        </div>
        <div id="prospect-history-list" class="prospect-history-list"></div>
    </section>

    <div id="prospect-toolbar" class="prospect-toolbar" hidden>
        <label class="prospect-check">
            <input type="checkbox" id="prospect-check-page">
            Tout cocher
        </label>
        <button type="button" class="btn btn-outline btn-sm" id="prospect-uncheck">Tout décocher</button>
        <span id="prospect-selected-count"></span>
        <button type="button" class="btn btn-primary btn-sm" id="prospect-fiche-validate" disabled>Valider fiche prospect</button>
    </div>

    <div class="prospect-table-wrap">
        <table class="prospect-table">
            <thead>
                <tr>
                    <th class="prospect-pick">Valider</th>
                    <th>Entreprise</th>
                    <th>Activité</th>
                    <th>Adresse</th>
                    <th>Taille</th>
                    <th>Dirigeant</th>
                </tr>
            </thead>
            <tbody id="prospect-rows">
                <tr>
                    <td colspan="6"><div class="prospect-empty">Les résultats s'afficheront ici.</div></td>
                </tr>
            </tbody>
        </table>
    </div>

    <div id="prospect-pager" class="prospect-pager" hidden>
        <button type="button" class="btn btn-outline btn-sm" id="prospect-prev">Précédent</button>
        <span id="prospect-page-label"></span>
        <button type="button" class="btn btn-outline btn-sm" id="prospect-next">Suivant</button>
    </div>
    </section>

    <div id="prospect-contact-modal" class="prospect-modal" hidden>
        <div class="prospect-modal__backdrop" data-contact-close></div>
        <div class="prospect-modal__dialog" role="dialog" aria-labelledby="prospect-contact-title">
            <div class="prospect-modal__header">
                <strong id="prospect-contact-title">Ajouter un contact</strong>
                <button type="button" class="btn btn-outline btn-sm" data-contact-close>Fermer</button>
            </div>
            <form id="prospect-contact-form" class="prospect-modal__body">
                <input type="hidden" name="ficheId">
                <input type="hidden" name="contactId">
                <label id="prospect-contact-company" hidden>Entreprise
                    <select name="companyId">
                        <option value="">Choisir une entreprise</option>
                    </select>
                </label>
                <label>Prénom<input name="prenom" maxlength="80"></label>
                <label>Nom<input name="nom" maxlength="120"></label>
                <label>Service
                    <select name="service">
                        <option value="dirigeant">Direction</option>
                        <option value="rh">RH</option>
                        <option value="acheteur">Achats</option>
                        <option value="autre">Autre</option>
                    </select>
                </label>
                <label>Fonction<input name="fonction" maxlength="120"></label>
                <label>E-mail<input name="email" type="email" maxlength="160"></label>
                <label>Téléphone
                    <input name="telephone" maxlength="30">
                    <button type="button" class="btn btn-outline btn-sm" id="prospect-contact-from-call">Depuis un appel</button>
                    <button type="button" class="btn btn-outline btn-sm" id="prospect-contact-call" hidden>Appeler</button>
                </label>
                <div id="prospect-contact-calls" hidden></div>
                <p id="prospect-contact-status" class="prospect-hint is-error"></p>
                <div class="prospect-modal__actions">
                    <button type="submit" class="btn btn-primary btn-sm">Enregistrer</button>
                    <button type="button" class="btn btn-outline btn-sm" data-contact-close>Annuler</button>
                </div>
            </form>
        </div>
    </div>

    <div id="prospect-rdv-modal" class="prospect-modal" hidden>
        <div class="prospect-modal__backdrop" data-rdv-close></div>
        <div class="prospect-modal__dialog" role="dialog" aria-labelledby="prospect-rdv-title">
            <div class="prospect-modal__header">
                <strong id="prospect-rdv-title">Ajouter un RDV/contact</strong>
                <button type="button" class="btn btn-outline btn-sm" data-rdv-close>Fermer</button>
            </div>
            <form id="prospect-rdv-form" class="prospect-modal__body" data-suivi-form="">
                <input type="hidden" name="contactId">
                <label id="prospect-rdv-pick">Contact
                    <select name="contactPick">
                        <option value="">Choisir un contact</option>
                    </select>
                </label>
                <p id="prospect-rdv-who-line" class="prospect-hint">Contact : <strong id="prospect-rdv-who"></strong></p>
                <label>Canal
                    <select name="canal">
                        <option value="mail">Mail</option>
                        <option value="tel">Téléphone</option>
                        <option value="note">Note</option>
                    </select>
                </label>
                <label class="prospect-mail-box">Modèle
                    <select name="templateId">
                        <option value="">Manuel</option>
                    </select>
                </label>
                <label class="prospect-mail-box">Objet
                    <input name="sujet" maxlength="200">
                </label>
                <div class="prospect-mail-box" id="prospect-mail-write">
                    <div class="prospect-editor-bar" id="prospect-mail-tools">
                        <button type="button" data-mail-cmd="bold" aria-label="Gras" title="Gras"></button>
                        <button type="button" data-mail-cmd="italic" aria-label="Italique" title="Italique"></button>
                        <button type="button" data-mail-cmd="underline" aria-label="Souligné" title="Souligné"></button>
                        <button type="button" data-mail-cmd="insertUnorderedList" aria-label="Liste" title="Liste"></button>
                        <button type="button" data-mail-cmd="createLink" aria-label="Lien" title="Lien"></button>
                    </div>
                    <div id="prospect-mail-editor" class="prospect-editor-sheet" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Écrivez le message. La signature est ajoutée à l'envoi."></div>
                    <textarea name="corps" hidden></textarea>
                </div>
                <p id="prospect-mail-model" class="prospect-hint prospect-mail-box" hidden>Ce modèle part avec sa mise en page. Vous pouvez encore joindre des fichiers.</p>
                <label class="prospect-mail-box">Pièces jointes
                    <input id="prospect-mail-files" type="file" multiple>
                </label>
                <ul id="prospect-mail-files-list" class="prospect-mail-files"></ul>
                <input type="hidden" name="texteModele">
                <label class="prospect-resume">Résumé<textarea name="resume" rows="4" maxlength="2000"></textarea></label>
                <label><span data-state-label>État du prospect</span>
                    <select name="statut">
                        <option value="">—</option>
                        <option value="interesse">Intéressé</option>
                        <option value="pas_interesse">Pas intéressé</option>
                        <option value="incertain">Incertain</option>
                    </select>
                </label>
                <label>Action
                    <select name="action">
                        <option value="">Action à entreprendre</option>
                        <option value="attente_ref">En attente de réf pour le client</option>
                        <option value="attente_retour">En attente retour pour le client</option>
                        <option value="perdu">Client perdu</option>
                    </select>
                </label>
                <label class="prospect-relance" hidden>Me relancer dans
                    <input name="relanceJours" type="number" min="1" max="90" value="7"> jours
                </label>
                <p id="prospect-rdv-status" class="prospect-hint is-error"></p>
                <div class="prospect-modal__actions">
                    <button type="submit" class="btn btn-primary btn-sm">Envoyer et enregistrer</button>
                    <button type="button" class="btn btn-outline btn-sm" data-rdv-close>Annuler</button>
                </div>
            </form>
        </div>
    </div>
</div>

<script>
window.PROSPECT_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>,
    departementRegion: <?= json_encode($departementRegion, JSON_UNESCAPED_UNICODE) ?>,
    pmUrl: <?= json_encode(url('pages/modules/pm.php'), JSON_UNESCAPED_UNICODE) ?>,
    gderpiUrl: <?= json_encode(url('pages/modules/gderpi.php'), JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-api.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-api.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-app.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-app.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-assist.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-assist.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-history.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-history.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-liloo.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-liloo.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-fiches.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-fiches.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-contact-modal.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-contact-modal.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-suivi.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-suivi.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-client.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-client.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-journal.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-journal.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-appels.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-appels.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-chaine.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-chaine.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-suivi.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-suivi.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/relation-live.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/prospect/frontend/assets/js/relation-live.js') ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
