#!/usr/bin/env node
/**
 * Keyword-cluster conformance.
 *
 * The deck (section 2, pages 5–6) gives every service a keyword cluster, and
 * section 8 maps those phrases to pages. This script checks that each service
 * page actually carries its cluster in language a reader would use — and that
 * nobody has "solved" it by stuffing the phrase into alt text or repeating it
 * until the page reads like a spreadsheet.
 *
 * Source of truth: src/data/keywords.json (imported by src/data/services.ts, so
 * the site and this check can never drift apart).
 *
 *   node scripts/check-keywords.mjs [--warn]
 *
 * Pass thresholds per service page:
 *   - at least 3 of the cluster's phrases appear in <main>
 *   - at least 1 phrase appears in <title> or the meta description
 *   - no phrase appears more than 18 times inside <main>
 *   - no alt attribute is a keyword list: it may describe the subject (an image
 *     of a modular kitchen must say so), but three or more cluster phrases in
 *     one alt, or a semicolon-separated alt, is stuffing, not description
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const warnOnly = process.argv.includes('--warn');

const MIN_MATCHES = 3;
const MAX_OCCURRENCES = 18;

const cluster = JSON.parse(readFileSync(join(root, 'src/data/keywords.json'), 'utf8'));
const slugs = Object.keys(cluster).filter((k) => !k.startsWith('_'));

const rows = [];
const failures = [];

for (const slug of slugs) {
  const file = join(root, 'dist/services', slug, 'index.html');
  let dom;
  try {
    dom = new JSDOM(readFileSync(file, 'utf8'));
  } catch {
    failures.push(`${slug}: built page missing at dist/services/${slug}/index.html — run the build first`);
    continue;
  }
  const doc = dom.window.document;
  const main = doc.querySelector('main');
  if (!main) {
    failures.push(`${slug}: no <main> element`);
    continue;
  }

  const mainText = (main.textContent ?? '').replace(/\s+/g, ' ').toLowerCase();
  const head = `${doc.title} ${doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? ''}`.toLowerCase();
  const alts = [...doc.querySelectorAll('img')].map((img) => (img.getAttribute('alt') ?? '').toLowerCase());

  const phrases = cluster[slug];
  const counts = new Map(phrases.map((p) => [p.toLowerCase(), 0]));
  for (const phrase of counts.keys()) {
    let index = mainText.indexOf(phrase);
    while (index !== -1) {
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
      index = mainText.indexOf(phrase, index + phrase.length);
    }
  }

  const matched = [...counts.entries()].filter(([, n]) => n > 0).map(([p]) => p);
  const inHead = phrases.filter((p) => head.includes(p.toLowerCase()));
  const worst = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const stuffedAlt = alts.filter((alt) => {
    const hits = phrases.filter((p) => alt.includes(p.toLowerCase()));
    return hits.length >= 3 || alt.includes(';');
  });

  const problems = [];
  if (matched.length < MIN_MATCHES) problems.push(`only ${matched.length}/${phrases.length} cluster phrases present (need ${MIN_MATCHES})`);
  if (inHead.length === 0) problems.push('no cluster phrase in the title or meta description');
  if (worst[1] > MAX_OCCURRENCES) problems.push(`"${worst[0]}" repeated ${worst[1]}× inside <main> (max ${MAX_OCCURRENCES})`);
  if (stuffedAlt.length > 0) problems.push(`alt text reads as a keyword list: "${stuffedAlt[0]}"`);

  if (problems.length > 0) failures.push(`${slug}: ${problems.join('; ')}`);

  rows.push({
    slug,
    matched: matched.length,
    total: phrases.length,
    worst: `${worst[0]} ×${worst[1]}`,
    head: inHead.slice(0, 2).join(', ') || '—',
    ok: problems.length === 0,
  });
}

const pad = (v, n) => String(v).padEnd(n);
console.log('\nKeyword-cluster check — deck §2 clusters, one service page each');
console.log('─'.repeat(108));
console.log(`${pad('service page', 32)}${pad('phrases', 9)}${pad('most used', 30)}${pad('in title/desc', 34)}ok`);
for (const r of rows) {
  console.log(`${pad(r.slug, 32)}${pad(`${r.matched}/${r.total}`, 9)}${pad(r.worst, 30)}${pad(r.head.slice(0, 32), 34)}${r.ok ? '✔' : '✖'}`);
}
console.log('─'.repeat(108));

if (failures.length > 0) {
  console.log(`\n${warnOnly ? '⚠' : '✖'} ${failures.length} service page(s) below threshold:\n`);
  for (const f of failures) console.log(`  ${f}`);
  if (!warnOnly) process.exit(1);
} else {
  console.log(`\n✔ All ${rows.length} service pages carry their deck keyword cluster naturally.`);
}

console.log(`
Notes:
  · Thresholds: ≥${MIN_MATCHES} phrases in <main>, ≥1 phrase in title/description,
    ≤${MAX_OCCURRENCES} repetitions of any phrase, no alt written as a keyword list.
  · The clusters are never rendered as a keyword list; they are editorial checks
    on copy that already had to be written for a human reader.
`);
