#!/usr/bin/env node
/**
 * GitHub Pages client preview.
 *
 * Takes the preview-mode build in `dist/` and turns it into a static tree that
 * can be served from a project path (`https://<owner>.github.io/Archgridstudio/`)
 * without a PHP runtime:
 *
 *   · every root-absolute URL is rewritten to the project path
 *   · the canonical host is rewritten to the Pages host (the build is noindex,
 *     so this cannot compete with the real site)
 *   · `.nojekyll` is added so `_assets/` is served
 *   · the result is validated: every internal link, image, font and script in
 *     the rewritten tree must resolve to a real file
 *
 * Run through `npm run build:pages`, which builds with `PREVIEW=1` first.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, relative, extname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const out = join(root, 'preview-pages');

const BASE = '/Archgridstudio';
const PAGES_HOST = 'https://operandnotfound.github.io';

/** Hosts a visitor may be sent to on purpose (a click, not a request). */
const OUTBOUND_LINK_HOSTS = new Set(['wa.me', 'www.instagram.com', 'instagram.com']);
const LIVE_HOST = 'https://archgridstudio.com';

const SEGMENTS = [
  '_assets',
  'images',
  'fonts',
  'scripts',
  'api',
  '.well-known',
  'services',
  'projects',
  'process',
  'insights',
  'about',
  'contact',
  'privacy-policy',
  'terms-of-use',
  'cookie-policy',
  'disclaimer',
  'thank-you',
  '404.html',
  'sitemap.xml',
  'robots.txt',
  'site.webmanifest',
  'favicon.svg',
  'humans.txt',
];

if (!existsSync(dist)) {
  console.error('dist/ not found — run `PREVIEW=1 astro build` first (npm run build:pages does this).');
  process.exit(1);
}

if (!readFileSync(join(dist, 'index.html'), 'utf8').includes('data-preview="true"')) {
  console.error('dist/ was not built in preview mode. Run: PREVIEW=1 astro build');
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pathPattern = new RegExp(`(?<![\\w.:/-])/(?=(${SEGMENTS.map(escape).join('|')})(?![\\w-]))`, 'g');

/**
 * Rewrite one text file: the live host becomes the Pages origin, and any
 * root-absolute path becomes a project-relative path. Protocol-relative URLs
 * (`//host`), fragments (`url(#id)`) and already-rewritten paths are untouched.
 */
const rewrite = (text) =>
  text
    .replaceAll(LIVE_HOST, PAGES_HOST + BASE)
    .replace(pathPattern, `${BASE}/`)
    // Bare root: the logo and the "Home" links point at "/".
    .replace(/((?:href|src|action|poster)=")\/(?=")/g, `$1${BASE}/`);

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else files.push(full);
  }
};
walk(dist);

const TEXT = new Set(['.html', '.css', '.js', '.xml', '.txt', '.webmanifest', '.json', '.svg']);
let rewritten = 0;

for (const file of files) {
  const rel = relative(dist, file);
  const target = join(out, rel);
  mkdirSync(dirname(target), { recursive: true });
  if (TEXT.has(extname(file))) {
    const before = readFileSync(file, 'utf8');
    const after = rewrite(before);
    if (after !== before) rewritten += 1;
    writeFileSync(target, after);
  } else {
    copyFileSync(file, target);
  }
}

