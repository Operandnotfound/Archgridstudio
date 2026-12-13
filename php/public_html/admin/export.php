<?php
declare(strict_types=1);

/**
 * GET /admin/export.php — CSV export of enquiries for follow-up.
 * Streams to the browser; no temporary file is written to disk.
 */

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';
require ARCHGRID_PRIVATE . '/lib/auth.php';

archgrid_security_headers(true);
admin_session_start();
require_admin();

$pdo = db();
$stmt = $pdo->query(
    'SELECT public_ref, created_at, name, contact_method, email, phone, project_type, location, area,
            services, brief, budget_range, start_window, callback_time, source_page, source, status,
            email_status, admin_notes
     FROM enquiries ORDER BY created_at DESC'
);

audit(admin_id(), 'export_csv', 'enquiries');

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="archgrid-enquiries-' . date('Y-m-d') . '.csv"');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

$out = fopen('php://output', 'w');
if ($out === false) {
    exit;
}

// Excel-friendly BOM for UTF-8.
fwrite($out, "\xEF\xBB\xBF");

$columns = [
    'public_ref', 'created_at', 'name', 'contact_method', 'email', 'phone', 'project_type', 'location',
    'area', 'services', 'brief', 'budget_range', 'start_window', 'callback_time', 'source_page',
    'source', 'status', 'email_status', 'admin_notes',
];

fputcsv($out, $columns, ',', '"', '\\');

while ($row = $stmt->fetch()) {
    $services = json_decode((string) ($row['services'] ?? '[]'), true);
    $row['services'] = is_array($services) ? implode('; ', array_map('strval', $services)) : '';

    $line = [];
    foreach ($columns as $column) {
        $line[] = (string) ($row[$column] ?? '');
    }
    // Neutralise spreadsheet formula injection.
    foreach ($line as $index => $value) {
        if ($value !== '' && in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            $line[$index] = "'" . $value;
        }
    }
    fputcsv($out, $line, ',', '"', '\\');
}

fclose($out);
