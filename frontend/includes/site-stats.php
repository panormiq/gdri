<?php
/**
 * Relevés de visites du site public et des espaces connectés.
 */

function gdriIsLikelyBot($userAgent) {
    $ua = strtolower(trim((string) $userAgent));
    if ($ua === '') {
        return true;
    }
    return (bool) preg_match(
        '/bot|crawl|spider|slurp|preview|wget|curl\/|python-|headless|facebookexternalhit|whatsapp|telegrambot|pingdom|uptimerobot|semrush|ahrefs|petalbot|bytespider|gptbot|claudebot|amazonbot/',
        $ua
    );
}

function gdriCleanVisitPath($path) {
    $path = trim((string) $path);
    if ($path === '' || strlen($path) > 300 || strpos($path, '..') !== false) {
        return '';
    }
    $path = explode('?', $path, 2)[0];
    $path = explode('#', $path, 2)[0];
    if ($path === '' || $path[0] !== '/') {
        return '';
    }
    if (preg_match('/\.(css|js|png|jpe?g|gif|webp|svg|ico|map|woff2?)$/i', $path)) {
        return '';
    }
    return $path;
}

function gdriModuleFromPath($path) {
    $path = strtolower(gdriCleanVisitPath($path));
    if ($path === '') {
        return '';
    }
    $known = [
        '/ugap' => 'UGAP',
        '/gderpi' => 'GDERPI',
        '/annuaire' => 'Annuaire',
        '/banque' => 'Banque',
        '/doc-hub' => 'Documents',
        '/doc-template' => 'Documents',
        '/document-editor' => 'Documents',
        '/media-studio' => 'Studio média',
        '/workflow' => 'Workflow',
        '/prospect' => 'Prospects',
        '/facebook' => 'Facebook',
        '/modules/chat' => 'Chat',
        '/pages/modules/chat' => 'Chat',
        '/parc' => 'Parc',
        '/pages/modules/pm' => 'Suivi de projet',
        '/modules/pm' => 'Suivi de projet',
        '/mail' => 'Mail',
    ];
    foreach ($known as $needle => $label) {
        if (strpos($path, $needle) !== false) {
            return $label;
        }
    }
    return '';
}

