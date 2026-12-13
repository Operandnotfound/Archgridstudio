<?php
declare(strict_types=1);

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';
require ARCHGRID_PRIVATE . '/lib/auth.php';

archgrid_security_headers(true);
admin_session_start();
require_admin();

$pdo = db();
$id = (int) ($_GET['id'] ?? $_POST['id'] ?? 0);
$notice = null;
$error = null;

if ($id <= 0) {
    header('Location: /admin/index.php', true, 303);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    if (!admin_csrf_ok()) {
        $error = 'Session expired. Reload the page and try again.';
    } else {
        $action = (string) ($_POST['action'] ?? '');

        if ($action === 'status') {
            $newStatus = (string) ($_POST['status'] ?? '');
            if (in_array($newStatus, ['new', 'contacted', 'quoted', 'won', 'lost', 'spam'], true)) {
                $pdo->prepare('UPDATE enquiries SET status = :s WHERE id = :id')
                    ->execute([':s' => $newStatus, ':id' => $id]);
                audit(admin_id(), 'status_change', 'enquiry:' . $id . ' → ' . $newStatus);
                $notice = 'Status updated.';
            }
        } elseif ($action === 'notes') {
            $notes = mb_substr(trim((string) ($_POST['notes'] ?? '')), 0, 5000);
            $pdo->prepare('UPDATE enquiries SET admin_notes = :n WHERE id = :id')
                ->execute([':n' => $notes === '' ? null : $notes, ':id' => $id]);
            audit(admin_id(), 'notes_update', 'enquiry:' . $id);
            $notice = 'Notes saved.';
        } elseif ($action === 'retry_email') {
            require ARCHGRID_PRIVATE . '/lib/mailer.php';
            $stmt = $pdo->prepare('SELECT * FROM enquiries WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if (is_array($row)) {
                $row['services'] = json_decode((string) ($row['services'] ?? '[]'), true) ?: [];
                $sent = dispatch_enquiry_emails($row);
                audit(admin_id(), 'email_retry', 'enquiry:' . $id);
                $notice = $sent ? 'Emails sent.' : 'Email delivery failed again — see the log.';
                if (!$sent) {
                    $error = 'The mail server rejected the message. The enquiry is still stored.';
                }
            }
        } elseif ($action === 'anonymise') {
            $anon = $pdo->prepare(
                "UPDATE enquiries
                 SET name = 'Anonymised', email = CONCAT('anonymised+', id, '@invalid.local'),
                     phone = NULL, brief = '[erased at data-subject request]',
                     location = '—', ip_hash = NULL, user_agent_hash = NULL,
                     admin_notes = NULL, status = 'lost'
                 WHERE id = :id"
            );
            $anon->execute([':id' => $id]);
            $pdo->prepare('UPDATE consents SET ip_hash = NULL WHERE enquiry_id = :id')->execute([':id' => $id]);
            audit(admin_id(), 'anonymise', 'enquiry:' . $id);
            $notice = 'Enquiry anonymised.';
        } elseif ($action === 'delete') {
            $pdo->prepare('DELETE FROM enquiries WHERE id = :id')->execute([':id' => $id]);
            audit(admin_id(), 'delete', 'enquiry:' . $id);
            header('Location: /admin/index.php?deleted=1', true, 303);
            exit;
        }
    }
}

$stmt = $pdo->prepare('SELECT * FROM enquiries WHERE id = :id LIMIT 1');
$stmt->execute([':id' => $id]);
$enquiry = $stmt->fetch();

if (!is_array($enquiry)) {
    http_response_code(404);
    echo '<!doctype html><meta charset="utf-8"><title>Not found</title><p>Enquiry not found. <a href="/admin/index.php">Back</a></p>';
    exit;
}

$services = json_decode((string) ($enquiry['services'] ?? '[]'), true);
$services = is_array($services) ? $services : [];
$csrf = admin_csrf();
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e((string) $enquiry['public_ref']) ?> — ARCHGRID STUDIO admin</title>
<link rel="stylesheet" href="/admin/admin.css">
</head>
<body>
<header class="admin-bar">
  <span class="admin-brand">ARCHGRID STUDIO <em>admin</em></span>
  <nav>
    <a href="/admin/index.php">← All enquiries</a>
    <a href="/admin/logout.php">Sign out</a>
  </nav>
</header>

