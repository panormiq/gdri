<?php
/**
 * Parc — machines physiques et listes de pièces, liées à GDERPI.
 */

require_once '../../config/config.php';
require_once '../../auth/session.php';
require_once '../../includes/functions.php';
require_once '../../includes/jwt-helper.php';

if (!hasRole(ROLE_ADMIN_GDRI) && !hasRole(ROLE_ADMIN_ENTITY) && !hasRole(ROLE_USER_ENTITY)) {
    redirect(url('pages/dashboard.php'));
}

$page_title = 'Parc';
$parcAssetBase = '/modules/parc/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');

require_once '../../includes/header.php';
?>

<link rel="stylesheet" href="<?= htmlspecialchars($parcAssetBase) ?>/assets/css/parc.css?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/parc/frontend/assets/css/parc.css') ?>">

<div class="parc-shell">
    <header class="parc-topbar">
        <div>
            <h1>Parc</h1>
            <p>Une machine, sa liste de pièces. Les articles restent dans GDERPI.</p>
        </div>
        <div class="parc-topbar-actions">
            <a href="<?= url('pages/modules/gderpi.php') ?>" class="btn btn-outline btn-sm">Catalogue GDERPI</a>
            <a href="<?= url('pages/modules.php') ?>" class="btn btn-outline btn-sm">Applications</a>
        </div>
    </header>

    <div class="parc-layout">
        <aside class="parc-side">
            <h2>Clients</h2>
            <input type="search" id="parc-client-search" class="parc-search" placeholder="Rechercher un client" autocomplete="off">
            <ul id="parc-client-results" class="parc-client-list"></ul>
            <h2 id="parc-machines-title">Machines</h2>
            <ul id="parc-machine-list" class="parc-machines"></ul>
            <div class="parc-actions">
                <button type="button" class="btn btn-primary btn-sm" id="parc-machine-add" disabled>Ajouter une machine</button>
            </div>
        </aside>
        <main id="parc-detail" class="parc-detail"></main>
    </div>
</div>
<div id="parc-status" class="parc-status" hidden></div>

<script>
window.PARC_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    apiBaseUrl: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>,
    gderpiUrl: <?= json_encode(url('pages/modules/gderpi.php'), JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($parcAssetBase) ?>/assets/js/apiCall.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/parc/frontend/assets/js/apiCall.js') ?>"></script>
<script src="<?= htmlspecialchars($parcAssetBase) ?>/assets/js/parc-detail.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/parc/frontend/assets/js/parc-detail.js') ?>"></script>
<script src="<?= htmlspecialchars($parcAssetBase) ?>/assets/js/parc-app.js?v=<?= (int)@filemtime(__DIR__ . '/../../../modules/parc/frontend/assets/js/parc-app.js') ?>"></script>

<?php require_once '../../includes/footer.php'; ?>
