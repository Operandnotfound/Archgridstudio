<?php
declare(strict_types=1);

/**
 * POST /api/enquiry.php
 *
 * Accepts JSON (fetch) or a standard form POST (no-JS fallback).
 * Validates, rate limits, stores the enquiry and consent record, then sends the
 * two emails. A mail failure never loses the enquiry.
 *
 * JSON clients receive JSON. Form clients are redirected to /thank-you/ on
 * success or /contact/?error=validation on failure, so the flow works with
 * JavaScript disabled.
 */

require __DIR__ . '/../../private/lib/bootstrap.php';
require ARCHGRID_PRIVATE . '/lib/validation.php';
require ARCHGRID_PRIVATE . '/lib/mailer.php';

archgrid_security_headers();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    if (wants_json()) {
        json_response(['ok' => false, 'message' => 'Method not allowed.'], 405);
    }
    http_response_code(405);
    header('Location: /contact/', true, 303);
    exit;
}

$json = wants_json();

// Same-origin enforcement: the API accepts only same-site requests.
require_same_origin(false);

$input = request_data();
$result = validate_enquiry($input);
$errors = $result['errors'];
$data = $result['data'];

// Bot signals are reported as a generic success-free block, not as field errors.
if (isset($errors['_bot'])) {
    error_log('[archgrid] enquiry blocked by bot checks from ' . client_ip());
    if ($json) {
        json_response(['ok' => false, 'message' => 'Your submission could not be processed. Please email the studio directly.'], 400);
    }
    header('Location: /contact/?error=validation', true, 303);
    exit;
}

if ($errors !== []) {
    if ($json) {
        json_response(['ok' => false, 'errors' => $errors, 'message' => 'Please check the highlighted fields.'], 422);
    }
    header('Location: /contact/?error=validation', true, 303);
    exit;
}

// 5 enquiries per hour per IP hash; stricter for the chatbot handoff.
$limit = $data['source'] === 'chatbot' ? 3 : 5;
if (!rate_limit('enquiry', $limit, 3600)) {
    error_log('[archgrid] enquiry rate limited from ' . client_ip());
    if ($json) {
        json_response(['ok' => false, 'message' => 'Too many enquiries from this connection. Please try again later, or email the studio directly.'], 429);
    }
    header('Location: /contact/?error=rate', true, 303);
    exit;
}

$pdo = db();
$ref = public_ref();

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        'INSERT INTO enquiries
            (public_ref, name, contact_method, email, phone, project_type, location, area, services, brief,
             budget_range, start_window, callback_time, source_page, source, ip_hash, user_agent_hash)
         VALUES
            (:ref, :name, :contact_method, :email, :phone, :project_type, :location, :area, :services, :brief,
             :budget, :start_window, :callback_time, :source_page, :source, :ip, :ua)'
    );

    $stmt->execute([
        ':ref' => $ref,
        ':name' => $data['name'],
        ':contact_method' => $data['contact_method'],
        ':email' => $data['email'],
        ':phone' => $data['phone'],
        ':project_type' => $data['project_type'],
        ':location' => $data['location'],
        ':area' => $data['area'],
        ':services' => json_encode($data['services'], JSON_UNESCAPED_SLASHES),
        ':brief' => $data['brief'],
        ':budget' => $data['budget_range'],
        ':start_window' => $data['start_window'],
        ':callback_time' => $data['callback_time'],
        ':source_page' => $data['source_page'],
        ':source' => $data['source'],
        ':ip' => ip_hash(),
        ':ua' => ua_hash(),
    ]);

    $id = (int) $pdo->lastInsertId();

    $policyVersion = setting('policy_version', '1.0.0');
    $consentText = 'I agree to ARCHGRID STUDIO using these details to respond to my enquiry, as described in the Privacy Policy. I can withdraw consent at any time.';
    $consentStmt = $pdo->prepare(
        'INSERT INTO consents (enquiry_id, policy_version, consent_text_hash, ip_hash)
         VALUES (:id, :v, :h, :ip)'
    );
    $consentStmt->execute([
        ':id' => $id,
        ':v' => $policyVersion,
        ':h' => hash('sha256', $consentText),
        ':ip' => ip_hash(),
    ]);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[archgrid] enquiry insert failed: ' . $e->getMessage());
    if ($json) {
        json_response(['ok' => false, 'message' => 'We could not save that just now. Please try again in a moment.'], 500);
    }
    header('Location: /contact/?error=server', true, 303);
    exit;
}

$enquiry = [
    'id' => $id,
    'public_ref' => $ref,
    'created_at' => date('Y-m-d H:i:s'),
    'name' => $data['name'],
    'contact_method' => $data['contact_method'],
    'email' => $data['email'],
    'phone' => $data['phone'],
    'project_type' => $data['project_type'],
    'location' => $data['location'],
    'area' => $data['area'],
    'services' => $data['services'],
    'brief' => $data['brief'],
    'budget_range' => $data['budget_range'],
    'start_window' => $data['start_window'],
    'callback_time' => $data['callback_time'],
    'source' => $data['source'],
    'source_page' => $data['source_page'],
];

// Emails are sent after commit: a mail outage cannot roll back a stored enquiry.
$sent = dispatch_enquiry_emails($enquiry);

if ($json) {
    json_response([
        'ok' => true,
        'ref' => $ref,
        'email' => $sent ? 'sent' : 'queued',
        'message' => 'Thank you — your enquiry has reached the studio.',
    ], 201);
}

header('Location: /thank-you/?ref=' . urlencode($ref), true, 303);
exit;
