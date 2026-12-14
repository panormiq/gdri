<?php
/**
 * Raccourcis d'apps favorites — accueil Mon espace.
 */

const HOME_SHORTCUT_MAX = 8;

function homeShortcutsApi($method, $path, $payload = null) {
    $token = function_exists('getJWTToken') ? getJWTToken() : '';
    $apiBase = function_exists('getApiBaseUrl') ? rtrim(getApiBaseUrl(), '/') : '';
    if (!$token || $apiBase === '') {
        return ['ok' => false, 'message' => 'Connexion à l\'API impossible.', 'data' => []];
    }
    $ch = curl_init($apiBase . $path);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Authorization: Bearer ' . $token,
        'Accept: application/json',
        'Content-Type: application/json',
    ]);
    curl_setopt($ch, CURLOPT_TIMEOUT, 20);
    if ($payload !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
    }
    $raw = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $body = json_decode((string) $raw, true);
    if (!is_array($body)) {
        $body = [];
    }
    return [
        'ok' => $code >= 200 && $code < 300 && !empty($body['success']),
        'message' => (string) ($body['message'] ?? 'Enregistrement impossible.'),
        'data' => is_array($body['data'] ?? null) ? $body['data'] : [],
    ];
}

function loadUserHomeShortcuts() {
    $result = homeShortcutsApi('GET', '/users/me/home-shortcuts');
    $data = $result['data'];
    $ids = [];
    if (is_array($data['ids'] ?? null)) {
        foreach ($data['ids'] as $id) {
            $id = strtolower(trim((string) $id));
            if ($id !== '') {
                $ids[] = $id;
            }
        }
    }
    return [
        'ok' => !empty($result['ok']),
        'configured' => !empty($data['configured']),
        'ids' => $ids,
    ];
}

function saveUserHomeShortcuts(array $ids) {
    return homeShortcutsApi('PUT', '/users/me/home-shortcuts', [
        'ids' => array_values($ids),
    ]);
}

function defaultHomeShortcutIds(array $apps) {
    $available = [];
    foreach ($apps as $app) {
        $id = strtolower(trim((string) ($app['id'] ?? '')));
        if ($id !== '') {
            $available[$id] = true;
        }
    }
    $prefer = ['annuaire', 'ugap', 'gderpi', 'prospect', 'pm', 'chat', 'doc-hub', 'parc'];
    $ids = [];
    foreach ($prefer as $id) {
        if (!isset($available[$id])) {
            continue;
        }
        $ids[] = $id;
        unset($available[$id]);
        if (count($ids) >= 4) {
            return $ids;
        }
    }
    foreach (array_keys($available) as $id) {
        $ids[] = $id;
        if (count($ids) >= 4) {
            break;
        }
    }
    return $ids;
}

function homeShortcutApps(array $apps, array $ids) {
    $byId = [];
    foreach ($apps as $app) {
        $id = strtolower(trim((string) ($app['id'] ?? '')));
        if ($id !== '') {
            $byId[$id] = $app;
        }
    }
    $out = [];
    foreach ($ids as $id) {
        $id = strtolower(trim((string) $id));
        if (isset($byId[$id])) {
            $out[] = $byId[$id];
        }
    }
    return $out;
}

