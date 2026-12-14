<?php
/**
 * Notes vocales — mémo dicté, ou réunion avec les voix enregistrées.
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

$page_title = 'Notes vocales';
$assetBase = '/modules/voice/frontend';
$jwt_token = getJWTToken();
$api_base_url = rtrim(getApiBaseUrl(), '/');
$cssPath = __DIR__ . '/../../../modules/voice/frontend/assets/css/voice.css';
$jsApp = __DIR__ . '/../../../modules/voice/frontend/assets/js/voice-app.js';
$jsApi = __DIR__ . '/../../../modules/voice/frontend/assets/js/voice-api.js';
$jsRec = __DIR__ . '/../../../modules/voice/frontend/assets/js/voice-recorder.js';

require_once '../../includes/header.php';
renderConsoleLayoutStart(
    'Notes vocales',
    'Un mémo devient une note. Une réunion reconnaît les voix enregistrées au préalable.'
);
?>

<link rel="stylesheet" href="<?= htmlspecialchars($assetBase) ?>/assets/css/voice.css?v=<?= (int) @filemtime($cssPath) ?>">

<div class="voice-app" id="voice-app">
    <div class="voice-modes" role="tablist" aria-label="Mode">
        <button type="button" class="voice-mode is-active" data-voice-mode="memo">Mémo</button>
        <button type="button" class="voice-mode" data-voice-mode="meeting">Réunion</button>
    </div>
    <p id="voice-engine" class="voice-engine">Vérification du moteur de transcription…</p>

    <section id="voice-panel-memo" class="voice-panel">
        <div class="voice-work">
            <div class="voice-card">
                <h2>Nouveau mémo</h2>
                <label>Titre
                    <input id="memo-title" maxlength="160" placeholder="Laissé vide, un titre est mis à la date">
                </label>
                <div class="voice-record-row">
                    <button type="button" class="btn btn-primary" id="memo-record">Enregistrer</button>
                    <button type="button" class="btn btn-outline" id="memo-stop" hidden>Stop</button>
                    <span id="memo-timer" class="voice-timer">00:00</span>
                </div>
                <label class="voice-import">ou importer un audio
                    <input id="memo-file" type="file" accept="audio/*,video/webm">
                </label>
                <p id="memo-status" class="voice-status"></p>
            </div>
            <aside class="voice-list">
                <h2>Notes enregistrées</h2>
                <div id="memo-list"><p class="voice-hint">Chargement…</p></div>
            </aside>
        </div>
    </section>

    <section id="voice-panel-meeting" class="voice-panel" hidden>
        <div class="voice-work voice-work--meeting">
            <div class="voice-card">
                <h2>Voix des personnes</h2>
                <p class="voice-hint">Chaque personne parle environ 8 secondes, seule. Cette voix sert ensuite à la reconnaître.</p>
                <label>Nom
                    <input id="speaker-name" maxlength="80" placeholder="Claire Martin">
                </label>
                <div class="voice-record-row">
                    <button type="button" class="btn btn-primary" id="speaker-record">Enregistrer la voix</button>
                    <button type="button" class="btn btn-outline" id="speaker-stop" hidden>Stop</button>
                    <span id="speaker-timer" class="voice-timer">00:00</span>
                </div>
                <p id="speaker-status" class="voice-status"></p>
                <div id="speaker-list"></div>
            </div>
            <div class="voice-card">
                <h2>Compte-rendu</h2>
                <p class="voice-hint">Cochez qui est dans la pièce, puis lancez l'enregistrement.</p>
                <label>Titre
                    <input id="meeting-title" maxlength="160" placeholder="Réunion client">
                </label>
                <div id="meeting-people" class="voice-people"></div>
                <div class="voice-record-row">
                    <button type="button" class="btn btn-primary" id="meeting-record">Enregistrer la réunion</button>
                    <button type="button" class="btn btn-outline" id="meeting-stop" hidden>Stop</button>
                    <span id="meeting-timer" class="voice-timer">00:00</span>
                </div>
                <label class="voice-import">ou importer un audio
                    <input id="meeting-file" type="file" accept="audio/*,video/webm">
                </label>
                <p id="meeting-status" class="voice-status"></p>
            </div>
            <aside class="voice-list">
                <h2>Réunions</h2>
                <div id="meeting-list"><p class="voice-hint">Chargement…</p></div>
            </aside>
        </div>
    </section>

    <section id="voice-detail" class="voice-detail" hidden>
        <h2 id="voice-detail-heading">Enregistrement</h2>
        <label>Titre
            <input id="voice-detail-title" maxlength="160">
        </label>
        <label>Texte
            <textarea id="voice-detail-text" rows="12"></textarea>
        </label>
        <audio id="voice-detail-audio" controls></audio>
        <p id="voice-detail-meta" class="voice-hint"></p>
        <div class="voice-record-row">
            <button type="button" class="btn btn-primary" id="voice-detail-save">Enregistrer le texte</button>
            <button type="button" class="btn btn-outline" id="voice-detail-retry">Relancer la transcription</button>
            <button type="button" class="btn btn-outline" id="voice-detail-delete">Supprimer</button>
        </div>
        <p id="voice-detail-status" class="voice-status"></p>
    </section>
</div>

<script>
window.VOICE_CONFIG = {
    apiBase: <?= json_encode($api_base_url, JSON_UNESCAPED_UNICODE) ?>,
    jwt: <?= json_encode($jwt_token, JSON_UNESCAPED_UNICODE) ?>
};
</script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/voice-api.js?v=<?= (int) @filemtime($jsApi) ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/voice-recorder.js?v=<?= (int) @filemtime($jsRec) ?>"></script>
<script src="<?= htmlspecialchars($assetBase) ?>/assets/js/voice-app.js?v=<?= (int) @filemtime($jsApp) ?>"></script>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
