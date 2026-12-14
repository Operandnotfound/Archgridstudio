#!/usr/bin/env node
/**
 * width-sweep.mjs — the responsive gate (revamp §4.3).
 *
 * Walks every route across the full width range in 8px steps, then the named
 * device sizes in portrait and landscape, then browser zoom. At every size it
 * asserts the things a person notices: no sideways scroll, nothing hanging off
 * the viewport, no clipped text, no colliding fixed controls, CTAs big enough to
 * hit, and a pinned spiral that fits its screen.
 *
 *   npm run preview                                  # one terminal, port 4321
 *   node scripts/width-sweep.mjs                     # full sweep, 320-1440 in 8px
 *   node scripts/width-sweep.mjs --step 40 --routes /,/projects/
 *   node scripts/width-sweep.mjs --devices-only
 *   node scripts/width-sweep.mjs --url https://operandnotfound.github.io --base /Archgridstudio
 *
 * Writes .audit/width-sweep.json. Exit 0 clean, 1 on failures, 2 if Chromium is
 * missing. The zoom pass is an approximation: Playwright cannot set the browser's
 * own zoom factor, so CSS `zoom` on <html> is used and every result says so.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};
const BASE_URL = (option('--url', 'http://localhost:4321') || '').replace(/\/$/, '');
const BASE_PATH = (option('--base', '') || '').replace(/\/$/, '');
const STEP = Number(option('--step', '8'));
const MIN_WIDTH = Number(option('--min', '320'));
const MAX_WIDTH = Number(option('--max', '1440'));
const OUT = option('--out', '.audit/width-sweep.json');
const DEVICES_ONLY = args.includes('--devices-only');

const ROUTES = (option('--routes', '/,/about/,/services/,/services/epoxy-flooring/,/projects/,/process/,/insights/,/contact/') || '')
  .split(',')
  .filter(Boolean);

const DEVICES = [
  ['small phone', 320, 640],
  ['phone', 360, 740],
  ['phone large', 390, 844],
  ['phone xl', 412, 915],
  ['tablet small portrait', 744, 1133],
  ['tablet portrait', 768, 1024],
  ['tablet 10in portrait', 810, 1080],
  ['tablet air portrait', 834, 1194],
  ['surface portrait', 912, 1368],
  ['tablet landscape', 1024, 768],
  ['tablet air landscape', 1180, 820],
  ['laptop', 1280, 800],
  ['desktop', 1440, 900],
];

const ZOOM_TESTS = [125, 150, 200].map((zoom) => ({ label: `zoom ${zoom}% @1280`, width: 1280, height: 800, zoom }));

/* Runs inside the page. */
function auditPage(maxWidth) {
  const describe = (el) => {
    if (!el || el.nodeType !== 1) return 'unknown';
    const parts = [el.tagName.toLowerCase()];
    const className = typeof el.className === 'string' ? el.className.trim() : '';
    if (className) parts.push(`.${className.split(/\s+/).slice(0, 2).join('.')}`);
    if (el.id) parts.push(`#${el.id}`);
    return parts.join('');
  };
  const clippedAncestor = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (node.hasAttribute('data-clip')) return true;
      const style = getComputedStyle(node);
      if (/(hidden|clip|auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) return true;
    }
    return false;
  };

  const viewportWidth = window.innerWidth;
  const problems = [];

  if (document.documentElement.scrollWidth > viewportWidth + 1) {
    problems.push({ kind: 'horizontal-scroll', detail: `${document.documentElement.scrollWidth} > ${viewportWidth}` });
  }

  const overflow = [];
  const clippedText = [];
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;

    if ((rect.right > viewportWidth + 1 || rect.left < -1) && !clippedAncestor(el)) {
      overflow.push({ selector: describe(el), left: Math.round(rect.left), right: Math.round(rect.right) });
    }
    const hasText = [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim().length > 1);
    if (hasText && /(hidden|clip)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
      clippedText.push({ selector: describe(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth });
    }
  }
  if (overflow.length) problems.push({ kind: 'overflow', items: overflow.slice(0, 12), count: overflow.length });
  if (clippedText.length) problems.push({ kind: 'clipped-text', items: clippedText.slice(0, 8), count: clippedText.length });

  // ANG-1 — a header link that wraps its label onto a second line lifts that
  // label above the row and drops the caret below it (the owner's 1568 px
  // screenshot). Every visible top-level nav link must share one baseline.
  const navLinks = [...document.querySelectorAll('.nav .nav__link')].filter((el) => {
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
  });
  if (navLinks.length > 1) {
    const centers = navLinks.map((el) => {
      const rect = el.getBoundingClientRect();
      return Math.round(rect.top + rect.height / 2);
    });
    const spread = Math.max(...centers) - Math.min(...centers);
    if (spread > 2) {
      problems.push({ kind: 'nav-multiline', detail: `nav links differ by ${spread}px vertically`, items: navLinks.map(describe) });
    }
  }

  // ANG-2 — the header must fit its own row: nothing in it may cross the right
  // edge (the 1512 px screenshot cut "Discuss Your Project" in half).
  const header = document.querySelector('.header__inner');
  if (header) {
    const spill = [...header.querySelectorAll('*')]
      .filter((el) => {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.right > viewportWidth + 1;
      })
      .map(describe);
    if (spill.length) problems.push({ kind: 'header-clipped', items: spill.slice(0, 8), count: spill.length });
  }

  // ANG-3 — the gallery card must be shaped like its content. In the reduced
  // tier the track is a static strip, so a fixed aspect-ratio box around it
  // leaves hundreds of pixels of empty card (the owner's screenshot).
  const galleryBox = document.querySelector('.gallery__viewport');
  const galleryTrack = document.querySelector('.gallery__track');
  const trackStatic = galleryTrack ? getComputedStyle(galleryTrack).position === 'static' : false;
  if (galleryBox && trackStatic) {
    const boxRect = galleryBox.getBoundingClientRect();
    const items = [...galleryBox.querySelectorAll('.gallery__item')].map((el) => el.getBoundingClientRect().height);
    const tallest = items.length ? Math.max(...items) : 0;
    if (tallest > 0) {
      const slack = boxRect.height - tallest;
      if (slack > Math.max(120, tallest * 0.55)) {
        problems.push({ kind: 'gallery-letterbox', detail: `${Math.round(boxRect.height)}px box around ${Math.round(tallest)}px items` });
      }
    }
  }

  const fixedControls = ['header', '.consent-banner', '.chat-launcher', '[data-chat-launcher]', '.sticky-cta']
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
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 1 && y > 1) overlaps.push({ a: describe(fixedControls[i]), b: describe(fixedControls[j]) });
    }
  }
  if (overlaps.length) problems.push({ kind: 'fixed-overlap', items: overlaps, count: overlaps.length });

  const ctaTexts = ['Discuss Your Project', 'Explore Our Work'];
  const smallTargets = [];
  for (const el of document.querySelectorAll('a, button, [role="button"]')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const label = (el.getAttribute('aria-label') || el.textContent || '').trim();
    const isCta = ctaTexts.some((text) => label.startsWith(text));
    if (rect.height < 44 - 1) smallTargets.push({ selector: describe(el), height: Math.round(rect.height), cta: isCta });
  }
  const smallCtas = smallTargets.filter((item) => item.cta);
  if (smallCtas.length) problems.push({ kind: 'small-cta', items: smallCtas, count: smallCtas.length });

  const spacer = document.querySelector('.pin-spacer');
  const spiral = document.querySelector('.spiral');
  if (spacer && spiral) {
    const height = spiral.getBoundingClientRect().height;
    if (height > window.innerHeight + 2) {
      problems.push({ kind: 'spiral-taller-than-viewport', detail: `${Math.round(height)} > ${window.innerHeight}` });
    }
  }

  return { problems, viewportWidth, maxWidth };
}

