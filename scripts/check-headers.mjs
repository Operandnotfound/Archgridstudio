#!/usr/bin/env node
/**
 * Security header verification, in two modes.
 *
 *   node scripts/check-headers.mjs                → validate the shipped .htaccess text
 *   node scripts/check-headers.mjs --live URL     → fetch a page and assert headers
 *
 * The static mode proves the rules are present; the live mode proves the server
 * actually sends them (LiteSpeed honours .htaccess, but verify after deploy).
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const REQUIRED_RULES = [
  ['Strict-Transport-Security', 'max-age=31536000'],
  ['Content-Security-Policy', "frame-ancestors 'none'"],
  ['Content-Security-Policy', "object-src 'none'"],
  ['Content-Security-Policy', "base-uri 'self'"],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['Permissions-Policy', 'geolocation=()'],
  ['Cross-Origin-Opener-Policy', 'same-origin'],
  ['Cross-Origin-Resource-Policy', 'same-site'],
];

const REQUIRED_LIVE = [
  'strict-transport-security',
  'content-security-policy',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy',
];

const liveIndex = process.argv.indexOf('--live');
const liveUrl = liveIndex !== -1 ? process.argv[liveIndex + 1] : null;

if (liveUrl) {
  const response = await fetch(liveUrl, { redirect: 'follow' });
  const missing = REQUIRED_LIVE.filter((name) => !response.headers.get(name));
  const csp = response.headers.get('content-security-policy') ?? '';
  const unsafeInlineScript = /script-src[^;]*'unsafe-inline'/.test(csp);
  const unsafeEval = /'unsafe-eval'/.test(csp);

  console.log(`Live header check: ${liveUrl} → ${response.status}`);
  const failures = [];
  if (missing.length) failures.push(`missing headers: ${missing.join(', ')}`);
  if (unsafeInlineScript) failures.push("script-src allows 'unsafe-inline'");
  if (unsafeEval) failures.push("'unsafe-eval' is allowed");

  if (failures.length) {
    console.error(`✖ ${failures.join('; ')}`);
    process.exit(1);
  }
  console.log('✔ All required security headers present, no unsafe script allowances.');
  process.exit(0);
}

const htaccess = join(root, 'php/public_html/.htaccess');
if (!existsSync(htaccess)) {
  console.error('Missing php/public_html/.htaccess');
  process.exit(1);
}

const text = readFileSync(htaccess, 'utf8');
const missing = REQUIRED_RULES.filter(([header, fragment]) => {
  const lines = text.split('\n').filter((line) => line.trim().startsWith('Header') && line.includes(header));
  return !lines.some((line) => line.includes(fragment));
});

const checks = [
  ['HTTPS redirect', /RewriteCond %\{HTTPS\} !=on[\s\S]{0,120}R=301/.test(text)],
  ['www → non-www redirect', /\^www\\\.\(\.\+\)\$/.test(text)],
  ['Directory listing disabled', /Options -Indexes/.test(text)],
  ['Dotfiles denied', /Require all denied/.test(text)],
  ['Sensitive extensions denied', /env\|sql\|log\|md/.test(text)],
  ['Gzip or Brotli enabled', /mod_brotli|mod_deflate/.test(text)],
  ['Immutable caching on assets', /immutable/.test(text)],
  ['No ETag on static assets', /FileETag None/.test(text)],
  ['Error documents set', /ErrorDocument 404/.test(text)],
];

let failed = false;
console.log('Static .htaccess review');
console.log('─'.repeat(52));
for (const [label, ok] of checks) {
  if (!ok) failed = true;
  console.log(`${ok ? '✔' : '✖'} ${label}`);
}
for (const [header, fragment] of missing) {
  failed = true;
  console.log(`✖ ${header} missing fragment: ${fragment}`);
}
console.log('─'.repeat(52));

if (failed) process.exit(1);
console.log('✔ All header and redirect rules present. Run with --live https://… after deploy.');
