#!/usr/bin/env node
/**
 * Accessibility audit with axe-core over the built HTML.
 *
 * Runs the real axe rule set in jsdom against every page in `dist/`. jsdom has
 * no layout engine, so the purely geometric rules (colour contrast, target
 * size) are reported separately: contrast is verified numerically in
 * `scripts/audit-html.mjs`, and tap-target sizing is asserted in e2e tests.
 * Everything structural — names, roles, labels, landmarks, heading order,
 * ARIA use, duplicate ids, link text — is measured for real here.
 *
 * axe-core binds to the first document it sees in a process, so each page is
 * audited in its own child process (see `--one`).
 *
 *   node scripts/a11y-audit.mjs
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { JSDOM, VirtualConsole } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const LAYOUT_RULES = ['color-contrast', 'color-contrast-enhanced', 'target-size'];

async function auditPage(file) {
  const url = '/' + relative(dist, file).replace(/index\.html$/, '').replace(/\\/g, '/');
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', () => {});

  const dom = new JSDOM(readFileSync(file, 'utf8'), {
    url: `https://archgridstudio.com${url}`,
    pretendToBeVisual: false,
    virtualConsole,
  });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.Node = window.Node;
  globalThis.Element = window.Element;

  const axe = (await import('axe-core')).default;
  const results = await axe.run(window.document, {
    runOnly: { type: 'tag', values: TAGS },
    rules: Object.fromEntries(LAYOUT_RULES.map((id) => [id, { enabled: false }])),
  });

  return {
    url,
    axeVersion: axe.version,
    passes: results.passes.length,
    incomplete: results.incomplete.map((r) => ({ id: r.id, nodes: r.nodes.length })),
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
      count: v.nodes.length,
    })),
  };
}

/* ---------------------------------- main ---------------------------------- */

const oneIndex = process.argv.indexOf('--one');
if (oneIndex !== -1) {
  const file = process.argv[oneIndex + 1];
  const result = await auditPage(file);
  process.stdout.write(JSON.stringify(result));
  process.exit(0);
}

if (!existsSync(dist)) {
  console.error('dist/ not found — run `npm run build` first.');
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
pages.sort();

const results = [];
for (const file of pages) {
  try {
    const out = execFileSync(process.execPath, [fileURLToPath(import.meta.url), '--one', file], {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    });
    results.push(JSON.parse(out));
  } catch (error) {
    console.error(`Failed to audit ${file}: ${error.message}`);
    process.exitCode = 2;
  }
}

const totals = { violations: 0, nodes: 0, passes: 0, pages: results.length };
const byRule = new Map();

for (const page of results) {
  totals.passes += page.passes;
  for (const v of page.violations) {
    totals.violations += 1;
    totals.nodes += v.count;
    const entry = byRule.get(v.id) ?? { id: v.id, impact: v.impact, help: v.help, nodes: 0, pages: new Set() };
    entry.nodes += v.count;
    entry.pages.add(page.url);
    byRule.set(v.id, entry);
  }
}

mkdirSync(join(root, '.audit'), { recursive: true });
writeFileSync(
  join(root, '.audit/a11y-audit.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      axeVersion: results[0]?.axeVersion,
      disabledRules: LAYOUT_RULES,
      totals,
      pages: results,
    },
    null,
    2,
  ),
);

console.log(`\nAccessibility audit — ${totals.pages} pages, axe-core ${results[0]?.axeVersion ?? 'unknown'}`);
console.log('─'.repeat(60));
console.log(`Rule checks passed:   ${totals.passes}`);
console.log(`Violating rule hits:  ${totals.violations} rule/page pairs`);
console.log(`Affected nodes:       ${totals.nodes}`);

if (byRule.size > 0) {
  console.log('\nViolations by rule');
  for (const v of [...byRule.values()].sort((a, b) => b.nodes - a.nodes)) {
    console.log(`  ✖ ${v.id} [${v.impact}] — ${v.help}`);
    console.log(`    ${v.nodes} node(s) on: ${[...v.pages].slice(0, 6).join(', ')}`);
  }
  console.log('\nReport written to .audit/a11y-audit.json');
  process.exit(1);
}

console.log('\n✔ No axe violations across the built site.');
console.log('  Colour contrast is verified numerically in scripts/audit-html.mjs;');
console.log('  tap-target geometry is asserted in the e2e suite.');
console.log('Report written to .audit/a11y-audit.json');