writeFileSync(join(out, '.nojekyll'), '');
// GitHub Pages serves 404.html for unknown paths; keep the site's own page.
if (existsSync(join(out, '404.html'))) {
  writeFileSync(join(out, '404.html'), readFileSync(join(out, '404.html'), 'utf8'));
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */
const htmlFiles = files.filter((f) => extname(f) === '.html').map((f) => relative(dist, f));
const problems = [];
const resolved = new Map();

const exists = (urlPath) => {
  const clean = urlPath.split('#')[0].split('?')[0];
  if (!clean.startsWith(BASE)) return false;
  let rel = clean.slice(BASE.length);
  if (rel === '' || rel === '/') rel = '/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  if (!extname(rel)) rel += '/index.html';
  return existsSync(join(out, rel));
};

for (const rel of htmlFiles) {
  const html = readFileSync(join(out, rel), 'utf8');
  const url = '/' + rel.replace(/index\.html$/, '');
  resolved.set(url, true);

  // 1. No root-absolute URL may survive the rewrite.
  for (const m of html.matchAll(/(?:href|src|poster|action)="(\/(?!Archgridstudio)[^"]*)"/g)) {
    if (m[1].startsWith('//')) continue;
    problems.push(`${url}: unrewritten path ${m[1]}`);
  }

  // 2. Every internal link must resolve inside the output tree.
  const refs = [];
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) refs.push(m[1]);
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of m[1].split(',')) refs.push(part.trim().split(/\s+/)[0]);
  }
  for (const ref of refs) {
    if (!ref || ref.startsWith('#') || ref.startsWith('data:') || ref.startsWith('mailto:') || ref.startsWith('tel:')) continue;
    if (/^https?:\/\//.test(ref)) {
      if (ref.startsWith(PAGES_HOST)) continue;
      // Outbound profile links are legitimate on the real site (WhatsApp,
      // Instagram) and cost the preview nothing: they only fire when clicked.
      // The "no third-party requests" rule is enforced by check-spec SEO-5,
      // which looks at subresources rather than anchors.
      const host = new URL(ref).host;
      if (OUTBOUND_LINK_HOSTS.has(host)) continue;
      problems.push(`${url}: external reference ${ref}`);
      continue;
    }
    if (ref.startsWith('//')) continue;
    if (!exists(ref)) problems.push(`${url}: broken reference ${ref}`);
  }

  // 3. Inline styles and CSS-in-HTML font paths.
  for (const m of html.matchAll(/url\((\/[^)]+)\)/g)) {
    if (!exists(m[1])) problems.push(`${url}: broken inline url(${m[1]})`);
  }
}

// 4. Stylesheets and scripts must be rewritten too.
for (const rel of files.map((f) => relative(dist, f)).filter((f) => ['.css', '.js'].includes(extname(f)))) {
  const text = readFileSync(join(out, rel), 'utf8');
  for (const m of text.matchAll(/url\((\/[^)]+)\)/g)) {
    if (!exists(m[1])) problems.push(`${rel}: broken url(${m[1]})`);
  }
  for (const m of text.matchAll(/["'`](\/(?!Archgridstudio)[a-z][a-z0-9-]*\/[^"'`]*)["'`]/g)) {
    if (/^\/(api|services|contact|projects|process|insights|about|thank-you|privacy-policy|terms-of-use|cookie-policy|disclaimer)\b/.test(m[1])) {
      problems.push(`${rel}: unrewritten navigation string ${m[1]}`);
    }
  }
}

const pages = htmlFiles.filter((f) => f.endsWith('index.html')).length;

if (problems.length > 0) {
  console.error(`\n✖ Pages preview is not shippable — ${problems.length} problem(s):\n`);
  for (const p of [...new Set(problems)].slice(0, 40)) console.error(`  ${p}`);
  process.exit(1);
}

const sizeMb = (dirSize(out) / 1024 / 1024).toFixed(1);
console.log(`
GitHub Pages preview ready
──────────────────────────────────────────────────────────────
  output        preview-pages/
  pages         ${pages}
  files         ${files.length}
  rewritten     ${rewritten} text files
  size          ${sizeMb} MB
  base path     ${BASE}/
  url           ${PAGES_HOST}${BASE}/
  indexing      noindex on every page, robots.txt disallows all
  backend       none: the enquiry form demonstrates a submission
──────────────────────────────────────────────────────────────
Every internal link, image, font and script in the rewritten tree resolves.
Upload happens from .github/workflows/pages.yml on push.
`);

function dirSize(dir) {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const info = statSync(full);
    total += info.isDirectory() ? dirSize(full) : info.size;
  }
  return total;
}
