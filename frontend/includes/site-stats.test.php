<?php
require_once __DIR__ . '/site-stats.php';

function gdriStatsAssert($condition, $message) {
    if (!$condition) {
        fwrite(STDERR, $message . PHP_EOL);
        exit(1);
    }
}

gdriStatsAssert(gdriIsLikelyBot('') === true, 'agent vide = robot');
gdriStatsAssert(gdriIsLikelyBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0') === false, 'navigateur = humain');
gdriStatsAssert(gdriIsLikelyBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)') === true, 'googlebot = robot');

gdriStatsAssert(gdriCleanVisitPath('/gdri/frontend/index.php?x=1') === '/gdri/frontend/index.php', 'retire la query');
gdriStatsAssert(gdriCleanVisitPath('/assets/css/main.css') === '', 'ignore les fichiers');
gdriStatsAssert(gdriCleanVisitPath('https://exemple.fr') === '', 'refuse une URL absolue');

gdriStatsAssert(gdriModuleFromPath('/gdri/frontend/pages/modules/ugap.php') === 'UGAP', 'module ugap');
gdriStatsAssert(gdriModuleFromPath('/modules/annuaire/frontend/index.php') === 'Annuaire', 'module annuaire');
gdriStatsAssert(gdriModuleFromPath('/gdri/frontend/pages/audit.php') === '', 'page contact sans module');

$_SERVER['REMOTE_ADDR'] = '203.0.113.8';
unset($_SERVER['HTTP_X_FORWARDED_FOR']);
gdriStatsAssert(gdriClientIp() === '203.0.113.8', 'ip directe');

$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
$_SERVER['HTTP_X_FORWARDED_FOR'] = '198.51.100.20, 10.0.0.1';
gdriStatsAssert(gdriClientIp() === '198.51.100.20', 'ip derriere un proxy local');

echo "site-stats.test.php ok\n";
