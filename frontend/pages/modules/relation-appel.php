<?php
/**
 * Relation sur le téléphone — après un appel : dossier DocHub, contact, note, texto.
 */

require_once '../../config/config.php';
require_once '../../auth/session.php';
require_once '../../includes/functions.php';
require_once '../../includes/jwt-helper.php';
require_once '../../includes/entity-console-nav.php';

if (!hasRole(ROLE_ADMIN_GDRI) && !hasRole(ROLE_ADMIN_ENTITY) && !hasRole(ROLE_USER_ENTITY)) {
    redirect(url('pages/dashboard.php'));
}

header('Permissions-Policy: geolocation=(), microphone=(self), camera=()');

$_SESSION['gdri_workspace_mode'] = 'user';

$page_title = 'Relation — téléphone';
$assetBase = '/modules/prospect/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$cssPath = __DIR__ . '/../../../modules/prospect/frontend/assets/css/appel.css';
$jsCommands = __DIR__ . '/../../../modules/prospect/frontend/assets/js/appel-commands.js';
$jsApi = __DIR__ . '/../../../modules/prospect/frontend/assets/js/prospect-api.js';
$jsApp = __DIR__ . '/../../../modules/prospect/frontend/assets/js/appel-app.js';

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'Après l\'appel',
    'Dites le dossier DocHub, le client, puis la note. Le texte part sur le contact Relation.'
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/appel.css?v=<?= (int) @filemtime($cssPath) ?>">

<div class="appel" id="appel">
    <button type="button" class="btn btn-primary appel-start" id="appel-start">Écouter</button>
    <p id="appel-status" class="prospect-hint">Après un appel : dossier, client, puis la note.</p>
    <section class="appel-card">
        <h2>Dossier DocHub</h2>
        <p id="appel-dossier">Aucun dossier</p>
    </section>
    <section class="appel-card">
        <h2>Client</h2>
        <p id="appel-client">Aucun contact</p>
    </section>
    <p id="appel-live" class="appel-live"></p>
    <div id="appel-choices" class="appel-choices"></div>
    <label>Ou écrire
        <textarea id="appel-draft" rows="3" maxlength="2000" placeholder="La note, ou une commande : dans le dossier …"></textarea>
    </label>
    <label>Téléphone
        <input id="appel-phone" inputmode="tel" placeholder="06…" autocomplete="tel">
    </label>
    <label>Profil du dossier
        <select id="appel-profil">
            <option value="visiteur">Visiteur</option>
            <option value="investisseur">Investisseur</option>
            <option value="client">Client</option>
        </select>
    </label>
    <div class="appel-actions">
        <button type="button" class="btn btn-primary" id="appel-save">Enregistrer la note</button>
        <button type="button" class="btn btn-outline" id="appel-sms">Préparer le texto</button>
        <button type="button" class="btn btn-outline" id="appel-visiteur">Fiche visiteur</button>
        <button type="button" class="btn btn-outline" id="appel-dossier-send">Envoyer le dossier</button>
    </div>
    <section>
        <h2>Déjà noté</h2>
        <div id="appel-history" class="appel-list"><p class="prospect-hint">Choisissez un client.</p></div>
    </section>
    <p><a href="relation-apk.php">Télécharger l'app Android</a></p>
    <p><a href="prospect.php">Retour à Relation</a></p>
</div>

<script>
window.PROSPECT_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>
};
window.APPEL_CONFIG = window.PROSPECT_CONFIG;
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/prospect-api.js?v=<?= (int) @filemtime($jsApi) ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/appel-commands.js?v=<?= (int) @filemtime($jsCommands) ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/appel-app.js?v=<?= (int) @filemtime($jsApp) ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
