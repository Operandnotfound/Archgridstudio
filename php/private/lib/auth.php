<?php
declare(strict_types=1);

/**
 * Admin authentication: argon2id password verification, session hardening,
 * 30-minute idle timeout, lockout after repeated failures and per-session CSRF.
 */

const ADMIN_IDLE_TIMEOUT = 1800;      // 30 minutes
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_LOCK_MINUTES = 15;

function admin_session_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    session_name('archgrid_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/admin/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.gc_maxlifetime', (string) ADMIN_IDLE_TIMEOUT);

    session_start();

    if (isset($_SESSION['last_seen']) && (time() - (int) $_SESSION['last_seen']) > ADMIN_IDLE_TIMEOUT) {
        admin_logout();
    }
    $_SESSION['last_seen'] = time();
}

function admin_logged_in(): bool
{
    return isset($_SESSION['admin_id']) && is_int($_SESSION['admin_id']);
}

function admin_id(): int
{
    return (int) ($_SESSION['admin_id'] ?? 0);
}

function admin_csrf(): string
{
    if (!isset($_SESSION['csrf']) || !is_string($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function admin_csrf_ok(): bool
{
    $sent = (string) ($_POST['csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = (string) ($_SESSION['csrf'] ?? '');
    return $sent !== '' && $expected !== '' && hash_equals($expected, $sent);
}

function admin_logout(): never
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
    session_destroy();
    header('Location: /admin/login.php?out=1', true, 303);
    exit;
}

/**
 * Attempts a login. Returns null on success or a user-facing error string.
 */
function admin_login(string $email, string $password): ?string
{
    $pdo = db();
    $stmt = $pdo->prepare('SELECT * FROM admin_users WHERE email = :e LIMIT 1');
    $stmt->execute([':e' => strtolower(trim($email))]);
    $user = $stmt->fetch();

    // Uniform failure message, and a constant-time-ish path when no user exists.
    $generic = 'Those credentials were not recognised.';

    if (!is_array($user)) {
        password_verify($password, '$argon2id$v=19$m=65536,t=4,p=1$c29tZXNhbHR2YWx1ZQ$0000000000000000000000000000000000000000000');
        error_log('[archgrid] failed admin login for unknown email from ' . client_ip());
        return $generic;
    }

    if (!empty($user['locked_until']) && strtotime((string) $user['locked_until']) > time()) {
        return 'This account is temporarily locked after repeated failed attempts. Try again later.';
    }

    if (!password_verify($password, (string) $user['password_hash'])) {
        $attempts = (int) $user['failed_attempts'] + 1;
        $lockedUntil = null;
        if ($attempts >= ADMIN_MAX_ATTEMPTS) {
            $lockedUntil = date('Y-m-d H:i:s', time() + ADMIN_LOCK_MINUTES * 60);
        }
        $update = $pdo->prepare('UPDATE admin_users SET failed_attempts = :a, locked_until = :l WHERE id = :id');
        $update->execute([':a' => $attempts, ':l' => $lockedUntil, ':id' => (int) $user['id']]);
        audit((int) $user['id'], 'login_failed');
        error_log('[archgrid] failed admin login from ' . client_ip());
        return $generic;
    }

    if (password_needs_rehash((string) $user['password_hash'], PASSWORD_ARGON2ID)) {
        $rehash = $pdo->prepare('UPDATE admin_users SET password_hash = :h WHERE id = :id');
        $rehash->execute([':h' => password_hash($password, PASSWORD_ARGON2ID), ':id' => (int) $user['id']]);
    }

    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int) $user['id'];
    $_SESSION['admin_email'] = (string) $user['email'];
    $_SESSION['last_seen'] = time();
    $_SESSION['csrf'] = bin2hex(random_bytes(32));

    $pdo->prepare('UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = :id')
        ->execute([':id' => (int) $user['id']]);

    audit((int) $user['id'], 'login');
    return null;
}

function require_admin(): void
{
    if (!admin_logged_in()) {
        header('Location: /admin/login.php', true, 303);
        exit;
    }
}
