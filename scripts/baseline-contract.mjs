#!/usr/bin/env node
/**
 * Baseline contract (R0).
 *
 * Asserts the behaviour the client has already accepted, so refinement work
 * cannot silently break it. Zero dependencies: the built HTML is parsed with
 * small, explicit string helpers rather than a DOM library.
 *
 *   node scripts/baseline-contract.mjs                     # built output in dist/
 *   node scripts/baseline-contract.mjs --dir preview-pages --base /Archgridstudio
 *   node scripts/baseline-contract.mjs --base-url https://operandnotfound.github.io/Archgridstudio
 *
 * Exit code 0 = every check passed, 1 = at least one failure.
 * The base path is never hard-coded in the site: it is passed in, and C13
 * proves every internal URL honours it.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SITE = 'https://archgridstudio.com';
const SERVICE_SLUGS = [
  'interior-design-and-execution',
  'false-ceiling-and-electrical',
  'tiles-and-flooring',
  'epoxy-flooring',
  'aluminium-and-glass',
  'wooden-and-modular',
  'wall-design-and-finishes',
  'commercial-projects',
  'residential-projects',
  'hvac-solutions',
];
const LEGAL = ['privacy-policy', 'terms-of-use', 'cookie-policy', 'disclaimer'];
const NAV_LABELS = ['Home', 'About', 'Services', 'Projects', 'Process', 'Insights', 'Contact'];
const HERO_CTAS = ['Discuss Your Project', 'Explore Our Work'];
const CONCEPT_LABEL = 'Illustrative concept visual';
const PROD_NOINDEX_ALLOWED = new Set(['/404.html', '/thank-you/']);
const FOOTER_CONTROLS = ['Cookie preferences', 'Reduce effects'];
const EXTERNAL_HOSTS = /^(?:https?:\/\/)(?!archgridstudio\.com)[^"']*$/i;

/**
 * Failures present in the locked baseline. Each is registered as a defect
 * (D-09, D-10; the full register lands in R1) and must stay visible until fixed.
 * Each entry needs a defect id and a fix phase. The gate still fails on any
 * failure not listed here, so a known defect can never hide a regression.
 */
const KNOWN_BASELINE = new Map([
  // Empty on purpose. D-09 (404 canonical) and D-10 (JS-only gallery captions)
  // were fixed in the revamp's R2; the entries are removed so a regression in
  // either fails the gate instead of being absorbed.
]);

/* ------------------------------------------------------------------ args */

function parseArgs(argv) {
  const out = { dir: 'dist', base: '', baseUrl: '', json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir') out.dir = argv[++i];
    else if (arg === '--base') out.base = (argv[++i] || '').replace(/\/$/, '');
    else if (arg === '--base-url') out.baseUrl = (argv[++i] || '').replace(/\/$/, '');
    else if (arg === '--json') out.json = true;
    else if (arg === '--require-sweep') out.requireSweep = true;
  }
  return out;
}

/* --------------------------------------------------------------- helpers */

const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '\u2014')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&hellip;/g, '\u2026')
    .replace(/&middot;/g, '\u00b7');

const stripTags = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const attrOf = (tag, name) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'));
  return m ? m[1] : null;
};

const metaContent = (html, name) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const key = attrOf(m[0], 'name');
    const prop = attrOf(m[0], 'property');
    if (key?.toLowerCase() === name || prop?.toLowerCase() === name) return attrOf(m[0], 'content');
  }
  return null;
};

const linkHref = (html, rel) => {
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if ((attrOf(m[0], 'rel') || '').toLowerCase() === rel) return attrOf(m[0], 'href');
  }
  return null;
};

const clean = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[\s\S]*?<\/script>/gi, '');

const walkHtml = (root) => {
  const files = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.name.endsWith('.html')) files.push(full);
    }
  };
  visit(root);
  return files.sort();
};

const walkAll = (root) => {
  const files = new Set();
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const rel = relative(root, full).split(sep).join('/');
      if (entry.isDirectory()) visit(full);
      else files.add(rel);
    }
  };
  visit(root);
  return files;
};

const routeOf = (root, file) => {
  const rel = relative(root, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
};

const isExternal = (ref) => /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref) && !ref.startsWith('/');

