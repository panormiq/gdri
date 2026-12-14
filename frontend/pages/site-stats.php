<?php
/**
 * Statistiques de fréquentation du site.
 */

require_once '../config/config.php';
require_once '../auth/session.php';
require_once '../includes/functions.php';
require_once '../config/database.php';
require_once '../includes/site-stats.php';

if (!hasRole(ROLE_ADMIN_GDRI)) {
    redirect(url('pages/dashboard.php'));
}

$days = gdriStatsPeriodDays($_GET['days'] ?? 30);
$connexion = (string) ($_GET['connexion'] ?? 'tous');
if (!in_array($connexion, ['tous', 'connectes', 'anonymes'], true)) {
    $connexion = 'tous';
}
$stats = [
    'days' => $days,
    'human_views' => 0,
    'human_visitors' => 0,
    'bot_views' => 0,
    'connected_users' => 0,
    'connected_views' => 0,
    'visitors_connected' => 0,
    'visitors_anonymous' => 0,
    'visitors' => [],
    'entreprises' => [],
    'modules' => [],
    'pages' => [],
];
$statsError = '';
try {
    $stats = gdriSiteStats($days);
} catch (Exception $e) {
    $statsError = 'Les statistiques n’ont pas pu être chargées.';
    error_log('Stats site : ' . $e->getMessage());
}

$page_title = 'Statistiques du site';
$extra_styles = [url('assets/css/site-stats.css')];
require_once '../includes/header.php';

function gdriStatsLink($days, $current, $connexion) {
    $class = $days === $current ? 'is-active' : '';
    $label = $days . ' jours';
    $href = url('pages/site-stats.php') . '?days=' . $days . '&connexion=' . urlencode($connexion);
    return '<a class="' . $class . '" href="' . htmlspecialchars($href) . '">' . $label . '</a>';
}

function gdriConnexionLink($value, $label, $current, $days) {
    $class = $value === $current ? 'is-active' : '';
    $href = url('pages/site-stats.php') . '?days=' . $days . '&connexion=' . urlencode($value);
    return '<a class="' . $class . '" href="' . htmlspecialchars($href) . '">' . $label . '</a>';
}
?>

