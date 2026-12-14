#!/usr/bin/env node
/**
 * check-sitemap.mjs — the sitemap contract (revamp §9).
 *
 * A sitemap is only useful if it agrees with the pages exactly: same URLs as the
 * canonicals, no noindex pages, no duplicates, real modification dates, no
 * changefreq/priority noise, and a robots.txt that points at it absolutely.
 *
 *   node scripts/check-sitemap.mjs                 # dist/
 *   node scripts/check-sitemap.mjs --dir preview-pages --base /Archgridstudio
 *
 * Exit 0 clean, 1 on any violation, 2 when the inputs are missing.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const args = process.argv.slice(2);
const dir = args.includes('--dir') ? args[args.indexOf('--dir') + 1] : 'dist';
const base = (args.includes('--base') ? args[args.indexOf('--base') + 1] : '').replace(/\/$/, '');

if (!existsSync(dir)) {
  console.error(`check-sitemap: ${dir} does not exist. Build first.`);
  process.exit(2);
}
const sitemapPath = join(dir, 'sitemap.xml');
const robotsPath = join(dir, 'robots.txt');
if (!existsSync(sitemapPath) || !existsSync(robotsPath)) {
  console.error('check-sitemap: sitemap.xml or robots.txt is missing from the build.');
  process.exit(2);
}

const failures = [];
const notes = [];
const fail = (message) => failures.push(message);

const sitemap = readFileSync(sitemapPath, 'utf8');
const robots = readFileSync(robotsPath, 'utf8');

/* ------------------------------------------------------------- well-formed */

const opens = (sitemap.match(/<url>/g) || []).length;
const closes = (sitemap.match(/<\/url>/g) || []).length;
if (opens !== closes) fail(`unbalanced <url> elements: ${opens} open, ${closes} close`);
if (!/^<\?xml version="1\.0" encoding="UTF-8"\?>/.test(sitemap.trim())) fail('missing XML declaration');
if (!/<urlset[^>]+xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(sitemap)) {
  fail('missing the sitemap 0.9 namespace declaration');
}
if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(sitemap)) fail('unescaped ampersand in XML');

const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1].trim());

/* ---------------------------------------------------------------- pages */

const walkHtml = (root) => {
  const out = [];
  const visit = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.name.endsWith('.html')) out.push(full);
    }
  };
  visit(root);
  return out;
};

const routeOf = (root, file) => {
  const rel = relative(root, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
};

const canonicalOf = (html) => {
  const m = html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i);
  return m ? m[1] : null;
};
const robotsOf = (html) => {
  const m = html.match(/<meta\b[^>]*name="robots"[^>]*content="([^"]*)"/i);
  return m ? m[1].toLowerCase() : '';
};

const pages = walkHtml(dir).map((file) => {
  const html = readFileSync(file, 'utf8');
  return {
    route: routeOf(dir, file),
    canonical: canonicalOf(html),
    robots: robotsOf(html),
    // The preview build marks itself; an individual noindex page (404,
    // thank-you) is a normal production fact and must not be mistaken for it.
    preview: /data-preview="true"/.test(html),
  };
});
const preview = pages.some((page) => page.preview);

/* --------------------------------------------------------------- contract */

if (preview) {
  // A preview sitemap may exist and must stay empty: it must never be submitted.
  if (locs.length > 0) fail(`preview sitemap lists ${locs.length} URLs; it must be empty`);
  notes.push('preview build: sitemap intentionally empty, robots.txt disallows everything');
} else {
  if (locs.length === 0) fail('production sitemap is empty');

  const indexable = pages.filter((page) => !page.robots.includes('noindex') && page.route.endsWith('/'));
  const canonicalByRoute = new Map(indexable.map((page) => [page.route, page.canonical]));

  const seen = new Set();
  for (const loc of locs) {
    if (seen.has(loc)) fail(`duplicate URL ${loc}`);
    seen.add(loc);
    if (!/^https:\/\/[^/]+\//.test(loc)) fail(`not an absolute https URL: ${loc}`);
    if (loc !== loc.trim() || /\s/.test(loc)) fail(`whitespace inside URL: ${loc}`);
    if (loc.endsWith('.html')) fail(`.html URL in sitemap: ${loc}`);
    if (/thank-you|\/404|\/admin|\/api\//.test(loc)) fail(`non-indexable URL in sitemap: ${loc}`);
  }

  // Every indexable page must be listed, and with exactly its canonical URL.
  for (const [route, canonical] of canonicalByRoute) {
    if (!canonical) {
      fail(`${route} has no canonical but is indexable`);
      continue;
    }
    if (!seen.has(canonical)) fail(`${route} is indexable but missing from the sitemap (${canonical})`);
  }
  for (const loc of locs) {
    const match = [...canonicalByRoute.values()].includes(loc);
    if (!match) fail(`sitemap URL has no canonical page: ${loc}`);
  }

  // Modification dates: valid, and not one constant stamped on every URL.
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  for (const value of lastmods) {
    if (!datePattern.test(value)) fail(`lastmod is not YYYY-MM-DD: ${value}`);
    const parsed = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed)) fail(`lastmod is not a real date: ${value}`);
    if (parsed > Date.now() + 86400000) fail(`lastmod is in the future: ${value}`);
  }
  if (locs.length > 1 && new Set(lastmods).size === 1) {
    fail(`every URL carries the same lastmod (${lastmods[0]}): that is a build stamp, not a content date`);
  }
  if (lastmods.length !== locs.length) fail(`${locs.length} URLs but ${lastmods.length} lastmod values`);

  if (/<changefreq>/.test(sitemap)) fail('<changefreq> is present; it is ignored by search engines');
  if (/<priority>/.test(sitemap)) fail('<priority> is present; it is ignored by search engines');
  if (locs.length > 50000) fail(`${locs.length} URLs exceeds the 50,000 limit`);
  if (Buffer.byteLength(sitemap) > 50 * 1024 * 1024) fail('sitemap exceeds 50MB');

  // robots.txt must advertise the sitemap with an absolute URL.
  const sitemapLine = robots.split('\n').find((line) => /^Sitemap:/i.test(line.trim()));
  if (!sitemapLine) fail('robots.txt has no Sitemap line');
  else if (!/^Sitemap:\s*https:\/\/\S+\/sitemap\.xml$/i.test(sitemapLine.trim())) {
    fail(`robots.txt Sitemap line is not an absolute sitemap URL: ${sitemapLine.trim()}`);
  }
  if (/Disallow:\s*\/\s*$/m.test(robots)) fail('robots.txt disallows everything in production');
}

/* ------------------------------------------------------------------ report */

console.log('');
console.log(`SITEMAP CONTRACT — ${dir}${base} — ${preview ? 'PREVIEW' : 'PRODUCTION'}`);
console.log('-'.repeat(78));
console.log(`  URLs              ${locs.length}`);
console.log(`  pages scanned     ${pages.length}`);
console.log(`  distinct lastmod  ${new Set(lastmods).size}`);
for (const note of notes) console.log(`  note              ${note}`);
console.log('-'.repeat(78));
if (failures.length === 0) {
  console.log('PASS  sitemap, robots.txt and canonicals agree');
} else {
  console.log(`FAIL  ${failures.length} violation(s)`);
  for (const failure of failures.slice(0, 20)) console.log(`  ${failure}`);
  if (failures.length > 20) console.log(`  … ${failures.length - 20} more`);
}
console.log('');
process.exit(failures.length ? 1 : 0);