function gdriClientIp() {
    $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
    if (!filter_var($remote, FILTER_VALIDATE_IP)) {
        $remote = '';
    }
    $remoteIsProxy = $remote === '' || !filter_var(
        $remote,
        FILTER_VALIDATE_IP,
        FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
    );
    if ($remoteIsProxy) {
        $forwarded = (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
        foreach (explode(',', $forwarded) as $part) {
            $candidate = trim($part);
            if (filter_var($candidate, FILTER_VALIDATE_IP)) {
                return $candidate;
            }
        }
    }
    return $remote;
}

function gdriVisitVisitorId() {
    $existing = (string) ($_COOKIE['gdri_vid'] ?? '');
    if (preg_match('/^[a-f0-9]{32}$/', $existing)) {
        return $existing;
    }
    $id = bin2hex(random_bytes(16));
    setcookie('gdri_vid', $id, [
        'expires' => time() + 365 * 24 * 3600,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    return $id;
}

function gdriEntrepriseName($entrepriseId) {
    $entrepriseId = trim((string) $entrepriseId);
    if ($entrepriseId === '') {
        return '';
    }
    try {
        $db = getDatabase();
        $filter = preg_match('/^[a-f0-9]{24}$/i', $entrepriseId)
            ? ['_id' => new MongoDB\BSON\ObjectId($entrepriseId)]
            : ['_id' => $entrepriseId];
        $doc = $db->entities->findOne($filter, ['projection' => ['name' => 1]]);
        return trim((string) ($doc['name'] ?? ''));
    } catch (Exception $e) {
        return '';
    }
}

function gdriRecordSiteVisit($path, $pageTitle) {
    $path = gdriCleanVisitPath($path);
    if ($path === '' || strpos($path, 'site-visit.php') !== false) {
        return false;
    }

    $db = getDatabase();
    static $indexed = false;
    if (!$indexed) {
        try {
            $db->site_visits->createIndex(['created_at' => -1]);
            $db->site_visits->createIndex(['visitor_id' => 1, 'path' => 1, 'created_at' => -1]);
        } catch (Exception $e) {
            error_log('Index site_visits : ' . $e->getMessage());
        }
        $indexed = true;
    }

    $visitorId = gdriVisitVisitorId();
    $since = new MongoDB\BSON\UTCDateTime((int) ((time() - 20) * 1000));
    $recent = $db->site_visits->findOne([
        'visitor_id' => $visitorId,
        'path' => $path,
        'created_at' => ['$gte' => $since],
    ]);
    if ($recent) {
        return true;
    }

    $loggedIn = function_exists('isLoggedIn') && isLoggedIn();
    $entrepriseId = '';
    if ($loggedIn) {
        $entrepriseId = (string) ($_SESSION['currentEntrepriseId'] ?? ($_SESSION['entrepriseId'] ?? ''));
    }
    $userAgent = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');

    $db->site_visits->insertOne([
        'visitor_id' => $visitorId,
        'human' => !gdriIsLikelyBot($userAgent),
        'logged_in' => $loggedIn,
        'user_id' => $loggedIn ? (string) ($_SESSION['user_id'] ?? '') : '',
        'user_email' => $loggedIn ? (string) ($_SESSION['user_email'] ?? '') : '',
        'user_role' => $loggedIn ? (string) ($_SESSION['user_role'] ?? '') : '',
        'entreprise_id' => $entrepriseId,
        'entreprise_name' => $loggedIn ? gdriEntrepriseName($entrepriseId) : '',
        'path' => $path,
        'page' => mb_substr(trim((string) $pageTitle), 0, 180),
        'module' => gdriModuleFromPath($path),
        'ip' => gdriClientIp(),
        'created_at' => new MongoDB\BSON\UTCDateTime(),
    ]);
    return true;
}

function gdriStatsPeriodDays($days) {
    $days = (int) $days;
    return in_array($days, [7, 30, 90], true) ? $days : 30;
}

function gdriSiteStats($days) {
    $days = gdriStatsPeriodDays($days);
    $from = new MongoDB\BSON\UTCDateTime((int) ((time() - $days * 86400) * 1000));
    $db = getDatabase();
    $human = ['human' => true, 'created_at' => ['$gte' => $from]];
    $connected = ['human' => true, 'logged_in' => true, 'created_at' => ['$gte' => $from]];

    $entreprises = [];
    $entrepriseCursor = $db->site_visits->aggregate([
        ['$match' => $connected],
        ['$group' => [
            '_id' => '$entreprise_id',
            'name' => ['$first' => '$entreprise_name'],
            'views' => ['$sum' => 1],
            'users' => ['$addToSet' => '$user_email'],
        ]],
        ['$sort' => ['views' => -1]],
        ['$limit' => 12],
    ]);
    foreach ($entrepriseCursor as $row) {
        $users = array_values(array_filter((array) ($row['users'] ?? [])));
        $name = trim((string) ($row['name'] ?? ''));
        $entreprises[] = [
            'name' => $name !== '' ? $name : 'Entreprise non renseignée',
            'views' => (int) ($row['views'] ?? 0),
            'users' => count($users),
        ];
    }

    $modules = [];
    $moduleCursor = $db->site_visits->aggregate([
        ['$match' => array_merge($human, ['module' => ['$nin' => ['', null]]])],
        ['$group' => [
            '_id' => '$module',
            'views' => ['$sum' => 1],
            'visitors' => ['$addToSet' => '$visitor_id'],
        ]],
        ['$sort' => ['views' => -1]],
        ['$limit' => 12],
    ]);
    foreach ($moduleCursor as $row) {
        $modules[] = [
            'name' => (string) ($row['_id'] ?? ''),
            'views' => (int) ($row['views'] ?? 0),
            'visitors' => count((array) ($row['visitors'] ?? [])),
        ];
    }

    $visitors = [];
    $visitorCursor = $db->site_visits->aggregate([
        ['$match' => $human],
        ['$sort' => ['created_at' => -1]],
        ['$group' => [
            '_id' => '$visitor_id',
            'logged_in' => ['$max' => '$logged_in'],
            'emails' => ['$addToSet' => '$user_email'],
            'entreprises' => ['$addToSet' => '$entreprise_name'],
            'views' => ['$sum' => 1],
            'ip' => ['$first' => '$ip'],
            'last_page' => ['$first' => '$page'],
            'last_path' => ['$first' => '$path'],
            'last_at' => ['$first' => '$created_at'],
        ]],
        ['$sort' => ['last_at' => -1]],
        ['$limit' => 80],
    ]);
    foreach ($visitorCursor as $row) {
        $emails = array_values(array_filter(array_map('strval', (array) ($row['emails'] ?? []))));
        $names = array_values(array_filter(array_map('strval', (array) ($row['entreprises'] ?? []))));
        $lastAt = $row['last_at'] ?? null;
        $when = $lastAt instanceof MongoDB\BSON\UTCDateTime
            ? $lastAt->toDateTime()->setTimezone(new DateTimeZone('Europe/Paris'))->format('d/m/Y H:i')
            : '';
        $visitors[] = [
            'connected' => !empty($row['logged_in']),
            'email' => $emails[0] ?? '',
            'entreprise' => $names[0] ?? '',
            'views' => (int) ($row['views'] ?? 0),
            'ip' => (string) ($row['ip'] ?? ''),
            'page' => (string) ($row['last_page'] ?? ''),
            'path' => (string) ($row['last_path'] ?? ''),
            'seen' => $when,
        ];
    }

    $pages = [];
    $pageCursor = $db->site_visits->aggregate([
        ['$match' => $human],
        ['$group' => [
            '_id' => '$path',
            'page' => ['$first' => '$page'],
            'views' => ['$sum' => 1],
        ]],
        ['$sort' => ['views' => -1]],
        ['$limit' => 8],
    ]);
    foreach ($pageCursor as $row) {
        $pages[] = [
            'path' => (string) ($row['_id'] ?? ''),
            'page' => (string) ($row['page'] ?? ''),
            'views' => (int) ($row['views'] ?? 0),
        ];
    }

    return [
        'days' => $days,
        'human_views' => $db->site_visits->countDocuments($human),
        'human_visitors' => count($db->site_visits->distinct('visitor_id', $human)),
        'bot_views' => $db->site_visits->countDocuments(['human' => false, 'created_at' => ['$gte' => $from]]),
        'connected_users' => count(array_filter($db->site_visits->distinct('user_email', $connected))),
        'connected_views' => $db->site_visits->countDocuments($connected),
        'visitors_connected' => count($db->site_visits->distinct('visitor_id', $connected)),
        'visitors_anonymous' => count(array_diff(
            $db->site_visits->distinct('visitor_id', $human),
            $db->site_visits->distinct('visitor_id', $connected)
        )),
        'visitors' => $visitors,
        'entreprises' => $entreprises,
        'modules' => $modules,
        'pages' => $pages,
    ];
}
