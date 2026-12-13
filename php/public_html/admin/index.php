<?php
declare(strict_types=1);

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';
require ARCHGRID_PRIVATE . '/lib/auth.php';

archgrid_security_headers(true);
admin_session_start();
require_admin();

$pdo = db();

$search = trim((string) ($_GET['q'] ?? ''));
$status = trim((string) ($_GET['status'] ?? ''));
$allowedStatus = ['new', 'contacted', 'quoted', 'won', 'lost', 'spam', 'failed_email'];

$where = [];
$params = [];

if ($search !== '') {
    $where[] = '(name LIKE :q OR email LIKE :q OR phone LIKE :q OR public_ref LIKE :q OR location LIKE :q)';
    $params[':q'] = '%' . str_replace(['%', '_'], ['\%', '\_'], $search) . '%';
}
if ($status !== '' && in_array($status, $allowedStatus, true)) {
    if ($status === 'failed_email') {
        $where[] = "email_status = 'failed'";
    } else {
        $where[] = 'status = :status';
        $params[':status'] = $status;
    }
}

$sql = 'SELECT id, public_ref, created_at, name, email, contact_method, project_type, location, status, email_status
        FROM enquiries';
if ($where !== []) {
    $sql .= ' WHERE ' . implode(' AND ', $where);
}
$sql .= ' ORDER BY created_at DESC LIMIT 200';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$counts = $pdo->query(
    "SELECT
        COUNT(*) AS total,
        SUM(status = 'new') AS new_count,
        SUM(email_status = 'failed') AS failed_count
     FROM enquiries"
)->fetch();

$csrf = admin_csrf();
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Enquiries — ARCHGRID STUDIO admin</title>
<link rel="stylesheet" href="/admin/admin.css">
</head>
<body>
<header class="admin-bar">
  <span class="admin-brand">ARCHGRID STUDIO <em>admin</em></span>
  <nav>
    <a href="/admin/index.php">Enquiries</a>
    <a href="/admin/export.php">Export CSV</a>
    <a href="/admin/logout.php">Sign out</a>
  </nav>
</header>

<main class="admin-main">
  <h1>Enquiries</h1>

  <div class="admin-stats">
    <div><strong><?= (int) ($counts['total'] ?? 0) ?></strong><span>total</span></div>
    <div><strong><?= (int) ($counts['new_count'] ?? 0) ?></strong><span>new</span></div>
    <div class="<?= ((int) ($counts['failed_count'] ?? 0)) > 0 ? 'is-warn' : '' ?>">
      <strong><?= (int) ($counts['failed_count'] ?? 0) ?></strong><span>email failures</span>
    </div>
  </div>

  <form class="admin-filters" method="get" action="/admin/index.php">
    <label for="q" class="visually-hidden">Search</label>
    <input id="q" name="q" type="search" placeholder="Search name, email, reference…" value="<?= e($search) ?>">
    <label for="status" class="visually-hidden">Status</label>
    <select id="status" name="status">
      <option value="">All statuses</option>
      <?php foreach ($allowedStatus as $option): ?>
        <option value="<?= e($option) ?>" <?= $status === $option ? 'selected' : '' ?>><?= e(ucwords(str_replace('_', ' ', $option))) ?></option>
      <?php endforeach; ?>
    </select>
    <button type="submit">Filter</button>
  </form>

  <?php if ($rows === []): ?>
    <p class="admin-empty">No enquiries match this view yet.</p>
  <?php else: ?>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">Received</th>
            <th scope="col">Name</th>
            <th scope="col">Contact</th>
            <th scope="col">Type</th>
            <th scope="col">Location</th>
            <th scope="col">Status</th>
            <th scope="col">Email</th>
            <th scope="col"><span class="visually-hidden">Open</span></th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($rows as $row): ?>
            <tr>
              <td><code><?= e((string) $row['public_ref']) ?></code></td>
              <td><?= e((string) $row['created_at']) ?></td>
              <td><?= e((string) $row['name']) ?></td>
              <td><?= e((string) $row['email']) ?><br><small><?= e((string) $row['contact_method']) ?></small></td>
              <td><?= e((string) $row['project_type']) ?></td>
              <td><?= e((string) $row['location']) ?></td>
              <td><span class="pill pill--<?= e((string) $row['status']) ?>"><?= e((string) $row['status']) ?></span></td>
              <td><span class="pill pill--<?= e((string) $row['email_status']) ?>"><?= e((string) $row['email_status']) ?></span></td>
              <td><a class="btn-sm" href="/admin/enquiry.php?id=<?= (int) $row['id'] ?>">Open</a></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  <?php endif; ?>

  <p class="admin-note">
    Enquiries older than the configured retention period are anonymised automatically
    by the daily purge job. Export includes only the fields needed to follow up.
  </p>
</main>
</body>
</html>
