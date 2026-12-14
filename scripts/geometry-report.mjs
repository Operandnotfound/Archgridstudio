#!/usr/bin/env node
/**
 * geometry-report.mjs — the eyes this environment does not have.
 *
 * Runs a real browser over every route at every breakpoint in the brief and
 * prints one JSON report. Nothing here judges aesthetics: it measures overflow,
 * off-screen fixed layers, undersized targets, sub-12px text, colliding fixed
 * controls, console noise, dataset stability and CLS.
 *
 *   npm run preview                                   # in one terminal (port 4321)
 *   node scripts/geometry-report.mjs                  # against http://localhost:4321
 *   node scripts/geometry-report.mjs --shots          # also saves PNGs
 *   node scripts/geometry-report.mjs --url https://operandnotfound.github.io \
 *        --base /Archgridstudio
 *
 * Exit 0 only when every category is empty at every route and viewport.
 * Requires @playwright/test and an installed Chromium:
 *   npx playwright install chromium
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};
const BASE_URL = (option('--url', 'http://localhost:4321') || '').replace(/\/$/, '');
const BASE_PATH = (option('--base', '') || '').replace(/\/$/, '');
const SHOTS = args.includes('--shots');
const OUT = option('--out', '.audit/geometry-report.json');
const SHOT_DIR = option('--shots-dir', '.audit/shots');

const VIEWPORTS = [
  { name: '320x640', width: 320, height: 640 },
  { name: '360x740', width: 360, height: 740 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '820x1180', width: 820, height: 1180 },
  { name: '844x390-landscape', width: 844, height: 390 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
];

const ROUTES = [
  '/',
  '/about/',
  '/services/',
  '/services/epoxy-flooring/',
  '/projects/',
  '/process/',
  '/insights/',
  '/contact/',
];

const MIN_TARGET = 44;
const MIN_FONT = 12;

/* Runs inside the page. Must stay self-contained. */
function auditInPage() {
  const describe = (el) => {
    if (!el || el.nodeType !== 1) return 'unknown';
    const parts = [el.tagName.toLowerCase()];
    const className = typeof el.className === 'string' ? el.className.trim() : '';
    if (className) parts.push(`.${className.split(/\s+/).slice(0, 2).join('.')}`);
    if (el.id) parts.push(`#${el.id}`);
    return parts.join('');
  };

  const clipped = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (node.hasAttribute('data-clip')) return true;
      const style = getComputedStyle(node);
      if (/(hidden|clip|auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) return true;
    }
    return false;
  };

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const overflow = [];
  const offscreen = [];
  const smallTargets = [];
  const smallText = [];

  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;

    if ((rect.right > viewportWidth + 1 || rect.left < -1) && !clipped(el)) {
      overflow.push({
        selector: describe(el),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
      });
    }

    if ((style.position === 'fixed' || style.position === 'absolute') && el === el.offsetParent) {
      if (rect.right > viewportWidth + 1 || rect.left < -1 || rect.bottom > viewportHeight + 1) {
        offscreen.push({ selector: describe(el), left: Math.round(rect.left), right: Math.round(rect.right), bottom: Math.round(rect.bottom) });
      }
    }

    const interactive = el.matches('a[href], button, input, select, textarea, [role="button"], summary');
    if (interactive && !el.closest('[disabled]') && !el.closest('[aria-hidden="true"]')) {
      if (rect.width < MIN_TARGET || rect.height < MIN_TARGET) {
        smallTargets.push({ selector: describe(el), width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    }

    const hasText = [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 1);
    if (hasText) {
      const size = Number.parseFloat(style.fontSize);
      if (size < MIN_FONT) smallText.push({ selector: describe(el), fontSize: Number(size.toFixed(1)), text: el.textContent.trim().slice(0, 40) });
    }
  }

  const fixedControls = ['.header', 'header', '.consent-banner', '.chat-launcher', '.sticky-cta', '[data-chat-launcher]']
    .flatMap((selector) => [...document.querySelectorAll(selector)])
    .filter((el) => {
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden' && style.position === 'fixed';
    });

  const overlaps = [];
  for (let i = 0; i < fixedControls.length; i += 1) {
    for (let j = i + 1; j < fixedControls.length; j += 1) {
      const a = fixedControls[i].getBoundingClientRect();
      const b = fixedControls[j].getBoundingClientRect();
      const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (overlapX > 1 && overlapY > 1) {
        overlaps.push({
          a: describe(fixedControls[i]),
          b: describe(fixedControls[j]),
          area: Math.round(overlapX * overlapY),
        });
      }
    }
  }

  const dataset = () => ({ ...document.documentElement.dataset });
  const before = dataset();
  const spot = document.elementFromPoint(Math.round(viewportWidth / 2), Math.round(viewportHeight / 2));
  const emptyTargetable = spot === null || !spot.closest('a, button, input, select, textarea, [role="button"], [data-gallery], [data-zerog]');
  if (spot && emptyTargetable) spot.click();

  return { overflow, offscreen, smallTargets, smallText, overlaps, before, after: dataset(), emptyTargetable };
}

async function main() {
  let chromium;
  try {
    ({ chromium } = await import('@playwright/test'));
  } catch {
    console.error('geometry-report: @playwright/test is not installed. Run npm ci, then npx playwright install chromium.');
    process.exit(2);
  }

  let browser;
  try {
    browser = await chromium.launch();
  } catch (error) {
    console.error('');
    console.error('geometry-report: no Chromium available for Playwright.');
    console.error('  npx playwright install chromium   # one-time, ~120 MB');
    console.error(`  ${String(error).split('\n')[0]}`);
    console.error('');
    process.exit(2);
  }
  const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, basePath: BASE_PATH, viewports: VIEWPORTS.length, routes: ROUTES.length, results: [] };
  const failures = [];

  for (const viewport of VIEWPORTS) {
    for (const route of ROUTES) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        isMobile: viewport.width < 768,
        hasTouch: viewport.width < 768,
      });
      const page = await context.newPage();
      const consoleErrors = [];
      const failedRequests = [];
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 200));
      });
      page.on('requestfailed', (request) => failedRequests.push(`${request.url().slice(0, 160)} ${request.failure()?.errorText ?? ''}`));

      const url = `${BASE_URL}${BASE_PATH}${route === '/' ? '/' : route}`;
      const entry = { viewport: viewport.name, route, url };
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 45000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);

        const cls = await page.evaluate(() => new Promise((resolve) => {
          let total = 0;
          const observer = new PerformanceObserver((list) => {
            for (const item of list.getEntries()) if (!item.hadRecentInput) total += item.value;
          });
          try {
            observer.observe({ type: 'layout-shift', buffered: true });
          } catch {
            /* layout-shift unsupported */
          }
          setTimeout(() => {
            observer.disconnect();
            resolve(Number(total.toFixed(4)));
          }, 600);
        }));
        const longTasks = await page.evaluate(() => performance.getEntriesByType('longtask').length);

        const audit = await page.evaluate(auditInPage);
        await page.waitForTimeout(120);

        entry.counts = {
          overflow: audit.overflow.length,
          offscreen: audit.offscreen.length,
          smallTargets: audit.smallTargets.length,
          smallText: audit.smallText.length,
          overlaps: audit.overlaps.length,
          consoleErrors: consoleErrors.length,
          failedRequests: failedRequests.length,
        };
        entry.datasetStable = JSON.stringify(audit.before) === JSON.stringify(audit.after);
        entry.dataset = audit.before;
        entry.interactiveSpotEmpty = audit.emptyTargetable;
        entry.cls = cls;
        entry.longTasks = longTasks;
        entry.details = {
          overflow: audit.overflow.slice(0, 25),
          offscreen: audit.offscreen.slice(0, 25),
          smallTargets: audit.smallTargets.slice(0, 25),
          smallText: audit.smallText.slice(0, 25),
          overlaps: audit.overlaps,
          consoleErrors: [...new Set(consoleErrors)].slice(0, 10),
          failedRequests: [...new Set(failedRequests)].slice(0, 10),
        };

        if (SHOTS) {
          const dir = join(SHOT_DIR, route === '/' ? 'home' : route.replace(/\//g, '_'));
          mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: join(dir, `${viewport.name}.png`) });
        }

        const bad = Object.entries(entry.counts).filter(([, value]) => value > 0);
        if (bad.length || !entry.datasetStable) failures.push({ viewport: viewport.name, route, problems: bad.map(([key, value]) => `${key}=${value}`).concat(entry.datasetStable ? [] : ['dataset changed after clicking empty space']) });
      } catch (error) {
        entry.error = String(error).slice(0, 300);
        failures.push({ viewport: viewport.name, route, problems: ['navigation failed'] });
      } finally {
        await context.close();
      }
      report.results.push(entry);
    }
  }

  await browser.close();

  mkdirSync(dirname(OUT), { recursive: true });
  report.failures = failures;
  report.passed = failures.length === 0;
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  const totals = report.results.reduce(
    (acc, entry) => {
      for (const [key, value] of Object.entries(entry.counts || {})) acc[key] = (acc[key] || 0) + value;
      return acc;
    },
    {},
  );

  console.log('');
  console.log(`GEOMETRY REPORT — ${ROUTES.length} routes × ${VIEWPORTS.length} viewports = ${report.results.length} runs`);
  console.log('-'.repeat(78));
  for (const [key, value] of Object.entries(totals)) console.log(`  ${key.padEnd(18)} ${value}`);
  console.log(`  ${'datasetChanges'.padEnd(18)} ${report.results.filter((r) => r.datasetStable === false).length}`);
  console.log(`  ${'runsWithProblems'.padEnd(18)} ${failures.length}`);
  console.log(`written: ${OUT}${SHOTS ? ` (screenshots in ${SHOT_DIR})` : ''}`);
  console.log(report.passed ? 'PASS  every category is empty' : 'FAIL  see report.failures');
  console.log('');
  process.exit(report.passed ? 0 : 1);
}

await main();
