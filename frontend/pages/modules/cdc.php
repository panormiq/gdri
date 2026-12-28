<?php
/**
 * Point d'entrée CDC — cahier des charges guidé.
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

$page_title = 'CDC';
$assetBase = '/modules/cdc/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$cssFile = __DIR__ . '/../../../modules/cdc/frontend/assets/css/cdc.css';
$jsApi = __DIR__ . '/../../../modules/cdc/frontend/assets/js/apiCall.js';
$jsApp = __DIR__ . '/../../../modules/cdc/frontend/assets/js/cdc-app.js';

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'CDC',
    'Dialogue guidé pour écrire un cahier des charges de projet informatique.'
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/cdc.css?v=<?= (int) @filemtime($cssFile) ?>">

<div class="cdc-page">
    <p id="cdc-status" class="alert alert-secondary cdc-status">Chargement…</p>

    <section id="cdc-home">
        <form id="cdc-create-form" class="cdc-toolbar">
            <label>Titre du projet
                <input type="text" id="cdc-create-title" maxlength="160" required>
            </label>
            <label>Client
                <input type="text" id="cdc-create-client" maxlength="160">
            </label>
            <button type="submit" class="btn btn-primary">Créer le CDC</button>
        </form>
        <div class="cdc-panel" style="margin-top:1rem;">
            <h2>Projets</h2>
            <ul id="cdc-project-list" class="cdc-project-list"></ul>
        </div>
    </section>

    <section id="cdc-workspace" class="cdc-hidden">
        <div class="cdc-toolbar">
            <button type="button" class="btn btn-outline-secondary" id="cdc-back">Retour aux projets</button>
            <button type="button" class="btn btn-outline-danger" id="cdc-delete">Supprimer ce CDC</button>
        </div>

        <div class="cdc-panel">
            <h2 id="cdc-project-title">Projet</h2>
            <p id="cdc-project-meta" class="cdc-muted"></p>
            <div class="cdc-progress" aria-hidden="true"><span id="cdc-progress-bar" style="width:0%"></span></div>
            <p id="cdc-progress-label" class="cdc-muted"></p>
            <div id="cdc-tabs" class="cdc-tabs" role="tablist"></div>
        </div>

        <div class="cdc-dialogue-layout">
            <div class="cdc-panel cdc-chat-panel">
                <div id="cdc-thread" class="cdc-thread" aria-live="polite"></div>
                <div id="cdc-choices" class="cdc-choices"></div>
                <form id="cdc-answer-form" class="cdc-answer-form">
                    <label class="cdc-field">Votre réponse
                        <textarea id="cdc-answer-text" rows="2" placeholder="Choisir une réponse, ou préciser avec vos mots"></textarea>
                    </label>
                    <button type="submit" class="btn btn-primary">Envoyer</button>
                </form>
            </div>
            <aside class="cdc-panel">
                <h3>Déjà noté</h3>
                <div id="cdc-recap" class="cdc-recap"></div>
            </aside>
        </div>
    </section>
</div>

<script>
window.CDC_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/apiCall.js?v=<?= (int) @filemtime($jsApi) ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/cdc-app.js?v=<?= (int) @filemtime($jsApp) ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
