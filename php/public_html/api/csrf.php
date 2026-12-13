<?php
declare(strict_types=1);

/**
 * GET /api/csrf.php — issues (or reissues) a double-submit CSRF token.
 * The token is readable by same-origin JavaScript and echoed back in the
 * X-CSRF-Token header or a hidden form field.
 */

require __DIR__ . '/../../private/lib/bootstrap.php';

archgrid_security_headers();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit;
}

$token = csrf_token();

json_response(['ok' => true, 'token' => $token]);
