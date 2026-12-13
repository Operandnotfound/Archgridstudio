#!/usr/bin/env node
/**
 * Post-deploy smoke test.
 *
 *   node scripts/smoke-test.mjs https://archgridstudio.com
 *
 * Verifies that pages render, security headers are live, the sitemap and robots
 * files are correct, private paths are refused, and the enquiry endpoint rejects
 * bad input without a 500. It never submits a valid enquiry, so no test data is
 * created on the production database.
 */
const baseArg = process.argv[2] ?? process.env.SMOKE_BASE_URL ?? 'https://archgridstudio.com';
const base = baseArg.replace(/\/$/, '');

const results = [];
const record = (label, ok, detail = '') => {
  results.push({ label, ok, detail });
  console.log(`${ok ? '✔' : '✖'} ${label}${detail ? ` — ${detail}` : ''}`);
};

async function get(path) {
  const response = await fetch(base + path, { redirect: 'follow', headers: { 'User-Agent': 'archgrid-smoke/1.0' } });
  return { response, body: await response.text() };
}

const pages = [
  ['/', 'ARCHGRID STUDIO'],
  ['/about/', 'The studio behind the thread'],
  ['/services/', 'Ten services'],
  ['/services/interior-design-and-execution/', 'Interior design and execution'],
  ['/services/false-ceiling-and-electrical/', 'False ceiling'],
  ['/projects/', 'Design Gallery'],
  ['/process/', 'eight steps'],
  ['/insights/', 'Insights'],
  ['/contact/', 'Tell us about your space'],
  ['/privacy-policy/', 'Privacy Policy'],
  ['/terms-of-use/', 'Terms of Use'],
  ['/cookie-policy/', 'Cookie Policy'],
  ['/disclaimer/', 'Disclaimer'],
];

for (const [path, marker] of pages) {
  try {
    const { response, body } = await get(path);
    const ok = response.status === 200 && body.includes(marker);
    record(`GET ${path}`, ok, `${response.status}${ok ? '' : ' (marker missing)'}`);
  } catch (error) {
    record(`GET ${path}`, false, String(error));
  }
}

// Security headers on the home page.
try {
  const { response } = await get('/');
  const required = [
    'strict-transport-security',
    'content-security-policy',
    'x-content-type-options',
    'referrer-policy',
    'permissions-policy',
  ];
  const missing = required.filter((name) => !response.headers.get(name));
  record('Security headers present', missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : 'all present');

  const csp = response.headers.get('content-security-policy') ?? '';
  record("CSP has no 'unsafe-eval'", !csp.includes("'unsafe-eval'"));
  record("CSP blocks framing", csp.includes("frame-ancestors 'none'"));
} catch (error) {
  record('Security headers present', false, String(error));
}

// robots.txt, sitemap.xml, security.txt
try {
  const { response, body } = await get('/robots.txt');
  record('robots.txt served', response.status === 200 && body.includes('Sitemap:'), `${response.status}`);
} catch (error) {
  record('robots.txt served', false, String(error));
}

try {
  const { response, body } = await get('/sitemap.xml');
  const urlCount = (body.match(/<loc>/g) ?? []).length;
  record('sitemap.xml served', response.status === 200 && urlCount >= 20, `${urlCount} URLs`);
} catch (error) {
  record('sitemap.xml served', false, String(error));
}

try {
  const { response } = await get('/.well-known/security.txt');
  record('security.txt served', response.status === 200, `${response.status}`);
} catch (error) {
  record('security.txt served', false, String(error));
}

// Private paths must not be reachable.
for (const path of ['/private/.env', '/.env', '/database/schema.sql', '/vendor/', '/admin/']) {
  try {
    const { response } = await get(path);
    const ok = path === '/admin/' ? response.status === 200 || response.status === 303 || response.status === 302 : response.status === 403 || response.status === 404;
    record(`Private path ${path} not exposed`, ok, `${response.status}`);
  } catch (error) {
    record(`Private path ${path} not exposed`, false, String(error));
  }
}

// 404 handling.
try {
  const { response } = await get('/this-page-does-not-exist/');
  record('404 returns 404', response.status === 404, `${response.status}`);
} catch (error) {
  record('404 returns 404', false, String(error));
}

// API behaviour: GET rejected, invalid POST rejected, never a 500.
try {
  const response = await fetch(base + '/api/enquiry.php');
  record('API rejects GET', response.status === 405 || response.status === 303, `${response.status}`);
} catch (error) {
  record('API rejects GET', false, String(error));
}

try {
  const response = await fetch(base + '/api/enquiry.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: base },
    body: JSON.stringify({ name: 'x' }),
  });
  const body = await response.json().catch(() => ({}));
  record(
    'API rejects invalid payload with field errors',
    (response.status === 422 || response.status === 403) && (body.errors || body.message),
    `${response.status}`,
  );
} catch (error) {
  record('API rejects invalid payload with field errors', false, String(error));
}

// Health probe.
try {
  const { response, body } = await get('/healthz.php');
  record('healthz.php ok', response.status === 200 && body.includes('ok'), `${response.status}`);
} catch (error) {
  record('healthz.php ok', false, String(error));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length > 0) {
  console.error('Smoke test failed. Fix the items above before announcing go-live.');
  process.exit(1);
}
