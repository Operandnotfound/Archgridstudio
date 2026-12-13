<?php
declare(strict_types=1);

/**
 * POST /api/chat-log.php
 *
 * Stores a normalised, unmatched chatbot question so the knowledge base can be
 * extended. No personal data: the client strips anything that looks like contact
 * details before sending, and the server accepts only a short alphabetic string.
 * Always responds 204 so logging can never break the conversation.
 */

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';

archgrid_security_headers();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit;
}

$input = request_data();
$raw = (string) ($input['q'] ?? '');

$normalised = strtolower(trim(preg_replace('/[^a-zA-Z0-9\s]/', ' ', $raw) ?? ''));
$normalised = trim(preg_replace('/\s+/', ' ', $normalised) ?? '');

// Reject anything that could carry personal data or is not a real question.
$hasEmail = preg_match('/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i', $raw) === 1;
$hasPhone = preg_match('/(?:\+?\d[\s\-().]{0,2}){7,}/', $raw) === 1;
$hasLongDigits = preg_match('/\d{6,}/', $raw) === 1;

if ($normalised === '' || mb_strlen($normalised) < 3 || $hasEmail || $hasPhone || $hasLongDigits) {
    http_response_code(204);
    exit;
}

$normalised = mb_substr($normalised, 0, 200);

if (!rate_limit('chatlog', 40, 3600)) {
    http_response_code(204);
    exit;
}

try {
    $stmt = db()->prepare('INSERT INTO chat_unmatched (normalised_query) VALUES (:q)');
    $stmt->execute([':q' => $normalised]);
} catch (Throwable $e) {
    error_log('[archgrid] chat log failed: ' . $e->getMessage());
}

http_response_code(204);
