#!/usr/bin/env node
/**
 * Baseline snapshot (R0).
 *
 * Records the size of what the client has already accepted, so later phases
 * can be compared against a real number instead of a memory.
 * Writes baseline-metrics.json at the repo root.
 *
 *   node scripts/baseline-snapshot.mjs                  # dist/
 *   node scripts/baseline-snapshot.mjs --dir preview-pages --base /Archgridstudio
 *
 * Zero dependencies. Every number comes from the files on disk; nothing is
 * estimated. Exit code is 0 even when a budget is exceeded — the snapshot is a
 * record, the contract is the gate — but breaches are printed plainly.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative, sep } from 'node:path';

const BUDGETS = {
  jsGzipExcl3d: 90 * 1024,
  cssGzip: 40 * 1024,
  heroBytes: 120 * 1024,
};

function parseArgs(argv) {
  const out = { dir: 'dist', base: '', out: 'baseline-metrics.json' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dir') out.dir = argv[++i];
    else if (argv[i] === '--base') out.base = (argv[++i] || '').replace(/\/$/, '');
    else if (argv[i] === '--out') out.out = argv[++i];
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const gzipSize = (path) => gzipSync(readFileSync(path)).length;
const rawSize = (path) => statSync(path).size;

const walk = (root, filter = () => true) => {
  const out = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (filter(entry.name)) out.push(full);
    }
  };
  visit(root);
  return out.sort();
};

const routeOf = (root, file) => {
  const rel = relative(root, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
};

const attrOf = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return m ? m[1] : null;
};

const groupOf = (file) => {
  const name = file.split('/').pop() || '';
  if (name.startsWith('three.')) return 'webgl';
  if (name.startsWith('gsap.')) return 'motion';
  return 'app';
};

const diskAsset = (root, base, ref) => {
  if (!ref) return null;
  let path = ref.split('#')[0].split('?')[0];
  if (base) {
    if (path === base) path = '/';
    else if (path.startsWith(`${base}/`)) path = path.slice(base.length);
  }
  if (!path.startsWith('/')) return null;
  const full = join(root, path.replace(/^\//, ''));
  try {
    if (!statSync(full).isFile()) return null;
  } catch {
    return null;
  }
  return full;
};

let commit = 'unknown';
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  /* snapshot still valid outside git */
}

const htmlFiles = walk(args.dir, (name) => name.endsWith('.html'));
const bundleCache = new Map();

const describe = (file) => {
  if (!bundleCache.has(file)) {
    bundleCache.set(file, {
      file: relative(args.dir, file).split(sep).join('/'),
      group: groupOf(file),
      rawBytes: rawSize(file),
      gzipBytes: gzipSize(file),
    });
  }
  return bundleCache.get(file);
};

const pages = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const route = routeOf(args.dir, file);

  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)]
    .map((m) => diskAsset(args.dir, args.base, m[1]))
    .filter(Boolean)
    .map(describe);
  const links = [...html.matchAll(/<link\b[^>]*>/gi)]
    .filter((m) => (attrOf(m[0], 'rel') || '').toLowerCase() === 'stylesheet')
    .map((m) => diskAsset(args.dir, args.base, attrOf(m[0], 'href')))
    .filter(Boolean)
    .map(describe);

  const images = [...html.matchAll(/<img\b[^>]*>/gi)];
  const imageFiles = images.map((m) => diskAsset(args.dir, args.base, attrOf(m[0], 'src'))).filter(Boolean);
  const imageBytes = imageFiles.reduce((sum, file) => sum + rawSize(file), 0);

  const jsGzip = scripts.reduce((sum, s) => sum + s.gzipBytes, 0);
  const jsGzipExcl3d = scripts.filter((s) => s.group !== 'webgl').reduce((sum, s) => sum + s.gzipBytes, 0);

  pages.push({
    route,
    htmlBytes: rawSize(file),
    htmlGzipBytes: gzipSize(file),
    images: images.length,
    imageBytes,
    largestImageBytes: imageFiles.reduce((max, file) => Math.max(max, rawSize(file)), 0),
    jsGzip,
    jsGzipExcl3d,
    cssGzip: links.reduce((sum, l) => sum + l.gzipBytes, 0),
    scripts: scripts.map((s) => ({ file: s.file, group: s.group, gzipBytes: s.gzipBytes })),
    styles: links.map((l) => ({ file: l.file, gzipBytes: l.gzipBytes })),
  });
}

// Emitted bundles, including chunks that only load on demand (three.js, gsap)
// and therefore never appear in the served HTML.
for (const file of walk(join(args.dir, '_assets'), (name) => /\.(?:js|css)$/.test(name))) describe(file);

const allBundles = [...bundleCache.values()];
const home = pages.find((p) => p.route === '/') || pages[0];

const metrics = {
  generatedAt: new Date().toISOString(),
  commit,
  dir: args.dir,
  base: args.base,
  pages: pages.sort((a, b) => a.route.localeCompare(b.route)),
  bundles: {
    js: allBundles.filter((b) => b.file.endsWith('.js')).sort((a, b) => b.rawBytes - a.rawBytes),
    css: allBundles.filter((b) => b.file.endsWith('.css')).sort((a, b) => b.rawBytes - a.rawBytes),
  },
  summary: {
    pages: pages.length,
    htmlBytesTotal: pages.reduce((sum, p) => sum + p.htmlBytes, 0),
    home: home
      ? {
          route: home.route,
          htmlBytes: home.htmlBytes,
          jsGzip: home.jsGzip,
          jsGzipExcl3d: home.jsGzipExcl3d,
          cssGzip: home.cssGzip,
          images: home.images,
          imageBytes: home.imageBytes,
          largestImageBytes: home.largestImageBytes,
        }
      : null,
    jsGzipExcl3dLargest: pages.reduce((max, p) => (p.jsGzipExcl3d > max ? p.jsGzipExcl3d : max), 0),
    cssGzipLargest: pages.reduce((max, p) => (p.cssGzip > max ? p.cssGzip : max), 0),
  },
  budgets: BUDGETS,
};

writeFileSync(args.out, `${JSON.stringify(metrics, null, 2)}\n`);

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log('');
console.log(`BASELINE SNAPSHOT — ${pages.length} pages — ${args.dir}${args.base} — commit ${commit}`);
console.log('-'.repeat(78));
console.log(`home JS (excl. three.js)  ${kb(home.jsGzipExcl3d)} gzip   budget ${kb(BUDGETS.jsGzipExcl3d)}`);
console.log(`largest page JS (excl.)   ${kb(metrics.summary.jsGzipExcl3dLargest)} gzip`);
console.log(`largest page CSS          ${kb(metrics.summary.cssGzipLargest)} gzip   budget ${kb(BUDGETS.cssGzip)}`);
console.log(`home HTML                 ${kb(home.htmlBytes)} raw, ${kb(home.htmlGzipBytes)} gzip`);
console.log(`home images in markup     ${home.images} files, ${kb(home.imageBytes)} on disk, largest ${kb(home.largestImageBytes)}`);
console.log(`bundles                   ${metrics.bundles.js.length} JS, ${metrics.bundles.css.length} CSS`);
for (const bundle of metrics.bundles.js) console.log(`  ${bundle.group.padEnd(7)} ${bundle.file.padEnd(58)} ${kb(bundle.gzipBytes)}`);
console.log(`written                   ${args.out}`);
console.log('');
