<?php
declare(strict_types=1);

/**
 * GET /healthz.php — minimal liveness probe.
 * Deliberately reveals nothing: no version strings, no paths, no database names.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

$ok = true;

try {
    require __DIR__ . '/../private/lib/bootstrap.php';
    $pdo = db();
    $pdo->query('SELECT 1');
} catch (Throwable $e) {
    error_log('[archgrid] healthz check failed: ' . $e->getMessage());
    $ok = false;
}

http_response_code($ok ? 200 : 503);
echo json_encode(['status' => $ok ? 'ok' : 'degraded']);
