<?php
/**
 * Téléchargement de l'app Relation, réservé à une session ouverte.
 * Le fichier attendu : apps/relation-tel/dist/relation.apk
 */

require_once '../../config/config.php';
require_once '../../auth/session.php';
require_once '../../includes/functions.php';

if (!hasRole(ROLE_ADMIN_GDRI) && !hasRole(ROLE_ADMIN_ENTITY) && !hasRole(ROLE_USER_ENTITY)) {
    redirect(url('pages/dashboard.php'));
}

$root = realpath(__DIR__ . '/../../../apps/relation-tel/dist');
$file = $root ? $root . DIRECTORY_SEPARATOR . 'relation.apk' : '';
$ready = $file !== '' && is_file($file);
$versionFile = $root ? $root . DIRECTORY_SEPARATOR . 'version.json' : '';
$relationVersion = array('versionCode' => 0, 'versionName' => '', 'notes' => '');
if ($versionFile !== '' && is_file($versionFile)) {
    $decoded = json_decode((string) file_get_contents($versionFile), true);
    if (is_array($decoded)) {
        $relationVersion['versionCode'] = (int) ($decoded['versionCode'] ?? 0);
        $relationVersion['versionName'] = trim((string) ($decoded['versionName'] ?? ''));
        $relationVersion['notes'] = trim((string) ($decoded['notes'] ?? ''));
    }
}

$apkName = 'relation.apk';
$versionLabel = trim((string) $relationVersion['versionName']);
$versionLabel = preg_replace('/[^0-9A-Za-z._-]/', '', $versionLabel);
if ($versionLabel === '' && $relationVersion['versionCode'] > 0) {
    $versionLabel = (string) $relationVersion['versionCode'];
}
if ($versionLabel !== '') {
    $apkName = 'relation-' . $versionLabel . '.apk';
}

if ($ready && isset($_GET['fichier'])) {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    ini_set('zlib.output_compression', '0');
    header('Content-Type: application/vnd.android.package-archive');
    header('Content-Disposition: attachment; filename="' . $apkName . '"');
    header('Content-Length: ' . (string) filesize($file));
    header('Content-Encoding: identity');
    header('X-Content-Type-Options: nosniff');
    readfile($file);
    exit;
}

$page_title = 'App Relation';
require_once '../../includes/header.php';
require_once '../../includes/entity-console-nav.php';
renderConsoleLayoutStart('App Relation', 'Installation sur les téléphones de l\'équipe.');
?>

<div class="prospect-app">
    <?php if ($ready): ?>
        <p>Installez le fichier. L'app appelle directement <code>https://www.gdr-innovation.fr/api</code>. Il n'y a plus d'adresse à saisir.</p>
        <p><a class="btn btn-primary" href="relation-apk.php?fichier=1">Télécharger <?= htmlspecialchars($apkName) ?></a></p>
    <?php else: ?>
        <p>Le lien est en place, le fichier n'est pas encore déposé. Android Studio doit produire l'APK, puis il se copie ici :</p>
        <p><code>apps/relation-tel/dist/relation.apk</code></p>
        <p>Rechargez cette page ensuite : le bouton de téléchargement apparaîtra.</p>
    <?php endif; ?>
    <?php if ($relationVersion['versionCode'] > 0): ?>
        <p>Version publiée : <?= htmlspecialchars($relationVersion['versionName'] !== '' ? $relationVersion['versionName'] : (string) $relationVersion['versionCode']) ?><?= $relationVersion['notes'] !== '' ? ' — ' . htmlspecialchars($relationVersion['notes']) : '' ?>.</p>
    <?php endif; ?>
    <p>Le premier téléphone s'installe depuis cette page. Ensuite, à l'ouverture, l'app compare sa version. Si le numéro a augmenté, elle propose la mise à jour : un appui, puis la confirmation d'Android.</p>
    <p>Pour publier : augmentez <code>versionCode</code> dans l'app et le même nombre dans <code>apps/relation-tel/dist/version.json</code>, puis remplacez <code>relation.apk</code>.</p>
    <p><a href="prospect.php">Retour à Relation</a></p>
</div>

<?php
renderConsoleLayoutEnd();
require_once '../../includes/footer.php';
