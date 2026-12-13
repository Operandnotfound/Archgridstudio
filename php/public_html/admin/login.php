<?php
declare(strict_types=1);

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';
require ARCHGRID_PRIVATE . '/lib/auth.php';

archgrid_security_headers(true);
admin_session_start();

if (admin_logged_in()) {
    header('Location: /admin/index.php', true, 303);
    exit;
}

$error = null;

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    require_same_origin(true);
    if (!admin_csrf_ok()) {
        $error = 'Your session expired. Please reload the page and try again.';
    } elseif (!rate_limit('admin-login', 10, 900)) {
        $error = 'Too many attempts from this connection. Please wait a few minutes.';
    } else {
        $email = (string) ($_POST['email'] ?? '');
        $password = (string) ($_POST['password'] ?? '');
        $error = admin_login($email, $password);
        if ($error === null) {
            header('Location: /admin/index.php', true, 303);
            exit;
        }
    }
}

$csrf = admin_csrf();
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin sign in — ARCHGRID STUDIO</title>
<link rel="stylesheet" href="/admin/admin.css">
</head>
<body class="admin-auth">
  <main class="auth-card">
    <p class="auth-eyebrow">ARCHGRID STUDIO</p>
    <h1>Admin sign in</h1>
    <?php if ($error !== null): ?>
      <p class="alert alert--error" role="alert"><?= e($error) ?></p>
    <?php endif; ?>
    <?php if (isset($_GET['out'])): ?>
      <p class="alert alert--ok" role="status">You have been signed out.</p>
    <?php endif; ?>
    <form method="post" action="/admin/login.php" autocomplete="on">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" required autocomplete="username" autofocus>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" required autocomplete="current-password">
      <button type="submit">Sign in</button>
    </form>
    <p class="auth-note">
      Access is rate limited and locked after repeated failures. All sign-in
      attempts are logged.
    </p>
  </main>
</body>
</html>
