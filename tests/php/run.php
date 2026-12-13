<?php
declare(strict_types=1);

/**
 * PHP test suite for the ARCHGRID enquiry backend.
 *
 * Runs on any PHP 8.2+ host, no database required for this file: it exercises
 * the pure validation contract that decides what is stored, plus the mailer's
 * template escaping helpers.
 *
 *   php tests/php/run.php
 *
 * Database, mail and admin behaviour need a configured environment; those are
 * covered by `api-contract.php` (HTTP, against a staging URL) and by the manual
 * checklist in DEPLOYMENT.md.
 */

require __DIR__ . '/../../php/private/lib/validation.php';

$failures = 0;
$checks = 0;

function check(string $label, bool $condition, string $detail = ''): void
{
    global $failures, $checks;
    $checks++;
    if ($condition) {
        echo "  ok   {$label}\n";
        return;
    }
    $failures++;
    echo "  FAIL {$label}" . ($detail !== '' ? " — {$detail}" : '') . "\n";
}

function section(string $title): void
{
    echo "\n{$title}\n" . str_repeat('-', strlen($title)) . "\n";
}

/** Minimum viable payload: everything else is layered on top of this. */
function base_payload(): array
{
    return [
        'name' => 'Ananya Rao',
        'email' => 'ananya@example.com',
        'contact_method' => 'email',
        'phone' => '+91 98100 00000',
        'project_type' => 'residential',
        'location' => 'Greater Kailash, New Delhi',
        'area' => '1200',
        'services' => ['interior-design-and-execution', 'false-ceiling-and-electrical'],
        'brief' => 'We are renovating a three-bedroom flat and need interiors, false ceilings and flooring.',
        'budget_range' => '15-30l',
        'start_window' => '1-3-months',
        'callback_time' => 'morning',
        'consent' => '1',
        'form_started' => (string) ((int) round(microtime(true) * 1000) - 9000),
    ];
}

section('Accepted payload');

$result = validate_enquiry(base_payload());
check('no errors for a complete payload', $result['errors'] === [], json_encode($result['errors']));
check('email is lowercased', $result['data']['email'] === 'ananya@example.com');
check('services are kept in order', $result['data']['services'] === ['interior-design-and-execution', 'false-ceiling-and-electrical']);
check('optional budget kept when valid', $result['data']['budget_range'] === '15-30l');
check('source defaults to form', $result['data']['source'] === 'form');
check('phone kept verbatim', $result['data']['phone'] === '+91 98100 00000');

section('Required fields');

$empty = validate_enquiry([]);
foreach (['name', 'email', 'contact_method', 'project_type', 'location', 'brief', 'consent'] as $field) {
    check("empty payload flags {$field}", isset($empty['errors'][$field]));
}
check('no bot flag when form_started is missing', !isset($empty['errors']['_bot']));

$short = base_payload();
$short['name'] = 'A';
$short['location'] = '';
$short['brief'] = 'Too short';
$short['email'] = 'not-an-email';
$r = validate_enquiry($short);
check('one-character name rejected', isset($r['errors']['name']));
check('empty location rejected', isset($r['errors']['location']));
check('19-character brief rejected', isset($r['errors']['brief']));
check('invalid email rejected', isset($r['errors']['email']));

section('Boundaries');

foreach ([
    ['name', str_repeat('a', 121), false],
    ['name', str_repeat('a', 120), true],
    ['brief', str_repeat('b', 2000), true],
    ['brief', str_repeat('b', 2001), false],
    ['location', str_repeat('c', 161), false],
    ['area', str_repeat('d', 61), false],
] as [$field, $value, $shouldPass]) {
    $payload = base_payload();
    $payload[$field] = $value;
    $r = validate_enquiry($payload);
    check(
        sprintf('%s of %d chars %s', $field, mb_strlen($value), $shouldPass ? 'accepted' : 'rejected'),
        isset($r['errors'][$field]) === !$shouldPass
    );
}

section('Phone rules');

$p = base_payload();
$p['contact_method'] = 'phone';
$p['phone'] = '';
check('phone required when the preferred method is a call', isset(validate_enquiry($p)['errors']['phone']));

$p = base_payload();
$p['contact_method'] = 'email';
$p['phone'] = '';
check('phone optional when email is preferred', !isset(validate_enquiry($p)['errors']['phone']));

