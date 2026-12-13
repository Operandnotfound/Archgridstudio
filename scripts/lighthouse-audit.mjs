#!/usr/bin/env node
/**
 * Lighthouse audit for the built site.
 *
 * Serves `dist/` over HTTP, runs Lighthouse against a fixed set of pages in
 * mobile and desktop form factors, writes the full reports to `.audit/`, and
 * fails when a score drops below the thresholds in DECISIONS.md (D19).
 *
 * Requires a Chrome/Chromium binary. In this build sandbox there is none, so
 * the script exits with an explicit instruction instead of pretending to pass.
 *
 *   npm run audit                       # all pages, both form factors
 *   npm run audit -- --only=/          # one page
 *   CHROME_PATH=/path/to/chrome npm run audit
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const auditDir = join(root, '.audit');

if (!existsSync(dist)) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(2);
}

let chrome;
try {
  chrome = await import('chrome-launcher');
} catch {
  console.error('chrome-launcher is unavailable — run `npm ci` first.');
  process.exit(2);
}

let launch;
try {
  launch = await chrome.launch({
    chromePath: process.env.CHROME_PATH,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
} catch (error) {
  console.error('\nNo Chrome/Chromium binary available for Lighthouse.');
  console.error(`  ${error.message}`);
  console.error('\nLighthouse needs a real browser. Run this on the deployment host or in CI:');
  console.error('  npx playwright install chromium   # or install Chrome');
  console.error('  CHROME_PATH=/path/to/chrome npm run audit');
  console.error('\nStatic checks that do run without a browser: npm run verify');
  process.exit(2);
}

const lighthouse = (await import('lighthouse')).default;

/* ------------------------------ static server ----------------------------- */

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = join(dist, decodeURIComponent(url.pathname));
  try {
    if (statSync(path).isDirectory()) path = join(path, 'index.html');
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  try {
    const body = readFileSync(path);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

/* -------------------------------- thresholds ------------------------------- */

const PAGES = [
  { path: '/', label: 'home', perf: 90 },
  { path: '/services/', label: 'services', perf: 97 },
  { path: '/services/interior-design-and-execution/', label: 'service-detail', perf: 97 },
  { path: '/about/', label: 'about', perf: 97 },
  { path: '/projects/', label: 'projects', perf: 90 },
  { path: '/process/', label: 'process', perf: 90 },
  { path: '/insights/', label: 'insights', perf: 97 },
  { path: '/insights/what-should-an-interior-design-quotation-include/', label: 'article', perf: 97 },
  { path: '/contact/', label: 'contact', perf: 97 },
  { path: '/privacy-policy/', label: 'legal', perf: 97 },
];

const THRESHOLDS = { performance: null, accessibility: 95, 'best-practices': 100, seo: 100 };

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const pages = onlyArg ? PAGES.filter((p) => p.path === onlyArg.slice(7)) : PAGES;
const formFactors = ['mobile', 'desktop'];

mkdirSync(auditDir, { recursive: true });

const rows = [];
let failed = false;

for (const page of pages) {
  for (const formFactor of formFactors) {
    const result = await lighthouse(`http://127.0.0.1:${port}${page.path}`, {
      port: launch.port,
      output: ['json', 'html'],
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      formFactor,
      screenEmulation:
        formFactor === 'mobile'
          ? { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false }
          : { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false },
      throttling:
        formFactor === 'mobile'
          ? { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4, requestLatencyMs: 562.5, downloadThroughputKbps: 1474.56, uploadThroughputKbps: 675 }
          : { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 },
    });

    const [json, html] = result.report;
    const id = `${page.label}-${formFactor}`;
    writeFileSync(join(auditDir, `lighthouse-${id}.json`), json);
    writeFileSync(join(auditDir, `lighthouse-${id}.html`), html);

    const scores = Object.fromEntries(
      Object.entries(result.lhr.categories).map(([key, category]) => [key, Math.round((category.score ?? 0) * 100)]),
    );
    const metrics = {
      lcp: result.lhr.audits['largest-contentful-paint']?.displayValue,
      cls: result.lhr.audits['cumulative-layout-shift']?.displayValue,
      tbt: result.lhr.audits['total-blocking-time']?.displayValue,
      fcp: result.lhr.audits['first-contentful-paint']?.displayValue,
      si: result.lhr.audits['speed-index']?.displayValue,
    };

    const perfFloor = page.perf;
    const perfOk = (scores.performance ?? 0) >= perfFloor;
    const otherOk = Object.entries(THRESHOLDS)
      .filter(([key]) => key !== 'performance')
      .every(([key, floor]) => (scores[key] ?? 0) >= (floor ?? 0));
    if (!perfOk || !otherOk) failed = true;

    rows.push({ page: page.path, formFactor, ...scores, ...metrics, perfFloor, ok: perfOk && otherOk });
    console.log(
      `${perfOk && otherOk ? '✔' : '✖'} ${page.path} (${formFactor}) — perf ${scores.performance} / a11y ${scores.accessibility} / bp ${scores['best-practices']} / seo ${scores.seo}` +
        (perfOk ? '' : ` (needs ${perfFloor})`),
    );
  }
}

writeFileSync(join(auditDir, 'lighthouse-summary.json'), JSON.stringify({ generatedAt: new Date().toISOString(), rows }, null, 2));

/* --------------------------------- summary -------------------------------- */

const byForm = (formFactor) => {
  const subset = rows.filter((row) => row.formFactor === formFactor);
  const avg = (key) => Math.round(subset.reduce((sum, row) => sum + (row[key] ?? 0), 0) / subset.length);
  return {
    performance: avg('performance'),
    accessibility: avg('accessibility'),
    'best-practices': avg('best-practices'),
    seo: avg('seo'),
  };
};

console.log('\nLighthouse summary');
console.log('──────────────────────────────────────────');
for (const formFactor of formFactors) {
  const avg = byForm(formFactor);
  console.log(
    `${formFactor.padEnd(8)} perf ${String(avg.performance).padStart(3)} · a11y ${String(avg.accessibility).padStart(3)} · bp ${String(avg['best-practices']).padStart(3)} · seo ${String(avg.seo).padStart(3)}`,
  );
}
console.log('\nReports: .audit/lighthouse-*.html (open in a browser), summary in .audit/lighthouse-summary.json');

server.close();
await launch.kill();
process.exit(failed ? 1 : 0);