<main class="admin-main">
  <h1><?= e((string) $enquiry['name']) ?></h1>
  <p class="admin-sub">
    <code><?= e((string) $enquiry['public_ref']) ?></code>
    · received <?= e((string) $enquiry['created_at']) ?>
    · source <?= e((string) ($enquiry['source'] ?? 'form')) ?>
  </p>

  <?php if ($notice !== null): ?><p class="alert alert--ok" role="status"><?= e($notice) ?></p><?php endif; ?>
  <?php if ($error !== null): ?><p class="alert alert--error" role="alert"><?= e($error) ?></p><?php endif; ?>

  <section class="admin-card">
    <h2>Enquiry</h2>
    <dl class="admin-dl">
      <dt>Email</dt><dd><a href="mailto:<?= e((string) $enquiry['email']) ?>"><?= e((string) $enquiry['email']) ?></a></dd>
      <dt>Preferred contact</dt><dd><?= e((string) $enquiry['contact_method']) ?></dd>
      <dt>Phone / WhatsApp</dt><dd><?= e((string) ($enquiry['phone'] ?? '—')) ?></dd>
      <dt>Project type</dt><dd><?= e((string) $enquiry['project_type']) ?></dd>
      <dt>Location</dt><dd><?= e((string) $enquiry['location']) ?></dd>
      <dt>Approximate area</dt><dd><?= e((string) ($enquiry['area'] ?? '—')) ?></dd>
      <dt>Services</dt><dd><?= e($services === [] ? 'Not specified' : implode(', ', array_map('strval', $services))) ?></dd>
      <dt>Budget range</dt><dd><?= e((string) ($enquiry['budget_range'] ?? '—')) ?></dd>
      <dt>Start window</dt><dd><?= e((string) ($enquiry['start_window'] ?? '—')) ?></dd>
      <dt>Callback time</dt><dd><?= e((string) ($enquiry['callback_time'] ?? '—')) ?></dd>
      <dt>Source page</dt><dd><?= e((string) ($enquiry['source_page'] ?? '—')) ?></dd>
      <dt>Email status</dt>
      <dd>
        <?= e((string) $enquiry['email_status']) ?>
        (<?= (int) $enquiry['email_attempts'] ?> attempt<?= ((int) $enquiry['email_attempts']) === 1 ? '' : 's' ?>)
        <?php if (!empty($enquiry['email_last_error'])): ?>
          <br><small><?= e((string) $enquiry['email_last_error']) ?></small>
        <?php endif; ?>
      </dd>
    </dl>
    <h3>Brief</h3>
    <p class="admin-brief"><?= nl2br(e((string) $enquiry['brief'])) ?></p>
  </section>

  <div class="admin-grid">
    <section class="admin-card">
      <h2>Update status</h2>
      <form method="post" action="/admin/enquiry.php?id=<?= $id ?>">
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
        <input type="hidden" name="id" value="<?= $id ?>">
        <input type="hidden" name="action" value="status">
        <label for="status">Status</label>
        <select id="status" name="status">
          <?php foreach (['new', 'contacted', 'quoted', 'won', 'lost', 'spam'] as $option): ?>
            <option value="<?= e($option) ?>" <?= $enquiry['status'] === $option ? 'selected' : '' ?>><?= e(ucfirst($option)) ?></option>
          <?php endforeach; ?>
        </select>
        <button type="submit">Save status</button>
      </form>
    </section>

    <section class="admin-card">
      <h2>Internal notes</h2>
      <form method="post" action="/admin/enquiry.php?id=<?= $id ?>">
        <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
        <input type="hidden" name="id" value="<?= $id ?>">
        <input type="hidden" name="action" value="notes">
        <label for="notes">Notes (not visible to the client)</label>
        <textarea id="notes" name="notes" rows="5"><?= e((string) ($enquiry['admin_notes'] ?? '')) ?></textarea>
        <button type="submit">Save notes</button>
      </form>
    </section>
  </div>

  <section class="admin-card admin-danger">
    <h2>Delivery</h2>
    <form method="post" action="/admin/enquiry.php?id=<?= $id ?>" class="inline-form">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
      <input type="hidden" name="id" value="<?= $id ?>">
      <input type="hidden" name="action" value="retry_email">
      <button type="submit" class="btn-sm">Retry emails</button>
    </form>
    <p class="admin-note">Retries both the studio notification and the client acknowledgement.</p>
  </section>

  <section class="admin-card admin-danger">
    <h2>Data-subject requests</h2>
    <form method="post" action="/admin/enquiry.php?id=<?= $id ?>" class="inline-form"
          onsubmit="return confirm('Anonymise this enquiry? Personal fields will be replaced and cannot be restored.');">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
      <input type="hidden" name="id" value="<?= $id ?>">
      <input type="hidden" name="action" value="anonymise">
      <button type="submit" class="btn-sm">Anonymise</button>
    </form>
    <form method="post" action="/admin/enquiry.php?id=<?= $id ?>" class="inline-form"
          onsubmit="return confirm('Delete this enquiry permanently? This cannot be undone.');">
      <input type="hidden" name="csrf" value="<?= e($csrf) ?>">
      <input type="hidden" name="id" value="<?= $id ?>">
      <input type="hidden" name="action" value="delete">
      <button type="submit" class="btn-sm btn-sm--danger">Delete permanently</button>
    </form>
    <p class="admin-note">Both actions are written to the audit log with your admin id and timestamp.</p>
  </section>
</main>
</body>
</html>