$p = base_payload();
$p['phone'] = '123';
check('too-short phone rejected', isset(validate_enquiry($p)['errors']['phone']));

$p = base_payload();
$p['phone'] = '+1 234 567 8901 2345 6';
check('over-long phone rejected', isset(validate_enquiry($p)['errors']['phone']));

$p = base_payload();
$p['contact_method'] = 'whatsapp';
$p['phone'] = '';
check('whatsapp also requires a number', isset(validate_enquiry($p)['errors']['phone']));

section('Enumerations');

$p = base_payload();
$p['contact_method'] = 'carrier-pigeon';
check('unknown contact method rejected', isset(validate_enquiry($p)['errors']['contact_method']));

$p = base_payload();
$p['project_type'] = 'spaceship';
check('unknown project type rejected', isset(validate_enquiry($p)['errors']['project_type']));

$p = base_payload();
$p['budget_range'] = 'one million dollars';
$p['start_window'] = 'next decade';
$p['callback_time'] = 'midnight';
$r = validate_enquiry($p);
check('unknown budget is dropped, not stored', $r['data']['budget_range'] === null);
check('unknown start window is dropped', $r['data']['start_window'] === null);
check('unknown callback time is dropped', $r['data']['callback_time'] === null);

$p = base_payload();
$p['services'] = ['interior-design-and-execution', 'not-a-service', 42, null, 'false-ceiling-and-electrical', 'interior-design-and-execution'];
$r = validate_enquiry($p);
check('unknown service slugs are dropped', $r['data']['services'] === ['interior-design-and-execution', 'false-ceiling-and-electrical']);

$p = base_payload();
$p['services'] = 'epoxy-flooring';
check('single service string is accepted', validate_enquiry($p)['data']['services'] === ['epoxy-flooring']);

section('Consent');

foreach (['1', 'true', 'on', 'yes', 1, true] as $value) {
    $p = base_payload();
    $p['consent'] = $value;
    check('consent value ' . var_export($value, true) . ' accepted', !isset(validate_enquiry($p)['errors']['consent']));
}
foreach (['0', '', 'false', 'no', false, null] as $value) {
    $p = base_payload();
    $p['consent'] = $value;
    check('consent value ' . var_export($value, true) . ' rejected', isset(validate_enquiry($p)['errors']['consent']));
}

section('Bot defences');

$p = base_payload();
$p['website'] = 'https://spam.example';
check('honeypot blocks the submission', isset(validate_enquiry($p)['errors']['_bot']));

$p = base_payload();
$p['form_started'] = (string) ((int) round(microtime(true) * 1000) - 500);
check('submission faster than 3 seconds blocked', isset(validate_enquiry($p)['errors']['_bot']));

$p = base_payload();
$p['form_started'] = '0';
check('missing form_started does not block', !isset(validate_enquiry($p)['errors']['_bot']));

$p = base_payload();
$p['form_started'] = (string) ((int) round(microtime(true) * 1000) + 60000);
check('future form_started does not block', !isset(validate_enquiry($p)['errors']['_bot']));

section('Attribution');

$p = base_payload();
$p['source'] = 'chatbot';
check('chatbot source recorded', validate_enquiry($p)['data']['source'] === 'chatbot');

$p = base_payload();
$p['source'] = 'sms';
check('unknown source falls back to form', validate_enquiry($p)['data']['source'] === 'form');

$p = base_payload();
$p['source_page'] = '/services/epoxy-flooring/';
check('valid source page kept', validate_enquiry($p)['data']['source_page'] === '/services/epoxy-flooring/');

foreach (['https://evil.example/x', '/../etc/passwd', 'javascript:alert(1)', '/a b'] as $bad) {
    $p = base_payload();
    $p['source_page'] = $bad;
    check('unsafe source page dropped: ' . $bad, validate_enquiry($p)['data']['source_page'] === null);
}

section('Escaping');

check('e() escapes angle brackets', e('<script>') === '&lt;script&gt;');
check('e() escapes quotes', e('"x" & \'y\'') === '&quot;x&quot; &amp; &#039;y&#039;');
check('e() handles null', e(null) === '');

section('Summary');
$passed = $checks - $failures;
echo "\n{$passed}/{$checks} checks passed\n";
exit($failures === 0 ? 0 : 1);
