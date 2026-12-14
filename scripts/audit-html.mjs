#!/usr/bin/env node
/**
 * Static HTML/SEO/accessibility audit of the built site — real measurements,
 * no browser required.
 *
 * Checks per page: title, meta description, single H1, heading order, canonical,
 * OG/Twitter tags, JSON-LD validity, lang, landmark structure, image alt text,
 * empty links/buttons, duplicate IDs, internal link count, and word count.
 * Plus a palette contrast table computed from the design tokens.
 *
 * Writes a JSON report to .audit/html-audit.json for AUDIT.md.
 */
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const pages = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (['_assets', 'fonts', 'images'].includes(entry)) continue;
      walk(full);
    } else if (entry.endsWith('.html')) {
      pages.push(full);
    }
  }
};
walk(dist);

const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');

const stripTags = (html) => decode(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

const issues = [];
const rows = [];

for (const file of pages) {
  const route = '/' + file.replace(dist + '/', '').replace(/index\.html$/, '');
  const html = readFileSync(file, 'utf8');
  const text = stripTags(html);
  const pageIssues = [];

  const title = (html.match(/<title>([\s\S]*?)<\/title>/) ?? [])[1]?.trim() ?? '';
  if (!title) pageIssues.push('missing <title>');
  else if (title.length > 65) pageIssues.push(`title ${title.length} chars (>65)`);

  const description = (html.match(/<meta name="description" content="([^"]*)"/) ?? [])[1] ?? '';
  if (!description) pageIssues.push('missing meta description');
  else if (description.length < 70 || description.length > 175) pageIssues.push(`description ${description.length} chars (want 70–175)`);

  const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => stripTags(m[1]));
  if (h1s.length !== 1) pageIssues.push(`${h1s.length} H1 elements`);

  const headingLevels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  for (let i = 1; i < headingLevels.length; i++) {
    if (headingLevels[i] - headingLevels[i - 1] > 1) {
      pageIssues.push(`heading jump h${headingLevels[i - 1]} → h${headingLevels[i]}`);
      break;
    }
  }

  const canonicalTag = html.match(/<link rel="canonical" href="([^"]+)"/);
  const noindex = /<meta name="robots" content="noindex/.test(html);
  // A 404 page is not a resource: it must not advertise a canonical (D-09).
  const is404 = /(^|\/)404(\.html)?$/.test(file);
  if (!canonicalTag && !is404) pageIssues.push('missing canonical');
  if (!noindex && canonicalTag && !canonicalTag[1].startsWith('https://archgridstudio.com')) {
    pageIssues.push('canonical is not absolute HTTPS');
  }

  if (!/<html[^>]+lang="en-IN"/.test(html)) pageIssues.push('missing lang="en-IN"');
  if (!/<meta property="og:title"/.test(html)) pageIssues.push('missing og:title');
  if (!/<meta name="twitter:card"/.test(html)) pageIssues.push('missing twitter:card');
  if (!/class="skip-link"/.test(html)) pageIssues.push('missing skip link');
  if (!/<main id="main"/.test(html)) pageIssues.push('missing <main> landmark');
  if (!/<footer/.test(html)) pageIssues.push('missing footer landmark');

  const jsonLdBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const block of jsonLdBlocks) {
    try {
      const parsed = JSON.parse(block[1]);
      if (!parsed['@context'] && !parsed['@graph']) pageIssues.push('JSON-LD without @context');
    } catch {
      pageIssues.push('invalid JSON-LD');
    }
  }

  const images = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  const imagesWithoutAlt = images.filter((tag) => !/\salt="[^"]*"/.test(tag));
  if (imagesWithoutAlt.length) pageIssues.push(`${imagesWithoutAlt.length} <img> without alt`);

  const links = [...html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)];
  const emptyLinks = links.filter((m) => stripTags(m[1]) === '' && !/aria-label="[^"]+"/.test(m[0]));
  if (emptyLinks.length) pageIssues.push(`${emptyLinks.length} link(s) without discernible text`);

  const buttons = [...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)];
  const emptyButtons = buttons.filter((m) => stripTags(m[1]) === '' && !/aria-label="[^"]+"/.test(m[0]));
  if (emptyButtons.length) pageIssues.push(`${emptyButtons.length} button(s) without accessible name`);

  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicates.length) pageIssues.push(`duplicate id(s): ${[...new Set(duplicates)].join(', ')}`);

  const internalLinks = links.filter((m) => /href="\//.test(m[0])).length;
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  if (pageIssues.length) issues.push({ route, issues: pageIssues });

  rows.push({
    route,
    titleLength: title.length,
    descriptionLength: description.length,
    h1: h1s[0] ?? '',
    words: wordCount,
    images: images.length,
    internalLinks,
    jsonLdBlocks: jsonLdBlocks.length,
  });
}

/* ---- Contrast of the palette -------------------------------------------- */
const luminance = (hex) => {
  const value = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// [label, foreground, background, decorativeOnly]
const palette = [
  ['Warm white on black', '#F6F1E7', '#0B0B0C', false],
  ['Muted text on black', '#CFC7B8', '#0B0B0C', false],
  ['Faint text on black', '#A9A094', '#0B0B0C', false],
  ['Gold light on black', '#D9B45F', '#0B0B0C', false],
  ['Gold on black', '#B98E3E', '#0B0B0C', false],
  ['Stone on black', '#BDB2A0', '#0B0B0C', false],
  ['Verdigris lines (decorative)', '#4F7F73', '#0B0B0C', true],
  ['Ink on gold', '#17130B', '#D9B45F', false],
  ['Error on black', '#E8927C', '#0B0B0C', false],
  ['Success on black', '#7FBF9A', '#0B0B0C', false],
];
// Decorative colours (hologram lines, botanical art) are exempt from 4.5:1 text
// contrast, but 3:1 is still required for meaningful non-text graphics.
const contrastRows = palette.map(([label, fg, bg, decorative]) => {
  const ratio = Number(contrast(fg, bg).toFixed(2));
  return { label, ratio, decorative, pass: decorative ? ratio >= 3 : ratio >= 4.5 };
});

mkdirSync(join(root, '.audit'), { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  pages: rows.length,
  pagesWithIssues: issues.length,
  issues,
  contrast: contrastRows,
  details: rows,
};
writeFileSync(join(root, '.audit/html-audit.json'), JSON.stringify(report, null, 2));

console.log(`HTML audit — ${rows.length} pages`);
console.log('─'.repeat(60));
console.log(`Pages with issues: ${issues.length}`);
for (const item of issues) {
  console.log(`  ${item.route}`);
  for (const issue of item.issues) console.log(`     ✖ ${issue}`);
}
console.log('\nContrast (WCAG AA needs 4.5:1 for body text, 3:1 for large text)');
console.log('─'.repeat(60));
for (const row of contrastRows) {
  const kind = row.decorative ? '3:1 graphics' : '4.5:1 text';
  console.log(`${row.pass ? '✔' : '✖'} ${row.label.padEnd(30)} ${String(row.ratio).padStart(6)}:1  (${kind})`);
}
console.log(`\nAverage title length: ${(rows.reduce((n, r) => n + r.titleLength, 0) / rows.length).toFixed(1)}`);
console.log(`Average description length: ${(rows.reduce((n, r) => n + r.descriptionLength, 0) / rows.length).toFixed(1)}`);
console.log(`Total words across pages: ${rows.reduce((n, r) => n + r.words, 0).toLocaleString()}`);
console.log('Report written to .audit/html-audit.json');

const contrastFailures = contrastRows.filter((r) => !r.pass).length;
if (issues.length > 0 || contrastFailures > 0) process.exit(1);
