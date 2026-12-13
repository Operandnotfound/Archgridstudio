#!/usr/bin/env node
/**
 * Performance budget gate.
 *
 * Fails the build when:
 *   - initial route JS (everything the first page loads eagerly) exceeds 90KB gzip;
 *   - total CSS exceeds 40KB gzip;
 *   - the hero image exceeds 120KB;
 *   - the WebGL chunk is referenced eagerly anywhere.
 *
 * "Initial" deliberately excludes the lazy chunks: Three.js, GSAP, the chatbot
 * KB and the matcher, which are only fetched after first paint or interaction.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const assets = join(dist, '_assets');
const mode = process.argv.includes('--fail') ? 'fail' : 'warn';

const LIMITS = {
  initialJs: 90 * 1024,
  css: 40 * 1024,
  hero: 120 * 1024,
};

const LAZY_PATTERNS = [/^three\./, /^gsap\./, /^chatbot-kb\./, /^chatbot-matcher\./, /^scene\./, /^spiral\./];

if (!existsSync(assets)) {
  console.error('No dist/_assets found. Run astro build first.');
  process.exit(mode === 'fail' ? 1 : 0);
}

const files = readdirSync(assets).map((name) => {
  const path = join(assets, name);
  const size = statSync(path).size;
  const gz = gzipSync(readFileSync(path)).length;
  return { name, size, gz };
});

const js = files.filter((f) => extname(f.name) === '.js');
const css = files.filter((f) => extname(f.name) === '.css');

const initialJs = js.filter((f) => !LAZY_PATTERNS.some((p) => p.test(f.name)));
const lazyJs = js.filter((f) => LAZY_PATTERNS.some((p) => p.test(f.name)));
const initialJsGz = initialJs.reduce((n, f) => n + f.gz, 0);
const cssGz = css.reduce((n, f) => n + f.gz, 0);

// Hero image: the preloaded hero variant.
const heroCandidates = [
  join(dist, 'images/generated/archgrid-studio-living-room-concept-768.avif'),
  join(dist, 'images/generated/archgrid-studio-living-room-concept-768.webp'),
  join(dist, 'images/generated/archgrid-studio-living-room-concept-768.jpg'),
];
const heroSizes = heroCandidates.filter((p) => existsSync(p)).map((p) => ({ path: p, size: statSync(p).size }));
const hero = heroSizes.sort((a, b) => b.size - a.size)[0] ?? { path: '(none)', size: 0 };

// Eager Three.js check: no HTML may reference the three chunk in a <script src>.
const htmlFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (['_assets', 'images', 'fonts'].includes(entry)) continue;
      walk(full);
    } else if (extname(entry) === '.html') htmlFiles.push(full);
  }
};
walk(dist);

const eagerThree = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const matches = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  for (const src of matches) {
    if (/three\.|gsap\./.test(src)) eagerThree.push(`${file} → ${src}`);
  }
}

const kb = (n) => `${(n / 1024).toFixed(1)}KB`;

const rows = [
  ['Initial route JS (gzip)', initialJsGz, LIMITS.initialJs],
  ['Total CSS (gzip)', cssGz, LIMITS.css],
  ['Hero image (largest variant)', hero.size, LIMITS.hero],
];

let failed = false;
console.log('Performance budgets');
console.log('─'.repeat(58));
for (const [label, value, limit] of rows) {
  const ok = value <= limit;
  if (!ok) failed = true;
  console.log(`${ok ? '✔' : '✖'} ${label.padEnd(32)} ${kb(value).padStart(9)} / ${kb(limit)}`);
}
console.log('─'.repeat(58));
console.log(`  Lazy chunks (not counted): ${lazyJs.map((f) => `${f.name} ${kb(f.gz)}`).join(', ') || 'none'}`);

if (eagerThree.length > 0) {
  failed = true;
  console.log('✖ WebGL/GSAP chunks are referenced eagerly:');
  for (const line of eagerThree) console.log(`   ${line}`);
}

if (failed) {
  if (mode === 'fail') {
    console.error('\nBudget exceeded — build blocked.');
    process.exit(1);
  }
  console.warn('\nBudget exceeded (preview build continues).');
} else {
  console.log('\nAll budgets met.');
}