<div class="site-stats">
    <div class="site-stats-head">
        <div>
            <h1>Statistiques du site</h1>
            <p>Visiteurs humains, comptes connectés, entreprises et modules. Les robots sont comptés à part.</p>
        </div>
        <nav class="site-stats-periods" aria-label="Période">
            <?php echo gdriStatsLink(7, $days, $connexion); ?>
            <?php echo gdriStatsLink(30, $days, $connexion); ?>
            <?php echo gdriStatsLink(90, $days, $connexion); ?>
        </nav>
    </div>

    <?php if ($statsError !== ''): ?>
        <p class="site-stats-error"><?php echo htmlspecialchars($statsError); ?></p>
    <?php endif; ?>

    <section class="site-stats-cards">
        <article>
            <span>Visiteurs humains</span>
            <strong><?php echo (int) $stats['human_visitors']; ?></strong>
            <small><?php echo (int) $stats['human_views']; ?> pages vues</small>
        </article>
        <article>
            <span>Utilisateurs connectés</span>
            <strong><?php echo (int) $stats['connected_users']; ?></strong>
            <small><?php echo (int) $stats['connected_views']; ?> pages vues</small>
        </article>
        <article>
            <span>Entreprises vues</span>
            <strong><?php echo count($stats['entreprises']); ?></strong>
            <small>parmi les comptes connectés</small>
        </article>
        <article>
            <span>Passages de robots</span>
            <strong><?php echo (int) $stats['bot_views']; ?></strong>
            <small>non inclus dans les visiteurs</small>
        </article>
    </section>

    <section>
        <div class="site-stats-section-head">
            <h2>Le visiteur s’est-il connecté ?</h2>
            <nav class="site-stats-periods" aria-label="Connexion">
                <?php echo gdriConnexionLink('tous', 'Tous', $connexion, $days); ?>
                <?php echo gdriConnexionLink('connectes', 'Connectés (' . (int) $stats['visitors_connected'] . ')', $connexion, $days); ?>
                <?php echo gdriConnexionLink('anonymes', 'Non connectés (' . (int) $stats['visitors_anonymous'] . ')', $connexion, $days); ?>
            </nav>
        </div>
        <?php
        $shownVisitors = array_values(array_filter($stats['visitors'], function ($visitor) use ($connexion) {
            if ($connexion === 'connectes') {
                return !empty($visitor['connected']);
            }
            if ($connexion === 'anonymes') {
                return empty($visitor['connected']);
            }
            return true;
        }));
        ?>
        <?php if (!$shownVisitors): ?>
            <p class="site-stats-empty">Aucun visiteur dans ce filtre sur cette période.</p>
        <?php else: ?>
            <table class="site-stats-visitors">
                <thead>
                    <tr>
                        <th>Connexion</th>
                        <th>Compte</th>
                        <th>Entreprise</th>
                        <th>IP</th>
                        <th>Dernière page</th>
                        <th>Vu le</th>
                        <th>Pages</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($shownVisitors as $visitor): ?>
                        <tr>
                            <td>
                                <?php if (!empty($visitor['connected'])): ?>
                                    <span class="site-stats-badge site-stats-badge--on">Connecté</span>
                                <?php else: ?>
                                    <span class="site-stats-badge">Non connecté</span>
                                <?php endif; ?>
                            </td>
                            <td><?php echo htmlspecialchars($visitor['email'] !== '' ? $visitor['email'] : '—'); ?></td>
                            <td><?php echo htmlspecialchars($visitor['entreprise'] !== '' ? $visitor['entreprise'] : '—'); ?></td>
                            <td><?php echo htmlspecialchars($visitor['ip'] !== '' ? $visitor['ip'] : '—'); ?></td>
                            <td><?php echo htmlspecialchars($visitor['page'] !== '' ? $visitor['page'] : $visitor['path']); ?></td>
                            <td><?php echo htmlspecialchars($visitor['seen']); ?></td>
                            <td><?php echo (int) $visitor['views']; ?></td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        <?php endif; ?>
    </section>

    <div class="site-stats-grid">
        <section>
            <h2>D’où viennent les connectés</h2>
            <?php if (!$stats['entreprises']): ?>
                <p class="site-stats-empty">Aucun compte connecté sur cette période.</p>
            <?php else: ?>
                <table>
                    <thead>
                        <tr><th>Entreprise</th><th>Comptes</th><th>Pages</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($stats['entreprises'] as $row): ?>
                            <tr>
                                <td><?php echo htmlspecialchars($row['name']); ?></td>
                                <td><?php echo (int) $row['users']; ?></td>
                                <td><?php echo (int) $row['views']; ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            <?php endif; ?>
        </section>

        <section>
            <h2>Modules les plus utilisés</h2>
            <?php if (!$stats['modules']): ?>
                <p class="site-stats-empty">Aucun module ouvert sur cette période.</p>
            <?php else: ?>
                <table>
                    <thead>
                        <tr><th>Module</th><th>Visiteurs</th><th>Pages</th></tr>
                    </thead>
                    <tbody>
                        <?php foreach ($stats['modules'] as $row): ?>
                            <tr>
                                <td><?php echo htmlspecialchars($row['name']); ?></td>
                                <td><?php echo (int) $row['visitors']; ?></td>
                                <td><?php echo (int) $row['views']; ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            <?php endif; ?>
        </section>
    </div>

    <section>
        <h2>Pages les plus vues</h2>
        <?php if (!$stats['pages']): ?>
            <p class="site-stats-empty">Les visites commencent à compter à partir de maintenant.</p>
        <?php else: ?>
            <table>
                <thead>
                    <tr><th>Page</th><th>Chemin</th><th>Vues</th></tr>
                </thead>
                <tbody>
                    <?php foreach ($stats['pages'] as $row): ?>
                        <tr>
                            <td><?php echo htmlspecialchars($row['page'] !== '' ? $row['page'] : 'Sans titre'); ?></td>
                            <td><?php echo htmlspecialchars($row['path']); ?></td>
                            <td><?php echo (int) $row['views']; ?></td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        <?php endif; ?>
    </section>
</div>

<?php require_once '../includes/footer.php'; ?>
