<?php
/**
 * Projets — liste des noms, éditeur au clic.
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

requireUserWorkspaceEntityAccess();

$page_title = 'Projets';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$pageUrl = url('pages/user-projects.php');
$projectId = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($_GET['id'] ?? ''));
$projectAt = preg_replace('/[^A-Za-z0-9_\/-]/', '', (string) ($_GET['at'] ?? 'A0'));
if ($projectAt === '') {
    $projectAt = 'A0';
}
$extra_styles = [url('assets/css/project-view.css'), url('assets/css/project-code.css')];
if ($projectId !== '') {
    $extra_styles[] = url('assets/css/project-agents.css');
    $extra_styles[] = url('assets/css/project-workflow.css');
}
$extra_scripts = [
    url('assets/js/agent-flow/project-view.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-llm.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-chat.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-prompts.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-stage.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-code.js') . '?v=' . time(),
    url('assets/js/agent-flow/project-folder.js') . '?v=' . time()
];
if ($projectId !== '') {
    $extra_scripts[] = url('assets/js/agent-flow/project-agents.js') . '?v=' . time();
    $extra_scripts[] = url('assets/js/agent-flow/project-agent-menu.js') . '?v=' . time();
} else {
    $extra_styles[] = url('assets/css/agent-flow-canvas.css');
    $extra_styles[] = url('assets/css/project-workflow.css');
    $extra_styles[] = url('assets/css/project-lobby.css');
    $extra_styles[] = url('assets/css/eva-run.css');
    $extra_scripts[] = url('assets/js/agent-flow/project-lobby-cards.js') . '?v=' . time();
    $extra_scripts[] = url('assets/js/agent-flow/canvas-link-path.js') . '?v=' . time();
    $extra_scripts[] = url('assets/js/agent-flow/project-workflow-canvas.js') . '?v=' . time();
    $extra_scripts[] = url('assets/js/agent-flow/eva-run.js') . '?v=' . time();
    $extra_scripts[] = url('assets/js/agent-flow/project-lobby.js') . '?v=' . time();
}

require_once __DIR__ . '/../includes/header.php';

$chatEmail = trim((string) ($_SESSION['user_email'] ?? ''));
$chatLocal = explode('@', $chatEmail)[0] ?? '';
$chatName = trim((string) preg_replace('/[._-]+/', ' ', $chatLocal));
if ($chatName === '') {
    $chatName = 'Toi';
}

if ($projectId === '') {
    ?>
    <div
        class="project-editor-app"
        id="projectApp"
        data-api="<?= htmlspecialchars($api_base_url . '/projects') ?>"
        data-token="<?= htmlspecialchars($jwt_token) ?>"
        data-page="<?= htmlspecialchars($pageUrl) ?>"
        data-editor="<?= htmlspecialchars(url('pages/entity-agent-editor.php') . '?space=user&embed=1') ?>"
        data-user-id="<?= htmlspecialchars((string) ($_SESSION['user_id'] ?? '')) ?>"
        data-user-name="<?= htmlspecialchars($chatName) ?>"
    >
        <div class="project-editor-toolbar">
            <div>
                <h1>Discussion</h1>
            </div>
            <button type="button" class="project-editor-ghost" id="projectAdd">Nouveau projet</button>
        </div>
        <div class="project-editor-layout project-lobby-layout">
            <aside class="project-editor-talk">
                <section class="project-chat-block">
                    <div class="project-code-head">
                        <h2>Discussions</h2>
                        <button type="button" class="project-editor-ghost" data-lobby-new>Nouvelle</button>
                    </div>
                    <div data-lobby-talks></div>
                </section>
            </aside>
            <div class="project-editor-stage project-lobby-stage is-empty" data-lobby-stage>
                <div class="project-stage-columns" data-lobby-zones></div>
                <p class="project-stage-empty">Ouvre un chat.</p>
                <div class="project-stage-live" data-lobby-live hidden>
                    <div class="project-editor-path">
                        <div class="project-chat-heading">
                            <strong data-lobby-title>Sans projet</strong>
                            <span class="project-chat-chips" data-lobby-people></span>
                        </div>
                        <div class="project-llm">
                            <div class="project-llm-current" data-lobby-role>
                                <span class="project-llm-kicker">Assistant personnel</span>
                                <strong>Evdakina</strong>
                            </div>
                        </div>
                        <div class="project-mode-bar eva-run-views" role="tablist">
                            <button type="button" data-eva-view="chat" class="is-selected" role="tab" aria-selected="true">Chat</button>
                            <button type="button" data-eva-view="raisonnement" role="tab" aria-selected="false">Parcours</button>
                        </div>
                    </div>
                    <div class="project-stage-body">
                        <div class="project-code-thread" data-lobby-thread></div>
                        <div class="eva-run-panel" data-eva-run hidden></div>
                    </div>
                    <form class="project-editor-reply" data-lobby-send>
                        <textarea name="text" rows="3" required placeholder="Écrire un message"></textarea>
                        <button type="submit">Envoyer</button>
                    </form>
                </div>
            </div>
            <aside class="project-editor-contract">
                <div class="project-lobby-side-head" data-lobby-side-head>
                    <h2>Projets</h2>
                </div>
                <p data-message class="project-editor-error" hidden></p>
                <div data-lobby-side></div>
            </aside>
        </div>
    </div>
    <div class="modal-overlay" id="projectCreateModal">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="projectCreateTitle">
            <div class="modal-header">
                <h3 class="modal-title" id="projectCreateTitle">Ajouter un projet</h3>
                <button type="button" class="modal-close" data-close aria-label="Fermer">&times;</button>
            </div>
            <form data-create>
                <div class="form-group">
                    <label class="form-label" for="projectName">Nom</label>
                    <input class="form-input" id="projectName" name="name" type="text" maxlength="80" required placeholder="Nom du projet">
                </div>
                <p data-modal-message class="project-modal-error" hidden></p>
                <button class="btn btn-primary btn-full" type="submit">Créer</button>
            </form>
        </div>
    </div>
    <?php
} else {
    ?>
    <div
        class="project-editor-app"
        id="projectEditor"
        data-api="<?= htmlspecialchars($api_base_url . '/projects') ?>"
        data-token="<?= htmlspecialchars($jwt_token) ?>"
        data-page="<?= htmlspecialchars($pageUrl) ?>"
        data-id="<?= htmlspecialchars($projectId) ?>"
        data-at="<?= htmlspecialchars($projectAt) ?>"
        data-editor="<?= htmlspecialchars(url('pages/entity-agent-editor.php') . '?space=user') ?>"
        data-user-id="<?= htmlspecialchars((string) ($_SESSION['user_id'] ?? '')) ?>"
        data-user-name="<?= htmlspecialchars($chatName) ?>"
    >
        <div class="project-editor-toolbar">
            <div>
                <a class="project-editor-ghost" href="<?= htmlspecialchars($pageUrl) ?>">← Discussion</a>
                <h1 data-title>Projet</h1>
            </div>
            <div class="project-llm project-folder" data-folder hidden>
                <button type="button" class="project-llm-current" data-folder-toggle aria-expanded="false">
                    <span class="project-llm-kicker">Dossier de travail</span>
                    <strong data-folder-name>src</strong>
                </button>
                <div class="project-llm-menu" data-folder-menu hidden>
                    <div data-folder-list></div>
                    <form class="project-folder-create" data-folder-create>
                        <input name="path" type="text" maxlength="120" placeholder="nouveau/dossier" required>
                        <button type="submit">Créer</button>
                    </form>
                </div>
            </div>
            <button type="button" class="project-editor-ghost project-editor-danger project-lobby-trash" data-delete-project aria-label="Supprimer" title="Supprimer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M7 7l1 13h8l1-13"/><path d="M10 11v6M14 11v6"/></svg>
            </button>
        </div>
        <div class="project-mode-bar" role="tablist">
            <button type="button" data-project-mode="talk" class="is-selected" role="tab" aria-selected="true">Discussion</button>
            <button type="button" data-project-mode="agents" role="tab" aria-selected="false">Agents</button>
            <button type="button" data-project-mode="agent" role="tab" aria-selected="false">Agent</button>
        </div>
        <div class="project-editor-layout" data-project-panel="talk">
            <aside class="project-editor-talk">
                <section class="project-chat-block">
                    <div class="project-code-head">
                        <h2>Sujets</h2>
                        <button type="button" class="project-editor-ghost" data-new>Nouvelle</button>
                    </div>
                    <div data-conversations></div>
                </section>
            </aside>
            <div class="project-editor-stage is-empty">
                <div class="project-stage-bars" data-stage-bars hidden>
                    <div class="project-stage-groups" data-stage-groups></div>
                </div>
                <div class="project-stage-columns" data-stage-columns></div>
                <div class="project-stage-live" data-stage-live>
                <div class="project-editor-path">
                    <div class="project-chat-heading">
                        <strong data-subject title="Double-clic pour renommer">Nouvelle conversation</strong>
                        <span data-participants class="project-chat-chips"></span>
                    </div>
                    <div class="project-stage-modes" data-stage-modes hidden></div>
                    <div class="project-llm" data-llm hidden>
                        <button type="button" class="project-llm-current" data-llm-toggle aria-expanded="false">
                            <span class="project-llm-kicker" data-talk-role>Chef de projet</span>
                            <strong data-talk-with>Cindy Proford</strong>
                            <span class="project-llm-model" data-llm-name></span>
                            <span class="project-llm-specs" data-llm-specs></span>
                        </button>
                        <div class="project-llm-menu" data-llm-menu hidden></div>
                    </div>
                    <button type="button" class="project-talk-archive" data-archive hidden aria-label="Archiver" title="Archiver">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v3H4z"/><path d="M6 10v8h12v-8"/><path d="M10 14h4"/></svg>
                    </button>
                    <button type="button" class="project-talk-archive" data-reopen hidden aria-label="Réouvrir" title="Réouvrir">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/></svg>
                    </button>
                </div>
                <div data-split class="project-code-split" hidden></div>
                <div class="project-stage-body">
                    <p class="project-stage-empty" data-stage-empty>Ouvre un sujet, un fichier ou une image.</p>
                    <div data-thread class="project-code-thread"></div>
                    <pre data-stage-code class="project-stage-code" hidden></pre>
                    <div data-stage-image class="project-stage-image" hidden>
                        <img data-stage-img alt="">
                    </div>
                    <iframe data-stage-page class="project-stage-page" hidden title="Page du projet" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>
                </div>
                <p data-message class="project-editor-error" hidden></p>
                <form data-reply class="project-editor-reply">
                    <textarea name="text" rows="3" required placeholder="Écrire un message"></textarea>
                    <button type="submit">Envoyer</button>
                </form>
                </div>
            </div>
            <aside class="project-editor-contract">
                <h2>Dossier <span data-folder-label>src</span></h2>
                <div data-files></div>
            </aside>
        </div>
        <div class="project-agents" data-project-panel="agents" hidden>
            <aside class="project-agents-list">
                <h2>Agents</h2>
                <div data-agent-list></div>
            </aside>
            <section class="project-agents-sheet">
                <div data-agent-sheet>
                    <p class="project-agent-empty">Choisis un agent pour lire son contrat.</p>
                </div>
                <form class="project-agent-spec" data-spec hidden>
                    <label for="projectSpecText">Demande au rédacteur de spec</label>
                    <textarea id="projectSpecText" name="text" rows="4" required placeholder="Ce qu'il faut changer dans le contrat"></textarea>
                    <button type="submit">Mettre à jour la spec</button>
                </form>
                <p data-spec-reply class="project-spec-reply" hidden></p>
                <p data-spec-message class="project-editor-error" hidden></p>
            </section>
            <aside class="project-agents-flow" data-agent-flow>
                <h2>Flux d'exécution</h2>
            </aside>
        </div>
        <div class="project-agents project-agent-menu" data-project-panel="agent" hidden>
            <aside class="project-agents-list">
                <h2>Agents</h2>
                <div data-editor-agents>Chargement…</div>
            </aside>
            <section class="project-agents-sheet" data-editor-behavior>
                <p class="project-agent-empty">Choisis un agent pour lire son comportement.</p>
            </section>
        </div>
    </div>
    <?php
}

require_once __DIR__ . '/../includes/footer.php';
