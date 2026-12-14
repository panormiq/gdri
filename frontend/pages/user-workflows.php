<?php
/**
 * Workflow global : le modèle partagé, avant l'affinage d'un projet.
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requireUserWorkspaceEntityAccess();

$page_title = 'Workflow';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$extra_styles = [
    url('assets/css/project-view.css'),
    url('assets/css/project-workflow.css')
];
$extra_scripts = [
    url('assets/js/agent-flow/project-workflow-actions.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-workflow-collections.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-workflow-global.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-workflow-talk.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-workflow-text.js') . '?v=' . time()
];

require_once __DIR__ . '/../includes/header.php';
?>
<div
    class="project-editor-app"
    id="globalWorkflow"
    data-api="<?= htmlspecialchars($api_base_url . '/projects') ?>"
    data-token="<?= htmlspecialchars($jwt_token) ?>"
>
    <div class="project-editor-toolbar">
        <div>
            <h1>Workflow</h1>
        </div>
        <div class="project-mode-bar" role="tablist">
            <button type="button" data-workflow-mode="texte" class="is-selected" role="tab">Texte</button>
            <button type="button" data-workflow-mode="schema" role="tab">Schéma</button>
        </div>
    </div>
    <div class="project-workflow project-workflow-text" data-text-app>
        <aside class="project-workflow-list">
            <div class="project-workflow-list-head">
                <h2>Texte</h2>
            </div>
            <div data-text-list></div>
        </aside>
        <section class="project-workflow-board">
            <p class="project-workflow-kicker">Étapes</p>
            <h2 data-text-title>Evdakina</h2>
            <p class="project-workflow-note">Chaque étape est un champ. Une étape qui nomme un sous-workflow ouvre ses couches à droite.</p>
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
    </div>
    <div class="project-workflow project-workflow-global" data-schema-app hidden>
        <aside class="project-workflow-list">
            <div class="project-workflow-list-head">
                <h2>Workflows</h2>
                <button type="button" class="project-workflow-mini" data-workflow-add>Ajouter</button>
            </div>
            <form data-workflow-create hidden>
                <label>Nom <input name="title" type="text" maxlength="80" required placeholder="Nom du workflow"></label>
                <div class="project-workflow-actions">
                    <button type="submit">Créer</button>
                    <button type="button" class="is-ghost" data-create-cancel>Annuler</button>
                </div>
            </form>
            <div data-workflow-list></div>
        </aside>
        <section class="project-workflow-board">
            <p class="project-workflow-kicker">Modèle partagé</p>
            <div class="project-workflow-title-row">
                <h2 data-work-title>Workflow</h2>
                <button type="button" class="project-workflow-mini is-danger" data-workflow-delete hidden>Supprimer</button>
            </div>
            <p class="project-workflow-note" data-work-note>Choisis un workflow. Enregistrer modifie le modèle, pas la copie d'un projet.</p>
            <button type="button" class="project-workflow-mini" data-workflow-draft hidden>Écrire ce workflow</button>
            <div class="work-schema" data-work-diagram></div>
        </section>
        <aside class="project-workflow-talk" data-workflow-talk>
            <h2>Concepteur</h2>
            <p class="project-workflow-note">Il pose le graphe pour créer ou modifier ce workflow. Il n'écrit ni prompt ni code.</p>
            <div class="project-workflow-thread" data-talk-thread>
                <p class="project-workflow-note">Choisis un workflow.</p>
            </div>
            <form data-talk-send>
                <textarea name="text" rows="3" required maxlength="2000" placeholder="Décris ce que le workflow doit faire" disabled></textarea>
                <button type="submit" disabled>Envoyer</button>
            </form>
            <p data-talk-message class="project-work-message" hidden></p>
        </aside>
        <aside class="project-workflow-edit">
            <h2 data-edit-title>Contrat</h2>
            <p data-work-hint class="project-workflow-note">Choisis une étape du schéma.</p>
            <div class="project-workflow-tools" data-work-tools hidden>
                <button type="button" class="is-ghost" data-add-step="handoff">Contrat</button>
                <button type="button" class="is-ghost" data-add-step="choice">Choix</button>
                <button type="button" class="is-ghost" data-add-step="gate">Porte</button>
            </div>
            <form data-work-form hidden>
                <label>Titre <input name="title" type="text" maxlength="80" required></label>
                <label data-work-row="from">De <input name="from" type="text" maxlength="80"></label>
                <label data-work-row="to">Vers <input name="to" type="text" maxlength="80"></label>
                <label data-work-row="input">Entrée <textarea name="input" maxlength="2000" rows="4" placeholder="Une ligne par entrée"></textarea></label>
                <div class="work-collection-add" data-work-row="input" hidden>
                    <select data-collection-pick aria-label="Collection"></select>
                    <button type="button" class="is-ghost" data-collection-insert>Ajouter la collection</button>
                </div>
                <label data-work-row="output">Sortie <input name="output" type="text" maxlength="160"></label>
                <label data-work-row="accept">Si oui <input name="accept" type="text" maxlength="40"></label>
                <label data-work-row="reject">Si non <input name="reject" type="text" maxlength="40"></label>
                <div data-work-needs hidden></div>
                <label data-work-row="does">Fait <textarea name="does" maxlength="2000" placeholder="Une ligne par action"></textarea></label>
                <label data-work-row="doesNot">Ne fait pas <textarea name="doesNot" maxlength="2000" placeholder="Une ligne par limite"></textarea></label>
                <label>Manière <textarea name="manner" maxlength="2000"></textarea></label>
                <div class="project-workflow-actions">
                    <button type="submit">Enregistrer</button>
                    <button type="button" class="is-danger" data-step-delete hidden>Supprimer l'étape</button>
                </div>
            </form>
            <p data-work-message class="project-work-message" hidden></p>
        </aside>
    </div>
</div>
<?php
require_once __DIR__ . '/../includes/footer.php';