function renderUserHomeShortcuts(array $apps, array $selectedIds, $editing, $flash = null, $configured = true, $loadOk = true) {
    $selected = [];
    foreach ($selectedIds as $id) {
        $selected[strtolower(trim((string) $id))] = true;
    }
    $cards = homeShortcutApps($apps, $selectedIds);
    ?>
    <div class="user-workspace-guide">
        <?php if (is_array($flash) && !empty($flash['text'])): ?>
            <div class="alert alert-<?= ($flash['type'] ?? '') === 'success' ? 'success' : 'danger' ?>">
                <?= htmlspecialchars((string) $flash['text']) ?>
            </div>
        <?php endif; ?>

        <?php if ($editing): ?>
            <?php if (!$apps): ?>
                <p class="user-workspace-guide__lead">Aucune application n'est activée pour votre compte.</p>
                <a class="btn btn-outline" href="<?= htmlspecialchars(url('pages/dashboard.php')) ?>">Retour à l'accueil</a>
            <?php else: ?>
                <form method="post" id="homeShortcutsForm" class="home-shortcuts-form" autocomplete="off">
                    <input type="hidden" name="action" value="home-shortcuts">
                    <p class="user-workspace-guide__lead">
                        Cochez jusqu'à <?= (int) HOME_SHORTCUT_MAX ?> applications. Elles s'ouvrent depuis l'accueil.
                    </p>
                    <div class="home-shortcuts-pick">
                        <?php foreach ($apps as $app): ?>
                            <?php
                                $id = strtolower(trim((string) ($app['id'] ?? '')));
                                if ($id === '') {
                                    continue;
                                }
                                $inputId = 'home-shortcut-' . preg_replace('/[^a-z0-9-]/', '', $id);
                            ?>
                            <label class="home-shortcuts-pick__item" for="<?= htmlspecialchars($inputId) ?>">
                                <input type="checkbox"
                                       id="<?= htmlspecialchars($inputId) ?>"
                                       name="apps[]"
                                       value="<?= htmlspecialchars($id) ?>"
                                       <?= isset($selected[$id]) ? 'checked' : '' ?>>
                                <span class="home-shortcuts-pick__icon" aria-hidden="true"><?= $app['icon'] ?? '📱' ?></span>
                                <span class="home-shortcuts-pick__title"><?= htmlspecialchars((string) ($app['title'] ?? $id)) ?></span>
                            </label>
                        <?php endforeach; ?>
                    </div>
                    <p id="homeShortcutsLimit" class="home-shortcuts-form__limit" hidden>
                        <?= (int) HOME_SHORTCUT_MAX ?> raccourcis maximum. Décochez-en un pour en ajouter un autre.
                    </p>
                    <div class="home-shortcuts-form__actions">
                        <button type="submit" class="btn btn-primary">Enregistrer</button>
                        <a class="btn btn-outline" href="<?= htmlspecialchars(url('pages/dashboard.php')) ?>">Annuler</a>
                    </div>
                </form>
                <script>
                (function () {
                    var form = document.getElementById('homeShortcutsForm');
                    if (!form) return;
                    var boxes = form.querySelectorAll('input[type="checkbox"][name="apps[]"]');
                    var note = document.getElementById('homeShortcutsLimit');
                    var max = <?= (int) HOME_SHORTCUT_MAX ?>;
                    function sync() {
                        var checked = 0;
                        boxes.forEach(function (box) { if (box.checked) checked++; });
                        boxes.forEach(function (box) {
                            box.disabled = !box.checked && checked >= max;
                        });
                        if (note) note.hidden = checked < max;
                    }
                    boxes.forEach(function (box) { box.addEventListener('change', sync); });
                    sync();
                })();
                </script>
            <?php endif; ?>
        <?php else: ?>
            <?php if (!$loadOk && $cards): ?>
                <p class="user-workspace-guide__lead">
                    Les raccourcis enregistrés sont momentanément indisponibles. Voici une proposition.
                </p>
            <?php elseif (!$configured && $cards): ?>
                <p class="user-workspace-guide__lead">
                    Proposition : vos premières apps. Paramétrez pour choisir les vôtres.
                </p>
            <?php elseif (!$cards): ?>
                <p class="user-workspace-guide__lead">
                    <?= $apps
                        ? 'Aucun raccourci pour l\'instant. Paramétrez vos apps favorites.'
                        : 'Aucune application n\'est activée pour votre compte.' ?>
                </p>
            <?php else: ?>
                <p class="user-workspace-guide__lead">Ouvrez une app, ou paramétrez la liste.</p>
            <?php endif; ?>
            <?php if ($cards): ?>
                <div class="hub-cards-grid user-workspace-guide__grid">
                    <?php foreach ($cards as $card): ?>
                        <a href="<?= htmlspecialchars((string) ($card['url'] ?? '#')) ?>" class="card user-workspace-guide__card">
                            <div class="card-icon"><?= $card['icon'] ?? '📱' ?></div>
                            <h3 class="card-title"><?= htmlspecialchars((string) ($card['title'] ?? '')) ?></h3>
                            <p class="card-description"><?= htmlspecialchars((string) ($card['description'] ?? '')) ?></p>
                            <span class="btn btn-primary btn-sm" style="margin-top:0.75rem;">Ouvrir</span>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        <?php endif; ?>
    </div>
    <?php
}
