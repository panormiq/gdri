<?php
/**
 * Point d'entrée IaMail — catégories, dossiers, relances.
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

$page_title = 'IaMail';
$assetBase = '/modules/iamail/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'IaMail',
    'Catégories, fiches de dossier et relances. Le brouillon part par mail ou se dépose dans IaMail/A valider.'
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/iamail.css?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/iamail/frontend/assets/css/iamail.css') ?>">

<div id="iamail-app">
    <p id="iamail-status" class="iamail-status" role="status"></p>

    <section id="category-home">
        <div class="iamail-toolbar">
            <input id="category-search" type="search" placeholder="Rechercher une catégorie" autocomplete="off">
            <button type="button" data-action="open-create">Nouvelle catégorie</button>
        </div>
        <div id="category-list" class="iamail-cards"></div>
    </section>

    <div id="category-modal" class="iamail-modal" hidden>
        <div class="iamail-modal__backdrop" data-action="close-create"></div>
        <form id="form-new-category" class="iamail-modal__panel">
            <h2>Nouvelle catégorie</h2>
            <label for="new-category-name">Nom</label>
            <input id="new-category-name" name="name" type="text" autocomplete="off" required>
            <div class="iamail-modal__actions">
                <button type="button" data-action="close-create">Annuler</button>
                <button type="submit">Créer</button>
            </div>
        </form>
    </div>

    <section id="category-panel" hidden></section>
    <div id="dossier-panel"></div>
</div>

<script>
window.IAMAIL_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/iamail-app.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/iamail/frontend/assets/js/iamail-app.js') ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
?>
