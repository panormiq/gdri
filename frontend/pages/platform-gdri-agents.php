<?php
/**
 * Console plateforme — Agents GDRI (agents système).
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requirePlatformConsoleAccess();

$page_title = 'Agents GDRI';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$editorUrl = url('pages/entity-agent-editor.php') . '?return=gdri';
$extra_styles = [url('assets/css/agent-cards.css')];
$extra_scripts = [url('assets/js/agent-flow/agents-list-app.js') . '?v=' . time()];

require_once __DIR__ . '/../includes/header.php';
renderConsoleLayoutStart(
    'Agents GDRI',
    'Agents système de la plateforme. Ce ne sont pas des agents métier : on les crée et on les édite ici, puis on les pose comme boîte noire dans un flux.',
    [
        'narrow' => false,
        'actions' => '<a class="btn btn-primary" href="' . htmlspecialchars($editorUrl) . '">+ Créer un agent</a>',
    ]
);
renderConsoleBackLink('Agents IA', url('pages/platform-agents.php'));
?>

<div id="agentsStatus" class="text-muted small">Chargement…</div>
<div id="agentsCards" class="agent-cards-grid"></div>

<script>
window.AGENTS_LIST_APP = <?= json_encode([
    'apiBase' => $api_base_url,
    'jwt' => $jwt_token,
    'mode' => null,
    'editorBase' => $editorUrl,
    'canManage' => true,
    'showInbox' => false,
    'reviewPageUrl' => url('pages/agent-human-review.php'),
    'runPageUrl' => url('pages/agent-run.php'),
    'space' => 'gdri',
    'scope' => 'gdri',
    'isGdriAdmin' => true,
], JSON_UNESCAPED_SLASHES) ?>;
</script>

<?php
renderConsoleLayoutEnd();
require_once __DIR__ . '/../includes/footer.php';
