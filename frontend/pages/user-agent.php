<?php
/**
 * Agent — liste à gauche, éditeur déjà construit à côté.
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requireUserWorkspaceEntityAccess();

$page_title = 'Agent';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$agentId = preg_replace('/[^a-z0-9-]/', '', strtolower((string) ($_GET['agent'] ?? '')));
$editorUrl = url('pages/entity-agent-editor.php') . '?space=user&return=agent&embed=1';
$extra_styles = [
    url('assets/css/project-view.css'),
    url('assets/css/project-workflow.css'),
    url('assets/css/agent-desk.css')
];
$extra_scripts = [
    url('assets/js/agent-flow/agent-desk.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-workflow-text.js') . '?v=' . time()
];

require_once __DIR__ . '/../includes/header.php';
?>
<div
    class="project-editor-app agent-desk"
    id="agentDesk"
    data-api="<?= htmlspecialchars($api_base_url . '/projects') ?>"
    data-pool="<?= htmlspecialchars($api_base_url . '/projects/pool') ?>"
    data-flows="<?= htmlspecialchars($api_base_url . '/agent-flows/flows') ?>"
    data-token="<?= htmlspecialchars($jwt_token) ?>"
    data-editor="<?= htmlspecialchars($editorUrl) ?>"
    data-agent="<?= htmlspecialchars($agentId) ?>"
>
    <div class="project-editor-toolbar">
        <div>
            <h1>Agent</h1>
        </div>
    </div>
    <div class="agent-desk-layout">
        <aside class="agent-desk-list">
            <div class="agent-desk-head">
                <h2>Agents</h2>
            </div>
            <div data-agent-list>
                <p class="agent-desk-note">Chargement…</p>
            </div>
        </aside>
        <iframe class="agent-desk-frame" data-agent-editor title="Éditeur d'agent" hidden></iframe>
        <div class="project-workflow project-workflow-text agent-desk-text" data-text-app hidden>
            <section class="project-workflow-board">
                <p class="project-workflow-kicker">Étapes</p>
                <h2 data-text-title>Evdakina</h2>
                <p class="project-workflow-note">Chaque étape est un champ.</p>
                <div data-text-steps></div>
                <button type="button" class="project-workflow-mini" data-text-add>Ajouter une étape</button>
            </section>
            <aside class="project-workflow-edit">
                <h2 data-layer-title>Couches</h2>
                <p class="project-workflow-note" data-layer-note>Choisis une étape.</p>
                <form data-layer-form hidden>
                    <label>Entrée <textarea name="entree" rows="5" maxlength="2000" placeholder="Une ligne par entrée"></textarea></label>
                    <div class="work-collection-add">
                        <select data-text-collection aria-label="Collection"></select>
                        <button type="button" class="is-ghost" data-text-insert>Ajouter la collection</button>
                    </div>
                    <label>Sortie <textarea name="sortie" rows="3" maxlength="2000"></textarea></label>
                    <label>Condition <textarea name="condition" rows="3" maxlength="2000"></textarea></label>
                    <p class="project-workflow-note">Le projet se choisit dans la liste du lobby, à part de cette condition.</p>
                    <div class="project-workflow-actions">
                        <button type="submit">Enregistrer</button>
                    </div>
                </form>
                <p data-text-message class="project-work-message" hidden></p>
            </aside>
            <div data-text-list hidden></div>
        </div>
    </div>
</div>
<?php
require_once __DIR__ . '/../includes/footer.php';
