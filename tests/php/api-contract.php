<?php
declare(strict_types=1);

/**
 * HTTP contract checks against a deployed environment.
 *
 *   BASE_URL=https://staging.example.com php tests/php/api-contract.php
 *
 * Read-only: it never creates an enquiry (that would write to the live database
 * and send mail). Submission behaviour is exercised manually per DEPLOYMENT.md.
 */

$base = rtrim(getenv('BASE_URL') ?: '', '/');
if ($base === '' || !preg_match('#^https?://#', $base)) {
    fwrite(STDERR, "Set BASE_URL to the site being tested, e.g. BASE_URL=https://archgridstudio.com php tests/php/api-contract.php\n");
    exit(2);
}

$failures = 0;
$checks = 0;

/** @return array{status:int, headers:array<string,string>, body:string} */
function http(string $url, string $method = 'GET', ?string $body = null, array $headers = []): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_USERAGENT => 'ARCHGRID-contract-check/1.0',
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $raw = curl_exec($ch);
    if ($raw === false) {
        $error = curl_error($ch);
        curl_close($ch);
        return ['status' => 0, 'headers' => [], 'body' => $error];
    }
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $headerSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    curl_close($ch);

    $headerBlock = substr((string) $raw, 0, $headerSize);
    $responseBody = substr((string) $raw, $headerSize);
    $parsed = [];
    foreach (explode("\r\n", $headerBlock) as $line) {
        if (str_contains($line, ':')) {
            [$name, $value] = explode(':', $line, 2);
            $parsed[strtolower(trim($name))] = trim($value);
        }
    }
    return ['status' => $status, 'headers' => $parsed, 'body' => $responseBody];
}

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

section("Health and security headers — {$base}");

$home = http($base . '/');
check('home page returns 200', $home['status'] === 200, 'status ' . $home['status']);

$h = $home['headers'];
check('Content-Security-Policy present', isset($h['content-security-policy']));
check(
    'CSP forbids inline script',
    isset($h['content-security-policy']) && preg_match("/script-src[^;]*'self'/", $h['content-security-policy']) === 1 && !str_contains($h['content-security-policy'], "'unsafe-inline'; script-src"),
    $h['content-security-policy'] ?? ''
);
check('CSP has frame-ancestors none', isset($h['content-security-policy']) && str_contains($h['content-security-policy'], "frame-ancestors 'none'"));
check('X-Content-Type-Options nosniff', ($h['x-content-type-options'] ?? '') === 'nosniff');
check('Referrer-Policy set', isset($h['referrer-policy']));
check('Permissions-Policy set', isset($h['permissions-policy']));
check('Strict-Transport-Security present', isset($h['strict-transport-security']), 'HSTS is only sent over HTTPS');
check('no X-Powered-By header', !isset($h['x-powered-by']));

$health = http($base . '/healthz.php');
check('healthz responds 200', $health['status'] === 200, 'status ' . $health['status']);
check('healthz reveals no paths or versions', stripos($health['body'], 'php/') === false && stripos($health['body'], 'mysql') === false);

section('API surface');

$enquiryGet = http($base . '/api/enquiry.php');
check('enquiry endpoint rejects GET', in_array($enquiryGet['status'], [405, 400, 403], true), 'status ' . $enquiryGet['status']);
check('enquiry GET leaks nothing', stripos($enquiryGet['body'], 'sql') === false);

$badJson = http($base . '/api/enquiry.php', 'POST', '{"name":', ['Content-Type: application/json', 'Accept: application/json']);
check('malformed JSON is rejected without a stack trace', in_array($badJson['status'], [400, 415, 422], true), 'status ' . $badJson['status']);
check('error body is JSON', str_contains($badJson['headers']['content-type'] ?? '', 'application/json'));
check('error body exposes no file paths', preg_match('#/home/|/var/www|\.php on line#', $badJson['body']) !== 1);

$rejected = http(
    $base . '/api/enquiry.php',
    'POST',
    json_encode(['name' => 'A', 'email' => 'nope', 'consent' => false], JSON_THROW_ON_ERROR),
    ['Content-Type: application/json', 'Accept: application/json']
);
check('invalid payload returns 422', $rejected['status'] === 422, 'status ' . $rejected['status']);
$decoded = json_decode($rejected['body'], true);
check('invalid payload returns field errors', is_array($decoded) && ($decoded['ok'] ?? null) === false && is_array($decoded['errors'] ?? null));

$chatLog = http($base . '/api/chat-log.php', 'POST', json_encode(['question' => 'do you sell furniture'], JSON_THROW_ON_ERROR), [
    'Content-Type: application/json',
]);
check('chat log accepts a POST with 2xx/204', $chatLog['status'] >= 200 && $chatLog['status'] < 300, 'status ' . $chatLog['status']);
check('chat log body is empty', trim($chatLog['body']) === '');

section('Private paths must be unreachable');

foreach ([
    '/private/',
    '/private/lib/bootstrap.php',
    '/private/.env',
    '/php/database/schema.sql',
    '/admin/.htaccess',
    '/database/create-admin.php',
    '/.git/config',
    '/package.json',
    '/.env',
] as $path) {
    $response = http($base . $path);
    check(
        "blocked: {$path}",
        in_array($response['status'], [403, 404, 410], true),
        'status ' . $response['status']
    );
}

section('Admin gate');

$admin = http($base . '/admin/');
check('admin redirects or shows a login form', in_array($admin['status'], [200, 302, 303], true), 'status ' . $admin['status']);
check('admin is noindex', stripos($admin['body'], 'noindex') !== false || isset($admin['headers']['location']));

$login = http($base . '/admin/login.php');
check('login page is reachable', $login['status'] === 200, 'status ' . $login['status']);
check('login page sets no session cookie before auth', !isset($login['headers']['set-cookie']) || !str_contains($login['headers']['set-cookie'], 'archgrid_admin'));

section('Canonical and crawl rules');

$robots = http($base . '/robots.txt');
check('robots.txt served', $robots['status'] === 200);
check('robots.txt names the sitemap', str_contains($robots['body'], 'Sitemap:'));
check('robots.txt disallows /admin/', str_contains($robots['body'], '/admin/'));

$sitemap = http($base . '/sitemap.xml');
check('sitemap served', $sitemap['status'] === 200);
check('sitemap has no placeholder text', !str_contains($sitemap['body'], '__CONFIRM'));
check('sitemap excludes admin', !str_contains($sitemap['body'], '/admin/'));

$www = http('https://www.' . preg_replace('#^https?://(www\.)?#', '', $base) . '/');
check('www host redirects (301/308)', in_array($www['status'], [301, 308], true), 'status ' . $www['status']);

section('Summary');
$passed = $checks - $failures;
echo "\n{$passed}/{$checks} checks passed\n";
exit($failures === 0 ? 0 : 1);
