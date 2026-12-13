#!/usr/bin/env node
/**
 * Preview server for design review — NOT part of the deployment.
 *
 * Serves the static build exactly as `astro preview` would, and adds in-memory
 * stand-ins for the three PHP endpoints so the enquiry form, the assistant's
 * unmatched-question logging and `/healthz.php` behave in the preview instead of
 * 404ing. Nothing is stored, no mail is sent, and the responses are shaped like
 * the real ones so the client-side code paths are the same ones that ship.
 *
 *   node scripts/preview-server.mjs [port]
 *
 * The real endpoints live in php/public_html/api/ and run on Hostinger.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const port = Number(process.argv[2] ?? process.env.PORT ?? 4321);

if (!existsSync(dist)) {
  console.error('dist/ not found — run `npm run build:preview` first.');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

/** Minimal mirror of php/private/lib/validation.php, for preview feedback only. */
function validatePreview(input) {
  const errors = {};
  const text = (key) => String(input[key] ?? '').trim();
  if (text('name').length < 2) errors.name = 'Please enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text('email'))) errors.email = 'Please enter a valid email address.';
  if (!['email', 'phone', 'whatsapp'].includes(text('contact_method'))) errors.contact_method = 'Choose how you would like to be contacted.';
  if (!['residential', 'commercial', 'renovation', 'specialist'].includes(text('project_type'))) errors.project_type = 'Choose a project type.';
  if (text('location').length < 2) errors.location = 'Please tell us where the project is.';
  if (text('brief').length < 20) errors.brief = 'A short brief of at least 20 characters helps us respond usefully.';
  if (!['1', 'true', 'on', 1, true].includes(input.consent)) errors.consent = 'Please confirm you agree to the privacy terms.';
  const digits = text('phone').replace(/\D/g, '');
  if (text('contact_method') !== 'email' && digits === '') errors.phone = 'Add a number so we can reach you this way.';
  if (text('website') !== '') errors._bot = 'blocked';
  return errors;
}

const json = (res, status, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
};

const readBody = (req) =>
  new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) req.destroy();
    });
    req.on('end', () => resolve(raw));
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname;

  /* ------------------------------ mock endpoints ----------------------------- */
  if (path === '/healthz.php') {
    return json(res, 200, { status: 'ok', mode: 'preview-mock' });
  }

  if (path === '/api/chat-log.php' && req.method === 'POST') {
    res.writeHead(204).end();
    return;
  }

  if (path === '/api/csrf.php') {
    return json(res, 200, { ok: true, token: 'preview-token' });
  }

  if (path === '/api/enquiry.php') {
    if (req.method !== 'POST') {
      return json(res, 405, { ok: false, message: 'Method not allowed.' });
    }
    const raw = await readBody(req);
    let input = {};
    try {
      input = JSON.parse(raw || '{}');
    } catch {
      return json(res, 400, { ok: false, message: 'Malformed request.' });
    }
    const errors = validatePreview(input);
    if (Object.keys(errors).length > 0) {
      const bot = errors._bot;
      delete errors._bot;
      if (bot) return json(res, 202, { ok: true, ref: 'PREVIEW-BOT' });
      return json(res, 422, { ok: false, errors, message: 'Please check the highlighted fields.' });
    }
    const ref = `PREVIEW-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    const wantsJson = (req.headers.accept ?? '').includes('application/json');
    if (wantsJson) return json(res, 200, { ok: true, ref });
    res.writeHead(303, { Location: `/thank-you/?ref=${ref}` }).end();
    return;
  }

  /* -------------------------------- static files ---------------------------- */
  if (path === '/.well-known/security.txt') {
    // Astro copies public/.well-known through, but allow a direct probe anyway.
    const file = join(dist, '.well-known/security.txt');
    if (existsSync(file)) {
      const body = readFileSync(file);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': body.length }).end(body);
      return;
    }
  }

  let file = join(dist, decodeURIComponent(path));
  let status = 200;

  try {
    if (statSync(file).isDirectory()) {
      if (!path.endsWith('/')) {
        res.writeHead(301, { Location: `${path}/` }).end();
        return;
      }
      file = join(file, 'index.html');
    }
    if (!statSync(file).isFile()) throw new Error('not a file');
  } catch {
    status = 404;
    file = join(dist, '404.html');
  }

  try {
    const body = readFileSync(file);
    res.writeHead(status, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    res.end(body);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end('Preview error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`ARCHGRID STUDIO preview on http://0.0.0.0:${port}`);
  console.log('Static build from dist/, with mocked /api/* and /healthz.php.');
  console.log('Real endpoints: php/public_html/api/ — see DEPLOYMENT.md.');
});
