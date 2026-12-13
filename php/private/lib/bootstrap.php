<?php
declare(strict_types=1);

/**
 * ARCHGRID STUDIO — backend bootstrap.
 *
 * Loads configuration from private/.env, sets hardened headers, exposes a single
 * PDO connection and small helpers used by the API, admin and cron scripts.
 * Nothing in here ever echoes an error to the client.
 */

const ARCHGRID_ROOT = __DIR__ . '/../..';      // deploy/ (public_html + private)
const ARCHGRID_PRIVATE = __DIR__ . '/..';      // deploy/private
const ARCHGRID_PUBLIC = ARCHGRID_ROOT . '/public_html';

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

function archgrid_load_env(string $path): void
{
    static $loaded = false;
    if ($loaded) {
        return;
    }
    $loaded = true;

    if (!is_readable($path)) {
        error_log('[archgrid] .env not readable at ' . $path);
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $pos = strpos($line, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($line, 0, $pos));
        $value = trim(substr($line, $pos + 1));
        if ($key === '') {
            continue;
        }
        if (
            strlen($value) >= 2
            && (($value[0] === '"' && str_ends_with($value, '"')) || ($value[0] === "'" && str_ends_with($value, "'")))
        ) {
            $value = substr($value, 1, -1);
        }
        if (getenv($key) === false) {
            putenv($key . '=' . $value);
            $_ENV[$key] = $value;
        }
    }
}

function env(string $key, ?string $default = null): ?string
{
    $value = getenv($key);
    if ($value === false) {
        return $default;
    }
    return $value;
}

function env_required(string $key): string
{
    $value = env($key);
    if ($value === null || $value === '') {
        error_log('[archgrid] missing required env: ' . $key);
        throw new RuntimeException('Configuration incomplete');
    }
    return $value;
}

archgrid_load_env(ARCHGRID_PRIVATE . '/.env');

/* -------------------------------------------------------------------------- */
/* Error handling — log everything, display nothing                           */
/* -------------------------------------------------------------------------- */

ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');
ini_set('log_errors', '1');
ini_set('expose_php', '0');
error_reporting(E_ALL);

$logDir = ARCHGRID_PRIVATE . '/logs';
if (!is_dir($logDir)) {
    @mkdir($logDir, 0750, true);
}
ini_set('error_log', $logDir . '/php-error.log');

set_exception_handler(static function (Throwable $e): void {
    error_log('[archgrid] uncaught: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
    }
    echo json_encode(['ok' => false, 'message' => 'Something went wrong. Please try again.']);
    exit;
});

/* -------------------------------------------------------------------------- */
/* Security headers                                                           */
/* -------------------------------------------------------------------------- */

function archgrid_security_headers(bool $noindex = false): void
{
    header('Strict-Transport-Security: max-age=31536000; includeSubDomains; preload');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=(), usb=(), interest-cohort=()');
    header('Cross-Origin-Opener-Policy: same-origin');
    header('Cross-Origin-Resource-Policy: same-site');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'");
    header_remove('X-Powered-By');
    if ($noindex) {
        header('X-Robots-Tag: noindex, nofollow, noarchive');
    }
}

/* -------------------------------------------------------------------------- */
/* Database                                                                   */
/* -------------------------------------------------------------------------- */

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = env('DB_HOST', 'localhost');
    $name = env_required('DB_NAME');
    $user = env_required('DB_USER');
    $pass = env_required('DB_PASS');
    $port = env('DB_PORT', '3306');

    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);

    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
        PDO::ATTR_PERSISTENT => false,
    ]);

    return $pdo;
}

/* -------------------------------------------------------------------------- */
/* Request helpers                                                            */
/* -------------------------------------------------------------------------- */

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/** Reads the request body as an array, accepting JSON or form encoding. */
function request_data(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (str_contains($contentType, 'application/json')) {
        $raw = file_get_contents('php://input') ?: '';
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    }
    return $_POST;
}

function wants_json(): bool
{
    $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    return str_contains($accept, 'application/json') || str_contains($contentType, 'application/json');
}

function client_ip(): string
{
    // Behind a proxy, prefer the forwarded address but never trust unvalidated input.
    $candidates = [];
    if (!empty($_SERVER['HTTP_CF_CONNECTING_IP'])) {
        $candidates[] = (string) $_SERVER['HTTP_CF_CONNECTING_IP'];
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $parts = explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']);
        $candidates[] = trim($parts[0]);
    }
    $candidates[] = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');

    foreach ($candidates as $candidate) {
        if (filter_var($candidate, FILTER_VALIDATE_IP) !== false) {
            return $candidate;
        }
    }
    return '0.0.0.0';
}

/**
 * IP and user-agent hashes use their own salt when it is set, so the salt can be
 * rotated without changing APP_KEY (and therefore without invalidating sessions
 * or signed values). Falls back to APP_KEY so an existing deployment keeps
 * working, and to a development constant only when neither is configured.
 */
function salted_hash(string $value): string
{
    $salt = env('IP_HASH_SALT', env('APP_KEY', 'archgrid-dev-salt'));
    return hash_hmac('sha256', $value, (string) $salt);
}

