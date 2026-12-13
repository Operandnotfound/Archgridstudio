<?php
declare(strict_types=1);

/**
 * Retention job. Run daily:
 *   15 2 * * * /usr/bin/php /home/USER/domains/archgridstudio.com/private/cron/purge.php
 *
 * Anonymises enquiries older than the configured retention period (default 24
 * months) and deletes unmatched chatbot questions older than 90 days.
 * CLI only.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

require __DIR__ . '/../lib/bootstrap.php';

$pdo = db();

$retentionMonths = (int) env('RETENTION_MONTHS', setting('retention_months', '24'));
$chatDays = (int) env('CHAT_RETENTION_DAYS', setting('chat_unmatched_retention_days', '90'));

if ($retentionMonths < 1) {
    $retentionMonths = 24;
}
if ($chatDays < 1) {
    $chatDays = 90;
}

// Cutoffs are computed in PHP and bound as plain datetimes: INTERVAL placeholders
// are not portable across MySQL and MariaDB with native prepares.
$enquiryCutoff = (new DateTimeImmutable('now'))->modify('-' . $retentionMonths . ' months')->format('Y-m-d H:i:s');
$chatCutoff = (new DateTimeImmutable('now'))->modify('-' . $chatDays . ' days')->format('Y-m-d H:i:s');

// 1. Anonymise expired enquiries rather than deleting them outright, so the
//    studio keeps aggregate counts without retaining personal data.
$anonymise = $pdo->prepare(
    "UPDATE enquiries
     SET name = 'Anonymised (retention)',
         email = CONCAT('anonymised+', id, '@invalid.local'),
         phone = NULL,
         brief = '[removed by retention policy]',
         location = '—',
         ip_hash = NULL,
         user_agent_hash = NULL,
         admin_notes = NULL
     WHERE created_at < :cutoff
       AND email <> CONCAT('anonymised+', id, '@invalid.local')"
);
$anonymise->execute([':cutoff' => $enquiryCutoff]);
$anonymised = $anonymise->rowCount();

// 2. Clear stored IP hashes from consent records that are now past retention.
$consent = $pdo->prepare(
    'UPDATE consents c JOIN enquiries e ON e.id = c.enquiry_id
     SET c.ip_hash = NULL
     WHERE e.created_at < :cutoff AND c.ip_hash IS NOT NULL'
);
$consent->execute([':cutoff' => $enquiryCutoff]);

// 3. Chat questions.
$chat = $pdo->prepare('DELETE FROM chat_unmatched WHERE created_at < :cutoff');
$chat->execute([':cutoff' => $chatCutoff]);
$chatDeleted = $chat->rowCount();

// 4. Expired rate-limit windows.
$rate = $pdo->exec('DELETE FROM rate_limits WHERE window_start < (NOW() - INTERVAL 2 DAY)');

printf(
    "[%s] purge: %d enquir%s anonymised, %d chat row(s) deleted, %d rate-limit row(s) cleared (retention %d months, chat %d days)\n",
    date('c'),
    $anonymised,
    $anonymised === 1 ? 'y' : 'ies',
    $chatDeleted,
    is_int($rate) ? $rate : 0,
    $retentionMonths,
    $chatDays
);
