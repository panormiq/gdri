<?php
/**
 * Enregistre une vue de page, visiteur anonyme ou compte connecté.
 */

require_once '../config/config.php';
require_once '../config/database.php';
require_once '../includes/functions.php';
require_once 'session.php';
require_once '../includes/site-stats.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Méthode non autorisée']);
    exit;
}

$host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$referer = (string) ($_SERVER['HTTP_REFERER'] ?? '');
if ($origin !== '' && stripos($origin, $host) === false) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Origine refusée']);
    exit;
}
if ($origin === '' && $referer !== '' && stripos($referer, $host) === false) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Origine refusée']);
    exit;
}

$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Données invalides']);
    exit;
}

try {
    $saved = gdriRecordSiteVisit($input['path'] ?? '', $input['page'] ?? '');
    echo json_encode(['success' => (bool) $saved]);
} catch (Exception $e) {
    error_log('Visite site : ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Enregistrement impossible']);
}