function ip_hash(): string
{
    return salted_hash('ip:' . client_ip());
}

function ua_hash(): string
{
    return salted_hash('ua:' . ($_SERVER['HTTP_USER_AGENT'] ?? 'unknown'));
}

/**
 * Same-origin enforcement for state-changing requests.
 * Accepts a valid Origin/Referer match, a same-origin fetch metadata header,
 * or a double-submit CSRF token.
 */
function require_same_origin(bool $requireToken = false): void
{
    $appUrl = (string) env('APP_URL', 'https://archgridstudio.com');
    $appHost = parse_url($appUrl, PHP_URL_HOST) ?: '';

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $referer = $_SERVER['HTTP_REFERER'] ?? '';
    $fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';

    $originOk = false;
    if ($origin !== '') {
        $originHost = parse_url($origin, PHP_URL_HOST) ?: '';
        $originOk = $originHost !== '' && hash_equals($appHost, $originHost);
    } elseif ($referer !== '') {
        $refererHost = parse_url($referer, PHP_URL_HOST) ?: '';
        $originOk = $refererHost !== '' && hash_equals($appHost, $refererHost);
    }

    $metadataOk = in_array($fetchSite, ['same-origin', 'none'], true);

    if (!$requireToken && ($originOk || $metadataOk)) {
        return;
    }

    if (csrf_verify()) {
        return;
    }

    json_response(['ok' => false, 'message' => 'Request blocked for security reasons. Please reload the page and try again.'], 403);
}

/* -------------------------------------------------------------------------- */
/* CSRF (double submit)                                                       */
/* -------------------------------------------------------------------------- */

const CSRF_COOKIE = 'archgrid_csrf';

function csrf_token(bool $rotate = false): string
{
    $existing = $_COOKIE[CSRF_COOKIE] ?? '';
    if (!$rotate && is_string($existing) && preg_match('/^[a-f0-9]{64}$/', $existing) === 1) {
        return $existing;
    }

    $token = bin2hex(random_bytes(32));
    setcookie(CSRF_COOKIE, $token, [
        'expires' => time() + 7200,
        'path' => '/',
        'secure' => true,
        'httponly' => false, // double-submit: the client must echo it
        'samesite' => 'Strict',
    ]);
    $_COOKIE[CSRF_COOKIE] = $token;
    return $token;
}

function csrf_verify(): bool
{
    $cookie = $_COOKIE[CSRF_COOKIE] ?? '';
    $header = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $body = request_data()['csrf_token'] ?? '';

    $sent = is_string($header) && $header !== '' ? $header : $body;

    return is_string($cookie) && is_string($sent) && $cookie !== '' && hash_equals($cookie, $sent);
}

/* -------------------------------------------------------------------------- */
/* Rate limiting                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Fixed-window limiter keyed by a salted hash. Returns true when allowed.
 */
function rate_limit(string $bucket, int $max, int $windowSeconds): bool
{
    $key = salted_hash($bucket . ':' . client_ip());
    $windowStart = date('Y-m-d H:i:s', (int) (floor(time() / $windowSeconds) * $windowSeconds));

    $pdo = db();
    $stmt = $pdo->prepare(
        'INSERT INTO rate_limits (key_hash, window_start, count) VALUES (:k, :w, 1)
         ON DUPLICATE KEY UPDATE count = count + 1'
    );
    $stmt->execute([':k' => $key, ':w' => $windowStart]);

    $read = $pdo->prepare('SELECT count FROM rate_limits WHERE key_hash = :k AND window_start = :w');
    $read->execute([':k' => $key, ':w' => $windowStart]);
    $count = (int) ($read->fetchColumn() ?: 0);

    return $count <= $max;
}

function rate_limit_cleanup(): void
{
    try {
        db()->exec("DELETE FROM rate_limits WHERE window_start < (NOW() - INTERVAL 1 DAY)");
    } catch (Throwable $e) {
        error_log('[archgrid] rate limit cleanup failed: ' . $e->getMessage());
    }
}

/* -------------------------------------------------------------------------- */
/* Misc                                                                       */
/* -------------------------------------------------------------------------- */

function public_ref(): string
{
    return strtoupper(bin2hex(random_bytes(6)));
}

function str_limit(string $value, int $max): string
{
    return mb_substr(trim($value), 0, $max);
}

function audit(?int $adminId, string $action, ?string $target = null): void
{
    try {
        $stmt = db()->prepare('INSERT INTO audit_log (admin_id, action, target) VALUES (:a, :act, :t)');
        $stmt->execute([':a' => $adminId, ':act' => str_limit($action, 60), ':t' => $target === null ? null : str_limit($target, 120)]);
    } catch (Throwable $e) {
        error_log('[archgrid] audit write failed: ' . $e->getMessage());
    }
}

function setting(string $key, string $default = ''): string
{
    try {
        $stmt = db()->prepare('SELECT setting_value FROM settings WHERE setting_key = :k LIMIT 1');
        $stmt->execute([':k' => $key]);
        $value = $stmt->fetchColumn();
        return is_string($value) ? $value : $default;
    } catch (Throwable) {
        return $default;
    }
}
