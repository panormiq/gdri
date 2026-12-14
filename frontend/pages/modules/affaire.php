<?php
/**
 * Point d'entrée Affaire — dossiers multi-métiers.
 * Doc-Hub v1 n'est pas utilisé par cette page.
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

$page_title = 'Affaire';
$assetBase = '/modules/affaire/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');

ob_start();
?>
<button type="button" class="btn btn-outline" id="btn-parametres">Paramètres</button>
<button type="button" class="btn btn-primary" id="btn-new-dossier">Nouveau dossier</button>
<?php
$affaireActions = ob_get_clean();

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'Affaire',
    'Agent immobilier — le bien est le client du dossier. Ses contacts sont les propriétaires.',
    ['actions' => $affaireActions]
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/affaire.css?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/css/affaire.css') ?>">

<div class="affaire-app">
    <div id="view-list">
        <div id="dossier-list" class="affaire-list">Chargement…</div>
    </div>

    <div id="view-detail" class="is-hidden">
        <div class="affaire-top">
            <button type="button" class="btn btn-outline btn-sm" id="btn-back">← Dossiers</button>
            <div>
                <h2 id="detail-title"></h2>
                <p id="detail-meta" class="affaire-hint"></p>
            </div>
        </div>

        <nav class="affaire-tabs affaire-views" aria-label="Vues du bien">
            <button type="button" class="affaire-tab is-on" data-affaire-view="bien">Bien</button>
            <button type="button" class="affaire-tab" data-affaire-view="pieces">Pièces</button>
            <button type="button" class="affaire-tab" data-affaire-view="relations">Relations</button>
        </nav>

        <div id="pane-bien">
        <section class="affaire-parcours" aria-label="Parcours du bien">
            <div class="affaire-parcours-main">
                <p class="affaire-parcours-kicker">Étape en cours</p>
                <h2 id="bien-etape-title"></h2>
                <h3>Action en cours</h3>
                <div id="bien-actions"></div>
                <h3>Autres actions</h3>
                <div id="bien-actions-plus"></div>
            </div>
            <ol id="bien-etapes" class="affaire-rail"></ol>
        </section>
        <p id="bien-notice" class="affaire-result is-hidden"></p>
        <section class="affaire-hero">
            <div class="affaire-carousel" id="bien-carousel">
                <div class="affaire-carousel-stage">
                    <button type="button" class="affaire-carousel-nav" id="bien-photo-prev" aria-label="Photo précédente">‹</button>
                    <img id="bien-photo" alt="Photo du bien">
                    <p id="bien-photo-empty" class="affaire-photo-empty is-hidden">Aucune photo pour ce bien.</p>
                    <button type="button" class="affaire-carousel-nav" id="bien-photo-next" aria-label="Photo suivante">›</button>
                </div>
                <div class="affaire-carousel-foot">
                    <div id="bien-thumbs" class="affaire-thumbs"></div>
                    <span id="bien-photo-count" class="affaire-hint"></span>
                </div>
            </div>
            <article id="bien-fiche" class="affaire-fiche">
                <p id="bien-show-type" class="affaire-fiche-type"></p>
                <h3 id="bien-show-title"></h3>
                <p id="bien-show-address"></p>
                <div class="affaire-fiche-stat">
                    <span>Superficie</span>
                    <strong id="bien-show-surface">—</strong>
                </div>
            </article>
        </section>
        <section class="affaire-section">
            <div class="affaire-contacts">
                <div class="affaire-contacts-head">
                    <p class="affaire-label">Contacts</p>
                    <button type="button" class="btn btn-outline btn-sm" id="btn-owner">+ Contact</button>
                </div>
                <div class="affaire-table-wrap">
                    <table class="affaire-table">
                        <thead>
                            <tr>
                                <th></th>
                                <th>Nom</th>
                                <th>Service</th>
                                <th>Fonction</th>
                                <th>Email</th>
                                <th>Tél.</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="fiche-contacts-body"></tbody>
                    </table>
                </div>
            </div>
        </section>
        </div>

        <div id="pane-pieces" class="is-hidden">
        <section class="affaire-section">
            <div class="affaire-section-head">
                <h3>Pièces du bien</h3>
                <button type="button" class="btn btn-primary btn-sm" id="btn-add-piece">Ajouter une pièce au bien</button>
            </div>
            <ul id="piece-bien" class="affaire-files"></ul>
        </section>

        <section class="affaire-section">
            <h3>Types de dossier</h3>
            <p class="affaire-hint">Qui voit quoi. Chaque pièce est enregistrée une fois. La coupe est la part envoyée à ce public. Le bon de visite et la pièce d'identité du visiteur restent sur sa fiche.</p>
            <div id="coupes" class="affaire-coupes"></div>
        </section>
        </div>

        <div id="pane-relations" class="is-hidden">
        <section class="affaire-section">
            <h3>Échanges</h3>
            <div id="echanges" class="affaire-echanges"></div>
        </section>

        <section class="affaire-section">
            <h3>Après l'appel</h3>
            <p class="affaire-hint">Le visiteur envoie un texto avec ses coordonnées. La fiche se crée depuis ce texto et le numéro. Envoyer le dossier prépare la coupe : client classique, investisseur ou notaire. Le mail et le SMS seront branchés ensuite.</p>
            <form id="form-visiteur" class="affaire-form">
                <input type="tel" id="vis-phone" class="form-control" placeholder="Numéro de l'appel">
                <select id="vis-profil" class="form-control">
                    <option value="visiteur">Visiteur</option>
                    <option value="acheteur">Client classique</option>
                    <option value="investisseur">Investisseur</option>
                    <option value="notaire">Notaire</option>
                </select>
                <input type="text" id="vis-prenom" class="form-control" placeholder="Prénom (sinon lu dans le texto)">
                <input type="text" id="vis-nom" class="form-control" placeholder="Nom">
                <input type="email" id="vis-email" class="form-control" placeholder="Email">
                <textarea id="vis-texte" class="form-control" placeholder="Texto reçu"></textarea>
                <button type="button" class="btn btn-outline" id="btn-fiche">Créer la fiche</button>
                <button type="button" class="btn btn-primary" id="btn-envoyer">Envoyer le dossier</button>
            </form>
            <div id="envoi-result"></div>
            <div id="personnes"></div>
        </section>
        </div>
    </div>
    <p id="affaire-status" class="affaire-status" role="status"></p>
</div>

<div id="modal-bien" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-bien-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-bien aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-bien-title">Modifier la fiche</h2>
            <button type="button" class="affaire-modal-close" data-close-bien aria-label="Fermer">×</button>
        </header>
        <form id="form-bien" class="affaire-modal-form">
            <div class="affaire-field">
                <span class="affaire-label">Type de bien</span>
                <div id="bien-biens" class="affaire-segment" role="radiogroup" aria-label="Type de bien"></div>
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="bien-titre">Titre</label>
                    <input type="text" id="bien-titre" class="form-control" placeholder="Maison Martin" required>
                </div>
                <div class="affaire-field">
                    <label for="bien-reference">Référence</label>
                    <input type="text" id="bien-reference" class="form-control" placeholder="MM-12">
                </div>
            </div>
            <div class="affaire-field">
                <label for="bien-surface">Superficie (m²)</label>
                <input type="text" id="bien-surface" class="form-control" inputmode="decimal" placeholder="84">
            </div>
            <p class="affaire-label">Adresse</p>
            <div class="affaire-field">
                <label for="bien-adresse">Voie</label>
                <input type="text" id="bien-adresse" class="form-control" placeholder="12 rue des Lilas">
            </div>
            <div class="affaire-field">
                <label for="bien-complement">Complément</label>
                <input type="text" id="bien-complement" class="form-control" placeholder="Bâtiment, étage, lot">
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="bien-cp">Code postal</label>
                    <input type="text" id="bien-cp" class="form-control" inputmode="numeric" placeholder="44000">
                </div>
                <div class="affaire-field">
                    <label for="bien-ville">Ville</label>
                    <input type="text" id="bien-ville" class="form-control" placeholder="Nantes">
                </div>
            </div>
            <div class="affaire-field">
                <label for="bien-pays">Pays</label>
                <input type="text" id="bien-pays" class="form-control" placeholder="France">
            </div>
            <p id="modal-bien-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-bien>Annuler</button>
                <button type="submit" class="btn btn-primary">Enregistrer</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-dossier" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-dossier-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-dossier aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-dossier-title">Nouveau dossier</h2>
            <button type="button" class="affaire-modal-close" data-close-dossier aria-label="Fermer">×</button>
        </header>
        <form id="form-dossier" class="affaire-modal-form">
            <div class="affaire-field">
                <span class="affaire-label">Type de bien</span>
                <div id="dossier-biens" class="affaire-segment" role="radiogroup" aria-label="Type de bien"></div>
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="dossier-titre">Titre</label>
                    <input type="text" id="dossier-titre" class="form-control" placeholder="Maison Martin" required>
                </div>
                <div class="affaire-field">
                    <label for="dossier-reference">Référence</label>
                    <input type="text" id="dossier-reference" class="form-control" placeholder="MM-12">
                </div>
            </div>
            <div class="affaire-field">
                <label for="dossier-superficie">Superficie (m²)</label>
                <input type="text" id="dossier-superficie" class="form-control" inputmode="decimal" placeholder="84">
            </div>
            <p class="affaire-label">Adresse</p>
            <div class="affaire-field">
                <label for="adresse-ligne">Voie</label>
                <input type="text" id="adresse-ligne" class="form-control" placeholder="12 rue des Lilas">
            </div>
            <div class="affaire-field">
                <label for="adresse-complement">Complément</label>
                <input type="text" id="adresse-complement" class="form-control" placeholder="Bâtiment, étage, lot">
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="adresse-cp">Code postal</label>
                    <input type="text" id="adresse-cp" class="form-control" inputmode="numeric" placeholder="44000">
                </div>
                <div class="affaire-field">
                    <label for="adresse-ville">Ville</label>
                    <input type="text" id="adresse-ville" class="form-control" placeholder="Nantes">
                </div>
            </div>
            <div class="affaire-field">
                <label for="adresse-pays">Pays</label>
                <input type="text" id="adresse-pays" class="form-control" value="France">
            </div>
            <div class="affaire-contacts">
                <div class="affaire-contacts-head">
                    <p class="affaire-label">Contacts</p>
                    <button type="button" class="btn btn-outline btn-sm" id="btn-draft-contact">+ Contact</button>
                </div>
                <div class="affaire-table-wrap">
                    <table class="affaire-table">
                        <thead>
                            <tr>
                                <th></th>
                                <th>Nom</th>
                                <th>Service</th>
                                <th>Fonction</th>
                                <th>Email</th>
                                <th>Tél.</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="draft-contacts-body"></tbody>
                    </table>
                </div>
            </div>
            <p id="modal-dossier-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-dossier>Annuler</button>
                <button type="submit" class="btn btn-primary">Créer le dossier</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-contact" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-contact-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-contact aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-contact-title">Nouveau contact</h2>
            <button type="button" class="affaire-modal-close" data-close-contact aria-label="Fermer">×</button>
        </header>
        <form id="form-contact" class="affaire-modal-form">
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="contact-prenom">Prénom</label>
                    <input type="text" id="contact-prenom" class="form-control">
                </div>
                <div class="affaire-field">
                    <label for="contact-nom">Nom</label>
                    <input type="text" id="contact-nom" class="form-control">
                </div>
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="contact-service">Service</label>
                    <input type="text" id="contact-service" class="form-control">
                </div>
                <div class="affaire-field">
                    <label for="contact-fonction">Fonction</label>
                    <select id="contact-fonction" class="form-control"></select>
                </div>
            </div>
            <div class="affaire-field-row">
                <div class="affaire-field">
                    <label for="contact-email">Email</label>
                    <input type="email" id="contact-email" class="form-control">
                </div>
                <div class="affaire-field">
                    <label for="contact-tel">Téléphone</label>
                    <input type="text" id="contact-tel" class="form-control">
                </div>
            </div>
            <label class="affaire-check" for="contact-principal">
                <input type="checkbox" id="contact-principal"> Contact principal
            </label>
            <button type="button" class="btn btn-outline btn-sm" id="btn-from-phone">Récupérer depuis le téléphone</button>
            <p id="modal-contact-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-contact>Annuler</button>
                <button type="submit" class="btn btn-primary btn-sm">Enregistrer</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-phone" class="affaire-modal affaire-modal--phone is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-phone-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-phone aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-phone-title">Depuis le téléphone</h2>
            <button type="button" class="affaire-modal-close" data-close-phone aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <div class="affaire-tabs" role="tablist" aria-label="Source">
                <button type="button" class="affaire-tab is-on" id="phone-tab-appel" data-phone-tab="appel">Appel</button>
                <button type="button" class="affaire-tab" id="phone-tab-texto" data-phone-tab="texto">Texto</button>
            </div>
            <div id="phone-list" class="affaire-phone-list">Chargement…</div>
            <label class="affaire-label" for="phone-texte">Texto — à copier, ou à coller</label>
            <textarea id="phone-texte" class="form-control" rows="4"></textarea>
            <p id="modal-phone-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-phone>Fermer</button>
                <button type="button" class="btn btn-primary btn-sm" id="btn-read-texte">Lire le texte</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-piece" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-piece-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-piece aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-piece-title">Ajouter une pièce au bien</h2>
            <button type="button" class="affaire-modal-close" data-close-piece aria-label="Fermer">×</button>
        </header>
        <form id="form-piece" class="affaire-modal-form">
            <div class="affaire-field">
                <label for="piece-kind">Type de pièce</label>
                <select id="piece-kind" class="form-control"></select>
            </div>
            <div id="piece-photo-fields" hidden>
                <div class="affaire-field">
                    <label for="piece-subtype">Sous-type</label>
                    <select id="piece-subtype" class="form-control"></select>
                </div>
                <div class="affaire-field">
                    <label for="piece-filtre">Sous-filtre</label>
                    <select id="piece-filtre" class="form-control"></select>
                </div>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="btn-photos-source" hidden>Aller les chercher depuis SMS, mail ou téléphone</button>
            <div class="affaire-field" id="piece-partie-field" hidden>
                <label for="piece-partie">Sous-partie</label>
                <select id="piece-partie" class="form-control"></select>
            </div>
            <div class="affaire-field">
                <span class="affaire-label">Fichier</span>
                <div class="affaire-file">
                    <button type="button" class="btn btn-outline btn-sm" id="btn-pick-file">Choisir un fichier</button>
                    <span id="piece-file-name" class="affaire-hint">Aucun fichier choisi</span>
                    <input type="file" id="piece-file" accept="image/*,application/pdf">
                </div>
            </div>
            <p class="affaire-hint">PDF ou image. La pièce est enregistrée une seule fois, puis reprise dans les coupes.</p>
            <p id="modal-piece-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-piece>Annuler</button>
                <button type="submit" class="btn btn-primary">Enregistrer</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-parametres" class="affaire-modal affaire-modal--param is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-parametres-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-parametres aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-parametres-title">Paramètres</h2>
            <button type="button" class="affaire-modal-close" data-close-parametres aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <nav class="affaire-switch" aria-label="Paramètres">
                <button type="button" data-param-tab="pieces" class="is-on">Types de pièce</button>
                <button type="button" data-param-tab="biens">Types de bien</button>
                <button type="button" data-param-tab="dossiers">Types de dossier</button>
                <button type="button" data-param-tab="etapes">Étapes</button>
                <button type="button" data-param-tab="fonctions">Fonctions</button>
            </nav>
            <div id="param-pane"></div>
            <p id="modal-parametres-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-parametres>Fermer</button>
                <button type="button" class="btn btn-primary" id="btn-save-parametres">Enregistrer</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-param-add" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-param-add-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-param-add aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-param-add-title">Ajouter</h2>
            <button type="button" class="affaire-modal-close" data-close-param-add aria-label="Fermer">×</button>
        </header>
        <form id="form-param-add" class="affaire-modal-form">
            <div class="affaire-field">
                <label for="param-add-label">Nom</label>
                <input type="text" id="param-add-label" class="form-control" required>
            </div>
            <p id="modal-param-add-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-param-add>Annuler</button>
                <button type="submit" class="btn btn-primary" id="param-add-submit">Ajouter</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-dossier-type" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="dossier-type-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-dossier-type aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="dossier-type-title">Type de dossier</h2>
            <button type="button" class="affaire-modal-close" data-close-dossier-type aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <div class="affaire-split">
                <section>
                    <h3 id="dossier-type-left-title">Dans ce dossier</h3>
                    <div id="dossier-type-left" class="affaire-setting-list"></div>
                </section>
                <section>
                    <h3>Documents disponibles</h3>
                    <div id="dossier-type-right" class="affaire-setting-list"></div>
                </section>
            </div>
            <div id="etape-actions" hidden>
                <h3>Actions de cette étape</h3>
                <div class="affaire-setting-tools">
                    <button type="button" class="btn btn-primary btn-sm" id="btn-open-etape-action">Créer une action</button>
                </div>
                <div id="etape-actions-list" class="affaire-setting-list"></div>
            </div>
            <p id="dossier-type-hint" class="affaire-hint">Les documents se choisissent par double-clic sur le type de pièce.</p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-primary" data-close-dossier-type>Fermer</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-piece-tags" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="piece-tags-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-piece-tags aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="piece-tags-title">Type de pièce</h2>
            <button type="button" class="affaire-modal-close" data-close-piece-tags aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <p class="affaire-hint">Un clic demande le document. Un second clic le rend obligatoire. Un troisième le retire. Une seule étape : il est demandé à ce moment-là. S'il manque encore après, il reste dans la liste, sans nouvelle demande.</p>
            <section class="affaire-tag-group">
                <h3>Type de bien</h3>
                <div id="piece-tags-biens" class="affaire-chipset"></div>
            </section>
            <section class="affaire-tag-group">
                <h3>Type de dossier</h3>
                <div id="piece-tags-dossiers" class="affaire-chipset"></div>
            </section>
            <section class="affaire-tag-group">
                <h3>Étape</h3>
                <div id="piece-tags-etapes" class="affaire-chipset"></div>
            </section>
            <section class="affaire-tag-group">
                <h3>Actions</h3>
                <p class="affaire-hint">Un clic : cette action requiert ce document.</p>
                <div id="piece-tags-actions"></div>
            </section>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-primary" data-close-piece-tags>Fermer</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-etape-action" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-etape-action-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-etape-action aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-etape-action-title">Créer une action</h2>
            <button type="button" class="affaire-modal-close" data-close-etape-action aria-label="Fermer">×</button>
        </header>
        <form id="form-etape-action" class="affaire-modal-form">
            <div class="affaire-field">
                <label for="etape-action-titre">Titre</label>
                <input type="text" id="etape-action-titre" class="form-control" placeholder="RDV R1" required>
            </div>
            <div class="affaire-field">
                <label for="etape-action-canal">Action</label>
                <select id="etape-action-canal" class="form-control">
                    <option value="rendez-vous">Prendre un rendez-vous</option>
                    <option value="echange">Échanger avec le client</option>
                    <option value="depot">Déposer un document</option>
                    <option value="rappel">Rappel</option>
                    <option value="validation">Validation</option>
                    <option value="etape-suivante">Passer à l'étape suivante</option>
                </select>
            </div>
            <div class="affaire-field" id="etape-action-destinataire-field" hidden>
                <label for="etape-action-destinataire">Destinataire</label>
                <select id="etape-action-destinataire" class="form-control"></select>
                <p class="affaire-hint">Rôle du contact, ou l'utilisateur connecté.</p>
            </div>
            <div class="affaire-field" id="etape-action-envoi-field" hidden>
                <span class="affaire-label">Contacter par</span>
                <label class="affaire-check"><input type="checkbox" id="etape-action-mail-check" checked> Mail</label>
                <label class="affaire-check" id="etape-action-tel-label"><input type="checkbox" id="etape-action-tel-check"> Téléphone</label>
                <label class="affaire-check"><input type="checkbox" id="etape-action-sms-check"> SMS</label>
            </div>
            <div class="affaire-field" id="etape-action-duree-field" hidden>
                <label for="etape-action-duree">Durée</label>
                <select id="etape-action-duree" class="form-control">
                    <option value="30">30 min</option>
                    <option value="60">1 h</option>
                    <option value="90">1 h 30</option>
                    <option value="120" selected>2 h</option>
                    <option value="180">3 h</option>
                    <option value="240">4 h</option>
                </select>
            </div>
            <label class="affaire-check" id="etape-action-associer-field" hidden>
                <input type="checkbox" id="etape-action-associer">
                Associer un appel ou un mail
            </label>
            <label class="affaire-check" id="etape-action-rappel-field" hidden>
                <input type="checkbox" id="etape-action-rappel" checked>
                Autoriser un rappel la veille
            </label>
            <div class="affaire-field" id="etape-action-jours-field" hidden>
                <label for="etape-action-apres">Après l'action</label>
                <select id="etape-action-apres" class="form-control"></select>
                <label for="etape-action-jours">Délai</label>
                <input type="number" id="etape-action-jours" class="form-control" min="1" max="365" value="7">
                <p class="affaire-hint" id="etape-action-jours-hint">Jours après l'action choisie.</p>
            </div>
            <label class="affaire-check" id="etape-action-envoyer-field" hidden>
                <input type="checkbox" id="etape-action-envoyer" checked>
                Envoyer au client
            </label>
            <div class="affaire-field" id="etape-action-docs-field" hidden>
                <label for="etape-action-docs" id="etape-action-docs-label">Documents</label>
                <select id="etape-action-docs" class="form-control"></select>
            </div>
            <div class="affaire-field" id="etape-action-issues-field" hidden>
                <span class="affaire-label">Résultats</span>
                <div id="etape-action-issues" class="affaire-setting-list"></div>
                <input type="text" id="etape-action-issue" class="form-control" placeholder="Mandat obtenu, mandat à la concurrence, le client ne vend plus">
                <button type="button" class="btn btn-outline btn-sm" id="btn-add-issue">Ajouter un résultat</button>
            </div>
            <div id="etape-action-mail">
                <div class="affaire-field" id="etape-action-template-mail-field">
                    <label for="etape-action-template">Modèle mail</label>
                    <select id="etape-action-template" class="form-control"></select>
                </div>
                <div class="affaire-field" id="etape-action-template-sms-field" hidden>
                    <label for="etape-action-template-sms">Modèle SMS</label>
                    <select id="etape-action-template-sms" class="form-control"></select>
                </div>
                <p class="affaire-hint">Les modèles mail et SMS se créent dans Templates, section Relation.</p>
            </div>
            <p class="affaire-hint">Un dépôt ou un rappel part après l'action choisie. Sept jours par défaut pour un dépôt, par exemple l'avis de valeur après le RDV R1. Une validation retient le résultat. Le document requis se choisit sur le type de pièce.</p>
            <p id="etape-action-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-etape-action>Annuler</button>
                <button type="submit" class="btn btn-primary" id="btn-add-etape-action">Créer l'action</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-photos" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-photos-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-photos aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-photos-title">Photos depuis SMS, mail ou téléphone</h2>
            <button type="button" class="affaire-modal-close" data-close-photos aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <div class="affaire-tabs affaire-tabs--3" role="tablist" aria-label="Source des photos">
                <button type="button" class="affaire-tab is-on" data-photo-source="sms">SMS</button>
                <button type="button" class="affaire-tab" data-photo-source="mail">Mail</button>
                <button type="button" class="affaire-tab" data-photo-source="telephone">Téléphone</button>
            </div>
            <p id="photos-source-note" class="affaire-hint"></p>
            <p class="affaire-hint">À faire dans l'app : choisir ou prendre les photos, les ranger dans le dossier, puis les effacer du téléphone.</p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-photos>Fermer</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-rdv" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-rdv-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-rdv aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-rdv-title">Rendez-vous</h2>
            <button type="button" class="affaire-modal-close" data-close-rdv aria-label="Fermer">×</button>
        </header>
        <form id="form-rdv" class="affaire-modal-form">
            <div class="affaire-cal">
                <div class="affaire-cal-switch">
                    <button type="button" id="rdv-view-mois" class="is-on">Mois</button>
                    <button type="button" id="rdv-view-semaine">Semaine</button>
                </div>
                <div class="affaire-cal-nav">
                    <button type="button" id="rdv-prev" aria-label="Période précédente">‹</button>
                    <strong id="rdv-month"></strong>
                    <button type="button" id="rdv-next" aria-label="Période suivante">›</button>
                </div>
                <div id="rdv-cal" class="affaire-cal-grid"></div>
                <div id="rdv-week" class="affaire-week is-hidden"></div>
                <ul id="rdv-day" class="affaire-cal-list"></ul>
            </div>
            <label class="affaire-label" for="rdv-time">Heure</label>
            <input type="time" id="rdv-time" class="form-control" value="10:00" required>
            <label class="affaire-label" for="rdv-duree">Durée</label>
            <select id="rdv-duree" class="form-control">
                <option value="30">30 min</option>
                <option value="60">1 h</option>
                <option value="90">1 h 30</option>
                <option value="120">2 h</option>
                <option value="180">3 h</option>
                <option value="240">4 h</option>
            </select>
            <label class="affaire-check" for="rdv-rappel"><input type="checkbox" id="rdv-rappel" checked> Rappel la veille</label>
            <p id="rdv-rappel-hint" class="affaire-hint" hidden>Pas de rappel : le rendez-vous est dans moins de 48 h.</p>
            <label class="affaire-label" for="rdv-contact">Contact</label>
            <select id="rdv-contact" class="form-control"></select>
            <div id="rdv-associer" hidden>
                <p class="affaire-label">Lier un appel ou un mail</p>
                <div id="rdv-echanges" class="affaire-phone-list"></div>
            </div>
            <p id="modal-rdv-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-rdv>Fermer</button>
                <button type="submit" class="btn btn-primary" data-rdv-save="plan">Planifier</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-rappel" class="affaire-modal affaire-modal--front is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-rappel-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-rappel aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-rappel-title">Rappel</h2>
            <button type="button" class="affaire-modal-close" data-close-rappel aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <p id="rappel-texte" class="affaire-hint"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-primary" id="btn-rappel-vu">Vu</button>
            </footer>
        </div>
    </div>
</div>

<div id="modal-prep" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-prep-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-prep aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-prep-title">Préparation R1</h2>
            <button type="button" class="affaire-modal-close" data-close-prep aria-label="Fermer">×</button>
        </header>
        <form id="form-prep" class="affaire-modal-form">
            <p id="prep-to" class="affaire-hint"></p>
            <label class="affaire-label" for="prep-sujet">Objet</label>
            <input type="text" id="prep-sujet" class="form-control" required>
            <label class="affaire-label" for="prep-corps">Message</label>
            <textarea id="prep-corps" class="form-control" rows="14" required></textarea>
            <label class="affaire-check" for="prep-texto"><input type="checkbox" id="prep-texto"> Aussi par texto</label>
            <p id="modal-prep-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-prep>Annuler</button>
                <button type="submit" class="btn btn-primary">Envoyer</button>
            </footer>
        </form>
    </div>
</div>

<div id="modal-dpe" class="affaire-modal is-hidden" role="dialog" aria-modal="true" aria-labelledby="modal-dpe-title" aria-hidden="true">
    <button type="button" class="affaire-modal-backdrop" data-close-dpe aria-label="Fermer"></button>
    <div class="affaire-modal-panel">
        <header class="affaire-modal-header">
            <h2 id="modal-dpe-title">Demander le DPE</h2>
            <button type="button" class="affaire-modal-close" data-close-dpe aria-label="Fermer">×</button>
        </header>
        <div class="affaire-modal-form">
            <p id="dpe-docs" class="affaire-hint"></p>
            <div class="affaire-tabs" role="tablist" aria-label="Destinataire de la demande">
                <button type="button" class="affaire-tab is-on" data-dpe-mode="vendeur">Au vendeur</button>
                <button type="button" class="affaire-tab" data-dpe-mode="client">Au client</button>
                <button type="button" class="affaire-tab" data-dpe-mode="devis">Demander un devis</button>
            </div>
            <div id="dpe-pane-vendeur">
                <p class="affaire-hint">Un seul message liste les documents manquants.</p>
                <p id="dpe-vendeur"></p>
                <button type="button" class="btn btn-primary btn-sm" id="btn-dpe-vendeur">Envoyer au vendeur</button>
            </div>
            <div id="dpe-pane-client" class="is-hidden">
                <p class="affaire-hint">Le modèle « Relance client » part à la personne choisie.</p>
                <div id="dpe-clients" class="affaire-diag-list"></div>
                <button type="button" class="btn btn-primary btn-sm" id="btn-dpe-client">Envoyer la relance</button>
            </div>
            <div id="dpe-pane-devis" class="is-hidden">
                <p class="affaire-hint">Le modèle « Demande de devis diagnostiqueur » part aux diagnostiqueurs cochés.</p>
                <div id="dpe-diagnostiqueurs" class="affaire-diag-list"></div>
                <form id="form-diagnostiqueur" class="affaire-form">
                    <input type="text" id="diag-nom" class="form-control" placeholder="Nom du diagnostiqueur" required>
                    <input type="email" id="diag-email" class="form-control" placeholder="E-mail" required>
                    <input type="text" id="diag-tel" class="form-control" placeholder="Téléphone">
                    <button type="submit" class="btn btn-outline btn-sm">Ajouter</button>
                </form>
                <button type="button" class="btn btn-primary btn-sm" id="btn-dpe-devis">Envoyer demande de devis</button>
            </div>
            <p id="modal-dpe-error" class="affaire-status" role="status"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-outline" data-close-dpe>Fermer</button>
            </footer>
        </div>
    </div>
</div>

<div id="affaire-incoming" class="affaire-modal is-hidden" hidden>
    <button type="button" class="affaire-modal-backdrop" data-incoming-close aria-label="Fermer"></button>
    <div class="affaire-modal-panel" role="dialog" aria-labelledby="affaire-incoming-title">
        <div class="affaire-modal-header">
            <h2 id="affaire-incoming-title">Appel entrant détecté</h2>
            <button type="button" class="affaire-modal-close" data-incoming-close aria-label="Fermer">×</button>
        </div>
        <div class="affaire-modal-form">
            <p id="affaire-incoming-who"></p>
            <p id="affaire-incoming-detail" class="affaire-hint"></p>
            <footer class="affaire-modal-footer">
                <button type="button" class="btn btn-primary" id="affaire-incoming-open" hidden>Ouvrir dans un nouvel onglet</button>
                <button type="button" class="btn btn-primary" id="affaire-incoming-create" hidden>Créer un contact</button>
                <button type="button" class="btn btn-outline" data-incoming-close>Fermer</button>
            </footer>
        </div>
    </div>
</div>

<script>
window.AFFAIRE_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-contacts.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-contacts.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-parametres.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-parametres.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-bien.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-bien.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-actions.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-actions.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-app.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-app.js') ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/affaire-incoming.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/affaire/frontend/assets/js/affaire-incoming.js') ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
?>
