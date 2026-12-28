<?php
/**
 * Mon espace — Applications.
 */

require_once '../config/config.php';
require_once '../auth/session.php';
if (function_exists('opcache_invalidate')) {
    opcache_invalidate(__DIR__ . '/../includes/functions.php', true);
    opcache_invalidate(__FILE__, true);
}
require_once '../includes/functions.php';
require_once '../includes/jwt-helper.php';
require_once '../includes/entity-console-nav.php';

if (!hasRole(ROLE_ADMIN_GDRI) && !hasRole(ROLE_ADMIN_ENTITY) && !hasRole(ROLE_USER_ENTITY)) {
    redirect(url('pages/dashboard.php'));
}

$canManageEntity = hasRole(ROLE_ADMIN_GDRI) || hasRole(ROLE_ADMIN_ENTITY);
$application_items = buildApplicationHubItems($canManageEntity);
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$agentAppsHubJs = __DIR__ . '/../assets/js/agent-flow/agent-apps-hub.js';

$page_title = 'Applications';
$extra_scripts = [url('assets/js/agent-flow/agent-apps-hub.js') . '?v=' . (is_file($agentAppsHubJs) ? filemtime($agentAppsHubJs) : time())];
require_once '../includes/header.php';
renderConsolePageOpen(
    'Applications',
    'Cliquez sur une carte pour ouvrir un outil (UGAP, Annuaire, GDERPI…) ou une app agent publiée.'
);
?>

<?php renderConsoleSearchToolbar('UGAP, GDERPI, Workflow, app agent…'); ?>

<?php if (empty($application_items)): ?>
    <div class="entity-console-empty" id="catalogEmpty">
        <p>Aucune application catalogue pour cette entité.</p>
        <p class="text-muted small">Demandez à votre administrateur d'activer des applications, ou publiez une app depuis un agent.</p>
    </div>
<?php else: ?>
    <?php renderEntityConsoleHubCards($application_items, 'applications'); ?>
<?php endif; ?>

<section id="agentAppsSection" style="margin-top:2rem;" hidden>
    <h2 style="margin:0 0 0.35rem; font-size:1.1rem;">Apps agents</h2>
    <p class="text-muted small" style="margin:0 0 1rem;">Apps publiées depuis un agent (déclencheur Ouverture).</p>
    <div id="agentAppsStatus" class="text-muted small">Chargement…</div>
    <div id="agentAppsCards" class="hub-cards-grid entity-console-grid"></div>
</section>

<div id="entityConsoleNoResult" class="entity-console-empty" style="display: none; margin-top: 1rem;">
    <p>Aucune application ne correspond à votre recherche.</p>
</div>

<script>
window.AGENT_APPS_HUB = <?= json_encode([
    'apiBase' => $api_base_url,
    'jwt' => $jwt_token,
    'runPageUrl' => url('pages/agent-run.php'),
    'space' => 'apps',
    'scope' => 'entity',
], JSON_UNESCAPED_SLASHES) ?>;
</script>

<?php
renderConsolePageClose();
renderEntityConsoleCardScript();
require_once '../includes/footer.php';
