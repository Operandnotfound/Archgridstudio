#!/usr/bin/env node
/**
 * Duplicate-paragraph check.
 *
 * Ten service pages that repeat the same sentences are thin, near-duplicate
 * documents — bad for readers and for search. This scans the built HTML and
 * fails when a substantial paragraph appears on more than one page.
 *
 *   node scripts/check-duplicates.mjs            check dist/
 *   node scripts/check-duplicates.mjs --warn     report, exit 0
 *
 * Short lines (under MIN_LENGTH characters) are ignored: labels, captions and
 * legal one-liners are expected to repeat. Deliberate shared blocks — the
 * neutral delivery-model sentence, the illustrative-visual label — are listed in
 * ALLOWED below with the reason they are shared.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const WARN_ONLY = process.argv.includes('--warn');
const MIN_LENGTH = 140;

/** Shared-on-purpose sentences, compared after normalisation. */
const ALLOWED = new Set([
  // Delivery model is intentionally identical across service pages until the
  // owner confirms in-house vs partner delivery (see CONTENT_TODO.md).
  'each service is delivered directly or coordinated with specialist partners as agreed in the scope, and the engagement model for your project is written into your quotation.',
]);

if (!existsSync(dist)) {
  console.error('dist/ not found — run npm run build first.');
  process.exit(2);
}

const pages = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (entry.endsWith('.html')) pages.push(full);
  }
};
walk(dist);

const decode = (text) =>
  text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalise = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

/**
 * A summary legitimately appears twice by design: as the page's meta
 * description and as the standfirst or card excerpt that points at it. Those
 * are excerpts, not duplicated body copy, so they are excluded by value and by
 * the card/excerpt classes that carry them.
 */
const excerptClasses = /class="[^"]*(card__body|card__excerpt|excerpt|standfirst|lede)[^"]*"/;
const metaDescriptions = new Set();

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const meta = html.match(/<meta name="description" content="([^"]*)"/);
  if (meta?.[1]) metaDescriptions.add(normalise(decode(meta[1])));
}

const seen = new Map();

for (const file of pages) {
  const html = readFileSync(file, 'utf8');
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/);
  if (!mainMatch) continue;
  const route = '/' + relative(dist, file).replace(/index\.html$/, '').replace(/\\/g, '/');

  for (const match of mainMatch[0].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    if (excerptClasses.test(match[0])) continue;
    const text = decode(match[1] ?? '');
    if (text.length < MIN_LENGTH) continue;
    const key = normalise(text);
    if (key.length < MIN_LENGTH || ALLOWED.has(key) || metaDescriptions.has(key)) continue;
    const record = seen.get(key) ?? { text, routes: new Set() };
    record.routes.add(route);
    seen.set(key, record);
  }
}

const duplicates = [...seen.values()].filter((record) => record.routes.size > 1);

console.log(`\nDuplicate-paragraph check — ${pages.length} pages, ${seen.size} distinct paragraphs`);
console.log('─'.repeat(60));

if (duplicates.length === 0) {
  console.log(`✔ No paragraph over ${MIN_LENGTH} characters appears on more than one page.`);
  process.exit(0);
}

console.log(`✖ ${duplicates.length} paragraph(s) repeat across pages:\n`);
for (const record of duplicates) {
  console.log(`  ${record.text.slice(0, 110)}…`);
  console.log(`    on: ${[...record.routes].join(', ')}\n`);
}

process.exit(WARN_ONLY ? 0 : 1);
