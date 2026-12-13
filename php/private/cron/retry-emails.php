<?php
declare(strict_types=1);

/**
 * Retries failed enquiry emails. Run every 15 minutes:
 *   *\/15 * * * * /usr/bin/php /home/USER/domains/archgridstudio.com/private/cron/retry-emails.php
 *
 * CLI only. Processes at most 25 messages per run so SMTP limits are respected.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

require __DIR__ . '/../lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/mailer.php';

$pdo = db();

$stmt = $pdo->prepare(
    "SELECT * FROM enquiries
     WHERE email_status = 'failed'
       AND email_attempts < 6
       AND created_at > (NOW() - INTERVAL 30 DAY)
     ORDER BY created_at ASC
     LIMIT 25"
);
$stmt->execute();
$rows = $stmt->fetchAll();

$sent = 0;
$failed = 0;

foreach ($rows as $row) {
    $row['services'] = json_decode((string) ($row['services'] ?? '[]'), true) ?: [];
    if (dispatch_enquiry_emails($row)) {
        $sent++;
    } else {
        $failed++;
    }
    // Small pause to stay well inside SMTP rate limits.
    usleep(400000);
}

rate_limit_cleanup();

printf("[%s] retry-emails: %d sent, %d still failing, %d candidate(s)\n", date('c'), $sent, $failed, count($rows));
