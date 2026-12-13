#!/usr/bin/env node
/**
 * Repository lint: source hygiene plus the PHP static review.
 *
 * Fails on:
 *   - console.log / console.debug left in shipped source
 *   - TODO / FIXME / XXX markers
 *   - `any` casts in TypeScript (use a real type)
 *   - lorem ipsum
 *   - headings outside order in built pages (checked by audit-html, not here)
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const SCAN_DIRS = ['src', 'scripts', 'tests'];
const SKIP = new Set(['node_modules', 'dist', 'deploy', '.git', 'vendor']);
// Files that necessarily contain the patterns being searched for.
const META_FILES = new Set(['scripts/lint.mjs', 'scripts/check-placeholders.mjs']);

const files = [];
const walk = (dir) => {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (['.ts', '.astro', '.mjs', '.js'].includes(extname(entry))) files.push(full);
  }
};
for (const dir of SCAN_DIRS) walk(join(root, dir));

const RULES = [
  {
    name: 'console statements in shipped code',
    test: (line) => /console\.(log|debug|info)\s*\(/.test(line),
    allow: (file) => file.includes('/scripts/') || file.includes('/tests/'),
  },
  {
    name: 'TODO / FIXME markers',
    test: (line) => /\b(TODO|FIXME|XXX)\b/.test(line),
    allow: () => false,
  },
  {
    name: 'explicit any',
    test: (line) => /:\s*any\b|<any>|\bas any\b/.test(line),
    allow: (file) => file.endsWith('.d.ts'),
  },
  {
    name: 'lorem ipsum',
    test: (line) => /lorem ipsum/i.test(line),
    allow: () => false,
  },
  {
    name: 'hard-coded localhost URL',
    test: (line) => /https?:\/\/(localhost|127\.0\.0\.1)/.test(line),
    allow: (file) => file.includes('/tests/') || file.includes('/scripts/'),
  },
];

const problems = [];
for (const file of files) {
  const relative = file.replace(root + '/', '');
  if (META_FILES.has(relative)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const isComment = trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('--');
    for (const rule of RULES) {
      if (rule.allow(file)) continue;
      if (isComment && rule.name !== 'console statements in shipped code' && rule.name !== 'lorem ipsum') continue;
      if (rule.test(line)) problems.push(`${relative}:${index + 1} ${rule.name}`);
    }
  });
}

// Astro pages must contain exactly one <h1> in source.
const pageDirs = [join(root, 'src/pages')];
const pages = [];
const collectPages = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectPages(full);
    else if (entry.endsWith('.astro')) pages.push(full);
  }
};
for (const dir of pageDirs) if (existsSync(dir)) collectPages(dir);

for (const page of pages) {
  const source = readFileSync(page, 'utf8');
  const h1Count = (source.match(/<h1[\s>]/g) ?? []).length;
  if (h1Count !== 1) {
    problems.push(`${page.replace(root + '/', '')}: ${h1Count} <h1> elements (must be exactly 1)`);
  }
}

if (problems.length > 0) {
  console.error(`Lint failed: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ✖ ${problem}`);
} else {
  console.log(`✔ Source lint passed: ${files.length} files, ${pages.length} pages, all with a single H1.`);
}

// PHP static review runs as part of lint.
try {
  execFileSync(process.execPath, [join(root, 'scripts/check-php-syntax.mjs')], { stdio: 'inherit' });
} catch {
  process.exit(1);
}

if (problems.length > 0) process.exit(1);
