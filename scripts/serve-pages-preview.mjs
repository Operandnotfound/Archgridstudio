#!/usr/bin/env node
/**
 * Serve `preview-pages/` exactly as GitHub Pages will, so the project-path build
 * can be tested before it is published:
 *
 *   https://host/Archgridstudio/…  →  preview-pages/…
 *
 * Anything outside the base path returns the site's own 404 page, like Pages.
 *
 *   node scripts/serve-pages-preview.mjs [--port 4322]
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'preview-pages');
const BASE = '/Archgridstudio';
const portArg = process.argv.indexOf('--port');
const port = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.PORT ?? 4322);

if (!existsSync(dir)) {
  console.error('preview-pages/ not found — run `npm run build:pages` first.');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const resolveFile = (urlPath) => {
  let rel = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  if (rel.endsWith('/')) rel += 'index.html';
  const full = join(dir, rel);
  if (!full.startsWith(dir)) return null;
  if (existsSync(full) && statSync(full).isFile()) return full;
  if (existsSync(full) && statSync(full).isDirectory() && existsSync(join(full, 'index.html'))) return join(full, 'index.html');
  if (!extname(rel) && existsSync(join(dir, `${rel}.html`))) return join(dir, `${rel}.html`);
  return null;
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  // Friendlier than a 404 when opened at the root of the local server.
  if (url.pathname === '/') {
    res.writeHead(302, { Location: `${BASE}/` });
    res.end();
    return;
  }

  if (!url.pathname.startsWith(BASE)) {
    const notFound = resolveFile('/404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(notFound ? readFileSync(notFound) : 'Not found');
    return;
  }

  const rel = url.pathname.slice(BASE.length) || '/';
  const file = resolveFile(rel);
  if (!file) {
    const notFound = resolveFile('/404.html');
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(notFound ? readFileSync(notFound) : 'Not found');
    return;
  }

  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': extname(file) === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  res.end(readFileSync(file));
}).listen(port, '0.0.0.0', () => {
  console.log(`Pages preview: http://localhost:${port}${BASE}/  (serving preview-pages/)`);
});
