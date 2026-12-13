<?php
declare(strict_types=1);

/**
 * One-time admin user creation.
 *
 *   php /home/USER/domains/archgridstudio.com/private/../database/create-admin.php
 *
 * Refuses to run if any admin user already exists, and deletes itself on
 * success. No default credentials exist anywhere in this repository.
 *
 * CLI only.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    echo "This script is CLI only.\n";
    exit;
}

require __DIR__ . '/../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';

$pdo = db();

$existing = (int) $pdo->query('SELECT COUNT(*) FROM admin_users')->fetchColumn();
if ($existing > 0) {
    fwrite(STDERR, "An admin user already exists. Refusing to create another.\n");
    fwrite(STDERR, "To reset a password, use: php " . __DIR__ . "/reset-admin-password.php\n");
    exit(1);
}

$email = '';
$password = '';

// Accept arguments, otherwise prompt interactively.
$options = getopt('', ['email:', 'password:']);
if (isset($options['email'], $options['password'])) {
    $email = (string) $options['email'];
    $password = (string) $options['password'];
} else {
    fwrite(STDOUT, "Admin email: ");
    $email = trim((string) fgets(STDIN));

    fwrite(STDOUT, "Password (min 12 characters, not echoed): ");
    if (function_exists('shell_exec') && stripos(PHP_OS_FAMILY, 'win') === false) {
        shell_exec('stty -echo');
        $password = trim((string) fgets(STDIN));
        shell_exec('stty echo');
        fwrite(STDOUT, "\n");
    } else {
        $password = trim((string) fgets(STDIN));
    }
}

if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    fwrite(STDERR, "That email address is not valid.\n");
    exit(1);
}

if (strlen($password) < 12) {
    fwrite(STDERR, "Password must be at least 12 characters.\n");
    exit(1);
}

if (preg_match('/^(password|admin|archgrid|123456)/i', $password) === 1) {
    fwrite(STDERR, "Choose a password that is not based on a dictionary word or the brand name.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_ARGON2ID);
if (!is_string($hash) || $hash === '') {
    fwrite(STDERR, "This server's PHP cannot produce argon2id hashes. Ask the host to enable it.\n");
    exit(1);
}

$stmt = $pdo->prepare('INSERT INTO admin_users (email, password_hash) VALUES (:e, :h)');
$stmt->execute([':e' => strtolower($email), ':h' => $hash]);

audit(null, 'admin_created', strtolower($email));

fwrite(STDOUT, "Admin created: {$email}\n");
fwrite(STDOUT, "Sign in at /admin/login.php\n");
fwrite(STDOUT, "This script will now delete itself.\n");

$self = __FILE__;
if (@unlink($self)) {
    fwrite(STDOUT, "create-admin.php removed.\n");
} else {
    fwrite(STDOUT, "WARNING: could not delete create-admin.php — delete it manually before launch.\n");
}