async function main() {
  let chromium;
  try {
    ({ chromium } = await import('@playwright/test'));
  } catch {
    console.error('width-sweep: @playwright/test is not installed.');
    process.exit(2);
  }

  let browser;
  try {
    browser = await chromium.launch();
  } catch (error) {
    console.error('');
    console.error('width-sweep: no Chromium available.');
    console.error('  npx playwright install chromium');
    console.error(`  ${String(error).split('\n')[0]}`);
    console.error('');
    process.exit(2);
  }

  const sizes = [];
  if (!DEVICES_ONLY) {
    for (let width = MIN_WIDTH; width <= MAX_WIDTH; width += STEP) {
      sizes.push({ label: `${width}px`, width, height: width < 720 ? 800 : 900 });
    }
  }
  for (const [label, width, height] of DEVICES) {
    sizes.push({ label: `${label} ${width}x${height}`, width, height });
    if (width >= 700 && width <= 1200) sizes.push({ label: `${label} landscape ${height}x${width}`, width: height, height: width });
  }
  for (const zoom of ZOOM_TESTS) sizes.push(zoom);

  const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, basePath: BASE_PATH, step: DEVICES_ONLY ? 0 : STEP, runs: 0, failures: [] };

  for (const route of ROUTES) {
    for (const size of sizes) {
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        isMobile: size.width < 768,
        hasTouch: size.width < 768,
      });
      const page = await context.newPage();
      const url = `${BASE_URL}${BASE_PATH}${route === '/' ? '/' : route}`;
      try {
        await page.addInitScript(() => {
          try {
            window.localStorage.setItem('archgrid:reduce-effects', 'true');
          } catch {
            /* storage blocked */
          }
        });
        await page.goto(url, { waitUntil: 'load', timeout: 45000 });
        if (size.zoom) {
          // Approximation, labelled as such: CSS zoom on the root element.
          await page.evaluate((factor) => {
            document.documentElement.style.zoom = String(factor / 100);
          }, size.zoom);
          await page.waitForTimeout(200);
        }
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(120);
        const audit = await page.evaluate(auditPage, MAX_WIDTH);
        report.runs += 1;
        if (audit.problems.length) {
          report.failures.push({
            route,
            size: size.label,
            zoom: size.zoom ?? null,
            zoomMethod: size.zoom ? 'css-zoom-approximation' : null,
            problems: audit.problems,
          });
        }
      } catch (error) {
        report.failures.push({ route, size: size.label, problems: [{ kind: 'navigation-failed', detail: String(error).slice(0, 160) }] });
      } finally {
        await context.close();
      }
    }
  }

  await browser.close();
  report.passed = report.failures.length === 0;
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);

  const byKind = new Map();
  for (const failure of report.failures) {
    for (const problem of failure.problems) byKind.set(problem.kind, (byKind.get(problem.kind) || 0) + 1);
  }

  console.log('');
  console.log(`WIDTH SWEEP — ${ROUTES.length} routes × ${sizes.length} sizes = ${report.runs} runs`);
  console.log('-'.repeat(78));
  for (const [kind, count] of [...byKind].sort((a, b) => b[1] - a[1])) console.log(`  ${kind.padEnd(28)} ${count}`);
  if (report.failures.length) {
    console.log('');
    console.log('worst offenders (route · size · kind):');
    for (const failure of report.failures.slice(0, 25)) {
      console.log(`  ${failure.size.padEnd(30)} ${failure.route.padEnd(32)} ${failure.problems.map((p) => p.kind).join(', ')}`);
    }
    if (report.failures.length > 25) console.log(`  … ${report.failures.length - 25} more in ${OUT}`);
  }
  console.log(`written: ${OUT}`);
  console.log(report.passed ? 'PASS  every route holds at every width' : 'FAIL  see report.failures');
  console.log('');
  process.exit(report.passed ? 0 : 1);
}

await main();