/* ---------------------------------------------------------------- pages */

async function loadPages(args) {
  if (args.baseUrl) {
    const routes = requiredRoutes(null);
    const pages = [];
    for (const route of routes) {
      const url = `${args.baseUrl}${route === '/' ? '/' : route}`;
      const res = await fetch(url, { redirect: 'follow' });
      const html = res.ok ? await res.text() : '';
      pages.push({ route, file: url, html, status: res.status });
    }
    return { pages, files: new Set(), mode: 'url' };
  }

  if (!existsSync(args.dir)) {
    console.error(`baseline-contract: "${args.dir}" does not exist. Run a build first.`);
    process.exit(2);
  }
  const htmlFiles = walkHtml(args.dir);
  const pages = htmlFiles.map((file) => ({
    route: routeOf(args.dir, file),
    file,
    html: readFileSync(file, 'utf8'),
    status: 200,
  }));
  return { pages, files: walkAll(args.dir), mode: 'file' };
}

/** Block matcher: index of the closing tag that matches the open tag at `from`. */
function blockEnd(html, from, tag) {
  const token = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  token.lastIndex = from;
  let depth = 0;
  for (let m = token.exec(html); m; m = token.exec(html)) {
    if (m[1] === '/') depth -= 1;
    else depth += 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

/** Labels of the primary nav anchors, excluding the services submenu. */
function primaryNavLabels(html) {
  const navOpen = html.search(/<nav\b/i);
  if (navOpen === -1) return null;
  const navEnd = blockEnd(html, navOpen, 'nav');
  if (navEnd === -1) return null;
  let nav = html.slice(navOpen, navEnd);

  // Drop every submenu list: its items are service links, not primary items.
  for (let guard = 0; guard < 20; guard += 1) {
    const panel = nav.search(/<ul\b[^>]*data-menu-panel/i);
    if (panel === -1) break;
    const panelEnd = blockEnd(nav, panel, 'ul');
    if (panelEnd === -1) break;
    nav = nav.slice(0, panel) + nav.slice(panelEnd);
  }

  return [...nav.matchAll(/<a\b[^>]*class="[^"]*nav__link[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => stripTags(m[1]));
}

function requiredRoutes(pages) {
  const articles = pages
    ? pages
        .map((p) => p.route)
        .filter((r) => r.startsWith('/insights/') && r !== '/insights/')
        .sort()
    : [];
  return [
    '/',
    '/about/',
    '/services/',
    ...SERVICE_SLUGS.map((s) => `/services/${s}/`),
    '/projects/',
    '/process/',
    '/insights/',
    ...articles,
    '/contact/',
    '/thank-you/',
    ...LEGAL.map((l) => `/${l}/`),
    '/.well-known/security.txt',
    '/404.html',
  ];
}

/* --------------------------------------------------------------- resolve */

function makeResolver(ctx) {
  const { files, base, mode } = ctx;
  return (ref, fromRoute) => {
    if (!ref) return { ok: true, skip: true };
    if (ref.startsWith('#')) return { ok: true, skip: true };
    if (/^(?:mailto:|tel:|sms:|data:)/i.test(ref)) return { ok: true, skip: true };
    if (isExternal(ref)) return { ok: true, external: true };

    let path = ref.split('#')[0].split('?')[0];
    if (!path) return { ok: true, skip: true };

    if (base) {
      if (path === base) path = '/';
      else if (path.startsWith(`${base}/`)) path = path.slice(base.length);
      else if (path.startsWith('/')) return { ok: false, reason: `missing base ${base}`, ref };
    }

    if (!path.startsWith('/')) {
      const dir = fromRoute.endsWith('/') ? fromRoute : fromRoute.replace(/[^/]+$/, '');
      path = `${dir}${path}`;
    }
    if (mode === 'url') return { ok: true, unchecked: true };

    const rel = path.replace(/^\//, '');
    if (rel === '') return files.has('index.html') ? { ok: true } : { ok: false, reason: 'no index.html', ref };
    if (rel.endsWith('/')) {
      return files.has(`${rel}index.html`)
        ? { ok: true }
        : { ok: false, reason: `${rel}index.html absent`, ref };
    }
    if (files.has(rel)) return { ok: true };
    if (files.has(`${rel}/index.html`)) return { ok: true };
    if (files.has(`${rel.split('/')[0]}/index.html`) && !rel.includes('/')) return { ok: true };
    return { ok: false, reason: `${rel} absent`, ref };
  };
}

/* ---------------------------------------------------------------- checks */

function buildChecks(ctx) {
  const { pages, base, mode, preview } = ctx;
  const resolve = makeResolver(ctx);
  const checks = [];
  const add = (id, title, run) => checks.push({ id, title, run });

  add('C01', 'required routes return 200', () => {
    const failures = [];
    if (mode === 'url') {
      for (const p of pages) if (p.status !== 200) failures.push(`${p.route} → HTTP ${p.status}`);
    } else {
      const routes = new Set(pages.map((p) => p.route));
      for (const route of requiredRoutes(pages)) {
        if (route === '/.well-known/security.txt') {
          if (!ctx.files.has('.well-known/security.txt')) failures.push('security.txt missing');
        } else if (!routes.has(route)) failures.push(`${route} not built`);
      }
      const articles = [...routes].filter((r) => r.startsWith('/insights/') && r !== '/insights/');
      if (articles.length < 10) failures.push(`only ${articles.length} articles built, expected 10`);
    }
    return failures;
  });

  add('C02', 'exactly one H1 per page', () => {
    const failures = [];
    for (const p of pages) {
      const count = (clean(p.html).match(/<h1\b/gi) || []).length;
      if (count !== 1) failures.push(`${p.route} has ${count} H1`);
    }
    return failures;
  });

  add('C03', 'unique, non-empty titles ≤ 65 chars', () => {
    const failures = [];
    const seen = new Map();
    for (const p of pages) {
      const m = p.html.match(/<title>([\s\S]*?)<\/title>/i);
      const title = m ? stripTags(m[1]) : '';
      if (!title) failures.push(`${p.route} has no <title>`);
      else if (title.length > 65) failures.push(`${p.route} title ${title.length} chars`);
      if (title) {
        if (seen.has(title)) failures.push(`${p.route} title duplicates ${seen.get(title)}`);
        else seen.set(title, p.route);
      }
    }
    return failures;
  });

  add('C04', 'unique meta description 50–175 chars', () => {
    const failures = [];
    const seen = new Map();
    for (const p of pages) {
      const desc = metaContent(p.html, 'description') || '';
      if (desc.length < 50) failures.push(`${p.route} description ${desc.length} chars`);
      if (desc.length > 175) failures.push(`${p.route} description ${desc.length} chars`);
      if (/__CONFIRM/.test(desc)) failures.push(`${p.route} description holds a placeholder`);
      if (desc) {
        if (seen.has(desc)) failures.push(`${p.route} description duplicates ${seen.get(desc)}`);
        else seen.set(desc, p.route);
      }
    }
    return failures;
  });

  add('C05', 'canonical present, one origin, route-correct', () => {
    const failures = [];
    const origins = new Set();
    for (const p of pages) {
      // A 404 page must not advertise a canonical: it is not a resource.
      if (p.route === '/404.html') continue;
      const canonical = linkHref(p.html, 'canonical');
      if (!canonical) {
        failures.push(`${p.route} has no canonical`);
        continue;
      }
      const suffix = p.route === '/' ? '/' : p.route;
      let url;
      try {
        url = new URL(canonical);
      } catch {
        failures.push(`${p.route} canonical "${canonical}" is not absolute`);
        continue;
      }
      if (preview) {
        // The preview is served from the Pages project path, so it may point
        // canonically there (D39) — but every page must agree on one origin and
        // the path must still end with the route.
        origins.add(url.origin);
        if (!url.pathname.endsWith(suffix)) failures.push(`${p.route} canonical ${canonical} is not route-correct`);
      } else {
        const want = `${SITE}${suffix}`;
        if (canonical !== want) failures.push(`${p.route} canonical ${canonical} ≠ ${want}`);
      }
    }
    if (preview && origins.size > 1) failures.push(`preview canonicals use ${origins.size} origins: ${[...origins].join(', ')}`);
    return failures;
  });

  add('C06', 'skip link to #main', () => {
    const failures = [];
    for (const p of pages) {
      const ok = [...p.html.matchAll(/<a\b[^>]*href="#main"[^>]*>([\s\S]*?)<\/a>/gi)].some(
        (m) => stripTags(m[1]).length > 2,
      );
      if (!ok) failures.push(`${p.route} has no skip link`);
    }
    return failures;
  });

  add('C07', 'main landmark with id="main"', () => {
    const failures = [];
    for (const p of pages) if (!/<main\b[^>]*\bid="main"/i.test(p.html)) failures.push(`${p.route} has no main#main`);
    return failures;
  });

  add('C08', 'every img has alt, width and height', () => {
    const failures = [];
    for (const p of pages) {
      for (const m of p.html.matchAll(/<img\b[^>]*>/gi)) {
        const tag = m[0];
        const src = attrOf(tag, 'src') || '(no src)';
        if (attrOf(tag, 'alt') === null) failures.push(`${p.route} img ${src} has no alt`);
        if (!attrOf(tag, 'width') || !attrOf(tag, 'height')) failures.push(`${p.route} img ${src} lacks dimensions`);
      }
    }
    return failures;
  });

  add('C09', 'every concept image shows the visible label', () => {
    const failures = [];
    for (const p of pages) {
      const marks = [...p.html.matchAll(/<img\b[^>]*>/gi)];
      marks.forEach((m, i) => {
        // Only the nine concept visuals carry the label; brand marks are
        // decorative and belong to the header, footer and share card.
        if (!(attrOf(m[0], 'src') || '').includes('/images/generated/')) return;
        const start = (m.index ?? 0) + m[0].length;
        const end = i + 1 < marks.length ? (marks[i + 1].index ?? p.html.length) : p.html.length;
        const visible = stripTags(p.html.slice(start, end));
        if (!visible.includes(CONCEPT_LABEL)) {
          failures.push(`${p.route} img ${attrOf(m[0], 'src')} has no visible "${CONCEPT_LABEL}"`);
        }
      });
    }
    return failures;
  });

  add('C10', 'no broken internal links', () => {
    const failures = [];
    for (const p of pages) {
      for (const m of p.html.matchAll(/<a\b[^>]*>/gi)) {
        const href = attrOf(m[0], 'href');
        if (!href) {
          failures.push(`${p.route} anchor without href`);
          continue;
        }
        const result = resolve(href, p.route);
        if (!result.ok) failures.push(`${p.route} → ${href} (${result.reason})`);
      }
    }
    return failures;
  });

  add('C11', 'no mixed content', () => {
    const failures = [];
    for (const p of pages) {
      for (const m of p.html.matchAll(/\b(?:href|src|action|poster)="(http:\/\/[^"]*)"/gi)) {
        if (/w3\.org|purl\.org|schema\.org/i.test(m[1])) continue;
        failures.push(`${p.route} loads ${m[1]}`);
      }
    }
    return failures;
  });

  add('C12', 'no empty links or buttons', () => {
    const failures = [];
    for (const p of pages) {
      const label = (tag, inner) => (attrOf(tag, 'aria-label') || '').trim() || stripTags(inner);
      for (const m of p.html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
        if (!label(m[0], m[1])) failures.push(`${p.route} empty link → ${attrOf(m[0], 'href')}`);
      }
      for (const m of p.html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)) {
        const inner = m[1].replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');
        if (!label(m[0], inner)) failures.push(`${p.route} empty button`);
      }
    }
    return failures;
  });

  add('C13', 'sub-path safety (base from config, never hard-coded)', () => {
    const failures = [];
    if (!base) return failures;
    for (const p of pages) {
      for (const m of p.html.matchAll(/\b(?:href|src|action|poster)="(\/(?!\/)[^"]*)"/gi)) {
        if (!m[1].startsWith(`${base}/`) && m[1] !== base) failures.push(`${p.route} → ${m[1]} escapes ${base}`);
      }
    }
    return failures;
  });

  add('C14', preview ? 'preview keeps noindex,nofollow everywhere' : 'production output carries no noindex', () => {
    const failures = [];
    for (const p of pages) {
      const robots = (metaContent(p.html, 'robots') || '').toLowerCase();
      if (preview) {
        if (!robots.includes('noindex') || !robots.includes('nofollow')) failures.push(`${p.route} robots "${robots}"`);
      } else if (robots.includes('noindex') && !PROD_NOINDEX_ALLOWED.has(p.route)) {
        failures.push(`${p.route} is noindex in production`);
      }
    }
    return failures;
  });

  add('C15', 'exactly seven primary nav items, in order', () => {
    const failures = [];
    for (const p of pages) {
      const labels = primaryNavLabels(p.html);
      if (!labels) {
        failures.push(`${p.route} has no <nav><ul> structure`);
        continue;
      }
      if (labels.length !== NAV_LABELS.length) {
        failures.push(`${p.route} nav has ${labels.length} items: ${labels.join(' / ')}`);
      }
      const mismatch = NAV_LABELS.findIndex((want, i) => labels[i] !== want);
      if (mismatch !== -1) {
        failures.push(`${p.route} nav item ${mismatch + 1} is "${labels[mismatch] ?? 'missing'}", expected "${NAV_LABELS[mismatch]}"`);
      }
    }
    return failures;
  });

  add('C16', 'hero CTAs present', () => {
    const home = pages.find((p) => p.route === '/');
    if (!home) return ['home page missing'];
    const text = stripTags(home.html);
    return HERO_CTAS.filter((cta) => !text.includes(cta)).map((cta) => `hero CTA "${cta}" missing`);
  });

  add('C17', 'footer legal links present', () => {
    const failures = [];
    for (const p of pages) {
      const footer = p.html.match(/<footer\b[\s\S]*?<\/footer>/i);
      const scope = footer ? footer[0] : '';
      for (const legal of LEGAL) {
        if (!scope.includes(`/${legal}/`)) failures.push(`${p.route} footer lacks /${legal}/`);
      }
      const footerText = stripTags(scope);
      for (const label of FOOTER_CONTROLS) {
        if (!footerText.includes(label)) failures.push(`${p.route} footer lacks "${label}"`);
      }
    }
    return failures;
  });

  add('C18', 'cookie and reduce-effects controls present', () => {
    const failures = [];
    for (const p of pages) {
      if (!p.html.includes('data-open-consent')) failures.push(`${p.route} lacks consent control`);
      if (!p.html.includes('data-reduce-effects')) failures.push(`${p.route} lacks reduce-effects toggle`);
    }
    return failures;
  });

  add('C22', 'responsive width sweep recorded and clean', () => {
    // The sweep needs a real browser, which this environment does not have. The
    // contract therefore reads the artefact: absent means NOT RUN (noted in the
    // report, or fatal with --require-sweep), present means it must be green.
    const artifact = '.audit/width-sweep.json';
    if (!existsSync(artifact)) {
      ctx.sweepMissing = true;
      return ctx.requireSweep ? [`${artifact} is missing (run: npm run sweep)`] : [];
    }
    try {
      const sweep = JSON.parse(readFileSync(artifact, 'utf8'));
      if (sweep.passed === false) {
        return [`${(sweep.failures || []).length} width/route failures in ${artifact}`];
      }
      return [];
    } catch (error) {
      return [`${artifact} is unreadable: ${String(error).slice(0, 80)}`];
    }
  });

  if (mode === 'file') {
    const read = (rel) => (ctx.files.has(rel) ? readFileSync(join(ctx.dir, rel), 'utf8') : null);
    const robots = read('robots.txt');
    const sitemap = read('sitemap.xml');
    const security = read('.well-known/security.txt');

    add('C19', preview ? 'robots.txt disallows all when previewing' : 'robots.txt allows crawl and points at the sitemap', () => {
      if (robots === null) return ['robots.txt missing'];
      if (preview) return /Disallow:\s*\/\s*$/m.test(robots) ? [] : ['robots.txt does not disallow all'];
      const failures = [];
      if (!/Sitemap:\s*https:\/\//i.test(robots)) failures.push('no Sitemap line');
      if (/Disallow:\s*\/\s*$/m.test(robots)) failures.push('disallows everything in production');
      return failures;
    });

    add('C20', preview ? 'sitemap is empty when previewing' : 'sitemap lists every page', () => {
      if (sitemap === null) return ['sitemap.xml missing'];
      const urls = (sitemap.match(/<url>/g) || []).length;
      if (preview) return urls === 0 ? [] : [`sitemap lists ${urls} urls in preview`];
      return urls >= 30 ? [] : [`sitemap lists only ${urls} urls`];
    });

    add('C21', 'security.txt is valid', () => {
      if (security === null) return ['security.txt missing'];
      const failures = [];
      if (!/^Contact:/m.test(security)) failures.push('no Contact field');
      if (!/^Expires:/m.test(security)) failures.push('no Expires field');
      return failures;
    });
  }

  return checks;
}

/* ------------------------------------------------------------------ main */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { pages, files, mode } = await loadPages(args);
  if (pages.length === 0) {
    console.error('baseline-contract: no pages found');
    process.exit(2);
  }

  const preview = pages.some((p) => /data-preview="true"/.test(p.html));
  const ctx = { pages, files, mode, base: args.base, dir: args.dir, preview, requireSweep: Boolean(args.requireSweep), sweepMissing: false };
  const checks = buildChecks(ctx);

  const rows = [];
  for (const check of checks) {
    const failures = check.run();
    const known = [];
    const fresh = [];
    for (const failure of failures) {
      const route = failure.startsWith('/') ? failure.split(' ')[0] : '';
      const entry = route ? KNOWN_BASELINE.get(`${check.id} ${route}`) : undefined;
      if (entry) known.push({ failure, entry });
      else fresh.push(failure);
    }
    const notRun = check.id === 'C22' && ctx.sweepMissing && !ctx.requireSweep;
    rows.push({
      ...check,
      failures,
      known,
      fresh,
      ok: failures.length === 0,
      state: notRun ? 'NOT RUN' : failures.length === 0 ? 'PASS' : fresh.length === 0 ? 'KNOWN' : 'FAIL',
    });
  }

  if (args.json) {
    console.log(JSON.stringify({ base: args.base, mode, preview, pages: pages.length, rows }, null, 2));
  } else {
    const label = args.baseUrl || `${args.dir}${args.base}`;
    console.log('');
    console.log(`BASELINE CONTRACT — ${pages.length} pages — ${label} — ${preview ? 'PREVIEW' : 'PRODUCTION'}`);
    console.log('-'.repeat(96));
    for (const row of rows) {
      const detail =
        row.state === 'PASS'
          ? '0 issues'
          : row.state === 'NOT RUN'
            ? 'needs npm run sweep'
            : row.state === 'KNOWN'
              ? `${row.failures.length} known defect(s)`
              : `${row.fresh.length} failing`;
      console.log(`${row.id}  ${row.state.padEnd(5)}  ${row.title.padEnd(52)} ${detail}`);
    }
    console.log('-'.repeat(96));
    const passed = rows.filter((r) => r.ok).length;
    const known = rows.filter((r) => r.state === 'KNOWN').length;
    console.log(`${passed}/${rows.length} checks clean, ${known} with tracked defects, ${rows.filter((r) => r.state === 'FAIL').length} failing`);

    if (known > 0) {
      console.log('');
      for (const row of rows.filter((r) => r.state === 'KNOWN')) {
        for (const entry of new Set(row.known.map((item) => item.entry))) {
          console.log(`KNOWN  ${row.id}  ${entry}`);
        }
      }
    }

    if (ctx.sweepMissing && !ctx.requireSweep) {
      console.log('NOTE  C22 width sweep: .audit/width-sweep.json absent — NOT RUN (npm run sweep)');
    }

    const failed = rows.filter((r) => r.state === 'FAIL');
    if (failed.length) {
      console.log('');
      for (const row of failed) {
        console.log(`FAIL  ${row.id} ${row.title}`);
        for (const failure of row.fresh.slice(0, 12)) console.log(`    ${failure}`);
        if (row.fresh.length > 12) console.log(`    … ${row.fresh.length - 12} more`);
      }
    }
    console.log('');
  }

  process.exit(rows.some((r) => r.state === 'FAIL') ? 1 : 0);
}

await main();
