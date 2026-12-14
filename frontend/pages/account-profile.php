<?php
/**
 * Mon compte – Mes données (profil)
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../auth/session.php';
require_once __DIR__ . '/../includes/functions.php';
require_once __DIR__ . '/../includes/jwt-helper.php';
require_once __DIR__ . '/../includes/entity-console-nav.php';

if (!isLoggedIn()) {
    redirect(url('index.php'));
}

function accountApi($method, $path, $payload = null) {
    $token = getJWTToken();
    $apiBase = rtrim(getApiBaseUrl(), '/');
    if (!$token || $apiBase === '') {
        return ['ok' => false, 'message' => 'Connexion à l\'API impossible.'];
    }
    $ch = curl_init($apiBase . $path);
    $headers = [
        'Authorization: Bearer ' . $token,
        'Accept: application/json',
        'Content-Type: application/json'
    ];
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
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
    $ok = $code >= 200 && $code < 300 && ($body['success'] ?? false);
    return [
        'ok' => $ok,
        'message' => (string) ($body['message'] ?? ($ok ? 'Enregistré.' : 'Enregistrement impossible.')),
        'data' => is_array($body['data'] ?? null) ? $body['data'] : []
    ];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = (string) ($_POST['action'] ?? '');
    if ($action === 'profile') {
        $result = accountApi('PUT', '/users/me', [
            'prenom' => (string) ($_POST['prenom'] ?? ''),
            'nom' => (string) ($_POST['nom'] ?? ''),
            'email' => (string) ($_POST['email'] ?? ''),
            'telephone' => (string) ($_POST['telephone'] ?? '')
        ]);
        if ($result['ok'] && !empty($result['data']['email'])) {
            $_SESSION['user_email'] = (string) $result['data']['email'];
        }
        $_SESSION['account_flash'] = [
            'type' => $result['ok'] ? 'success' : 'danger',
            'text' => $result['message']
        ];
    } elseif ($action === 'password') {
        $result = accountApi('PUT', '/users/me/password', [
            'currentPassword' => (string) ($_POST['currentPassword'] ?? ''),
            'newPassword' => (string) ($_POST['newPassword'] ?? ''),
            'confirmPassword' => (string) ($_POST['confirmPassword'] ?? '')
        ]);
        $_SESSION['account_flash'] = [
            'type' => $result['ok'] ? 'success' : 'danger',
            'text' => $result['message']
        ];
    }
    redirect(url('pages/account-profile.php'));
}

$loaded = accountApi('GET', '/users/me');
$profile = $loaded['data'];
$flash = $_SESSION['account_flash'] ?? null;
unset($_SESSION['account_flash']);

$page_title = 'Mes données';
require_once __DIR__ . '/../includes/header.php';
renderConsoleLayoutStart(
    'Mes données',
    'Gérez vos informations personnelles (email, mot de passe, etc.).',
    ['compact' => true]
);

function field($name, $label, $value, $type = 'text', $extra = '') {
    $id = 'account-' . $name;
    echo '<div class="form-group">';
    echo '<label for="' . htmlspecialchars($id) . '">' . htmlspecialchars($label) . '</label>';
    echo '<input id="' . htmlspecialchars($id) . '" name="' . htmlspecialchars($name) . '" type="' . htmlspecialchars($type) . '" value="' . htmlspecialchars((string) $value) . '" ' . $extra . '>';
    echo '</div>';
}
?>

<?php if (!$loaded['ok']): ?>
    <div class="alert alert-danger"><?= htmlspecialchars($loaded['message']) ?></div>
<?php endif; ?>
<?php if (is_array($flash)): ?>
    <div class="alert alert-<?= $flash['type'] === 'success' ? 'success' : 'danger' ?>"><?= htmlspecialchars($flash['text']) ?></div>
<?php endif; ?>

<form method="post" class="contact-form" style="margin-bottom:1.5rem;" autocomplete="off">
    <input type="hidden" name="action" value="profile">
    <h2 style="margin-top:0;">Identité</h2>
    <?php
    field('prenom', 'Prénom', $profile['prenom'] ?? '', 'text', 'maxlength="80" autocomplete="given-name"');
    field('nom', 'Nom', $profile['nom'] ?? '', 'text', 'maxlength="80" autocomplete="family-name"');
    field('email', 'E-mail', $profile['email'] ?? ($_SESSION['user_email'] ?? ''), 'email', 'maxlength="160" required autocomplete="email"');
    field('telephone', 'Téléphone', $profile['telephone'] ?? '', 'tel', 'maxlength="30" autocomplete="tel"');
    ?>
    <button type="submit" class="btn btn-primary">Enregistrer</button>
</form>

<form method="post" class="contact-form" autocomplete="off">
    <input type="hidden" name="action" value="password">
    <h2 style="margin-top:0;">Mot de passe</h2>
    <?php
    field('currentPassword', 'Mot de passe actuel', '', 'password', 'required autocomplete="current-password"');
    field('newPassword', 'Nouveau mot de passe', '', 'password', 'required minlength="8" autocomplete="new-password"');
    field('confirmPassword', 'Confirmer le nouveau mot de passe', '', 'password', 'required minlength="8" autocomplete="new-password"');
    ?>
    <button type="submit" class="btn btn-primary">Modifier le mot de passe</button>
</form>

<?php
renderConsoleLayoutEnd();
require_once __DIR__ . '/../includes/footer.php';
