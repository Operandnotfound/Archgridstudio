<?php
declare(strict_types=1);

/**
 * Resets an existing admin password. CLI only.
 *
 *   php database/reset-admin-password.php --email=admin@example.com --password='...'
 *
 * Also unlocks the account and clears failed attempts. Every reset is audited.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

require __DIR__ . '/../private/lib/bootstrap.php';

$options = getopt('', ['email:', 'password:']);
$email = isset($options['email']) ? strtolower(trim((string) $options['email'])) : '';
$password = isset($options['password']) ? (string) $options['password'] : '';

if ($email === '') {
    fwrite(STDOUT, "Email: ");
    $email = strtolower(trim((string) fgets(STDIN)));
}

if ($password === '') {
    fwrite(STDOUT, "New password (min 12 characters): ");
    $password = trim((string) fgets(STDIN));
}

if (strlen($password) < 12) {
    fwrite(STDERR, "Password must be at least 12 characters.\n");
    exit(1);
}

$pdo = db();
$stmt = $pdo->prepare('SELECT id FROM admin_users WHERE email = :e LIMIT 1');
$stmt->execute([':e' => $email]);
$id = $stmt->fetchColumn();

if ($id === false) {
    fwrite(STDERR, "No admin user with that email.\n");
    exit(1);
}

$update = $pdo->prepare(
    'UPDATE admin_users SET password_hash = :h, failed_attempts = 0, locked_until = NULL WHERE id = :id'
);
$update->execute([':h' => password_hash($password, PASSWORD_ARGON2ID), ':id' => (int) $id]);

audit((int) $id, 'password_reset_cli', $email);

fwrite(STDOUT, "Password updated for {$email}.\n");
