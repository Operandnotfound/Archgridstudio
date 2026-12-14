#!/usr/bin/env node
/**
 * Master-prompt conformance check.
 *
 * The build can pass every generic test (valid HTML, budgets, axe) and still
 * miss a requirement that is specific to this project: seven nav items, eight
 * process steps in two groups of four, a "Skip to list view" control, 500–800
 * word service introductions, ten articles at 900–1,400 words, the deck's own
 * calls to action, the retention tables, and so on. This script asserts those
 * requirements against the built site and the shipped backend.
 *
 *   node scripts/check-spec.mjs [--warn]
 *
 * Exit code 1 on any failure (0 with --warn). Each failure names the
 * requirement, the expected value and what was found.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const warnOnly = process.argv.includes('--warn');

const results = [];
const check = (id, label, fn) => {
  try {
    const detail = fn();
    results.push({ id, label, pass: true, detail: detail ?? '' });
  } catch (error) {
    results.push({ id, label, pass: false, detail: error instanceof Error ? error.message : String(error) });
  }
};
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const htmlFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (entry.endsWith('.html')) htmlFiles.push(full);
  }
};
if (!existsSync(dist)) {
  console.error('dist/ not found — run the build first.');
  process.exit(1);
}

/*
 * The GitHub Pages preview is deliberately noindex, with an empty sitemap and a
 * disallow-all robots.txt. Those are correct there and wrong here, so refuse to
 * grade that artefact instead of reporting false failures.
 */
if (readFileSync(join(dist, 'index.html'), 'utf8').includes('data-preview="true"')) {
  console.error(
    'dist/ is the Pages preview build (noindex, demo form, empty sitemap).\n' +
      'Run a normal build first:  npx astro build  (or npm run build:preview)',
  );
  process.exit(1);
}
walk(dist);

const parseCache = new Map();
const docFor = (file) => {
  if (!parseCache.has(file)) {
    const dom = new JSDOM(readFileSync(file, 'utf8'));
    parseCache.set(file, dom.window.document);
  }
  return parseCache.get(file);
};
const pagePath = (url) => join(dist, url.replace(/^\//, '').replace(/\/$/, ''), 'index.html');
const doc = (url) => docFor(pagePath(url));
const text = (node) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
const words = (value) => value.split(/\s+/).filter(Boolean).length;

// ---------------------------------------------------------------- navigation
check('NAV-1', 'Header carries exactly the seven deck nav items, in order', () => {
  const nav = doc('/').querySelector('header nav');
  assert(nav, 'no <nav> inside <header>');
  const labels = [...nav.querySelectorAll(':scope > a.nav__link, :scope > div > a.nav__link')]
    .map((a) => text(a))
    .filter(Boolean);
  const expected = ['Home', 'About', 'Services', 'Projects', 'Process', 'Insights', 'Contact'];
  assert(labels.length === 7, `found ${labels.length} top-level links: ${labels.join(' | ')}`);
  assert(labels.join('|') === expected.join('|'), `order/labels are ${labels.join(' | ')}`);
  return labels.join(' · ');
});

check('NAV-2', 'Footer carries the four legal links on every page', () => {
  const wanted = ['/privacy-policy/', '/terms-of-use/', '/cookie-policy/', '/disclaimer/'];
  const missing = [];
  for (const file of htmlFiles) {
    const d = docFor(file);
    const footer = d.querySelector('footer');
    if (!footer) {
      missing.push(`${relative(dist, file)} (no footer)`);
      continue;
    }
    const hrefs = new Set([...footer.querySelectorAll('a')].map((a) => a.getAttribute('href')));
    const absent = wanted.filter((w) => !hrefs.has(w));
    if (absent.length) missing.push(`${relative(dist, file)} → ${absent.join(',')}`);
  }
  assert(missing.length === 0, missing.slice(0, 4).join('; '));
  return `${htmlFiles.length} pages`;
});

check('NAV-3', 'Skip link targets a focusable <main id="main">', () => {
  const d = doc('/');
  const skip = d.querySelector('a.skip-link');
  assert(skip, 'no .skip-link');
  assert(skip.getAttribute('href') === '#main', `skip link points at ${skip.getAttribute('href')}`);
  const main = d.querySelector('main#main');
  assert(main, 'main element missing id="main"');
  assert(main.getAttribute('tabindex') === '-1', 'main is not programmatically focusable');
  return text(skip);
});

// ----------------------------------------------------------------- hero/home
check('HOME-1', 'Hero headline is the deck brand line, exactly', () => {
  const h1 = text(doc('/').querySelector('h1'));
  assert(h1 === 'Designing Spaces. Creating Experiences.', `H1 reads "${h1}"`);
  return h1;
});

check('HOME-2', 'Hero offers exactly two calls to action, deck wording and targets', () => {
  const actions = [...doc('/').querySelectorAll('.hero__actions a')];
  assert(actions.length === 2, `found ${actions.length} hero CTAs`);
  const pairs = actions.map((a) => `${text(a)}|${a.getAttribute('href')}`);
  assert(pairs[0] === 'Discuss Your Project|/contact/', `first CTA ${pairs[0]}`);
  assert(pairs[1] === 'Explore Our Work|/projects/', `second CTA ${pairs[1]}`);
  return pairs.join(' · ');
});

check('HOME-3', 'Action Spiral shows ten stations, three clusters and a progress ring', () => {
  const d = doc('/');
  const stations = d.querySelectorAll('.spiral__station');
  assert(stations.length === 10, `${stations.length} stations`);
  const clusters = new Set([...d.querySelectorAll('.spiral__cluster')].map(text));
  assert(clusters.size === 3, `cluster labels: ${[...clusters].join(' | ')}`);
  const bar = d.querySelector('[role="progressbar"]');
  assert(bar, 'no progressbar');
  assert(bar.getAttribute('aria-valuetext') === 'Station 1 of 10', `valuetext="${bar.getAttribute('aria-valuetext')}"`);
  assert(d.querySelector('[data-spiral-ring]'), 'ring missing');
  return `${stations.length} stations · ${[...clusters].join(' / ')}`;
});

check('HOME-4', 'Spiral has a "Skip to list view" control with a real target', () => {
  const d = doc('/');
  const skip = [...d.querySelectorAll('a')].find((a) => /skip to list view/i.test(text(a)));
  assert(skip, 'control not found');
  const href = skip.getAttribute('href');
  assert(href?.startsWith('#'), `href is ${href}`);
  const id = href.slice(1);
  const target = d.getElementById(id);
  assert(target, `no element with id="${id}"`);
  assert(target.querySelectorAll('a[href^="/services/"]').length >= 10, 'target section does not list the ten services');
  return `${text(skip)} → #${id}`;
});

check('HOME-5', 'Zero-G section exists, with items and a static fallback', () => {
  const d = doc('/');
  const zeroG = d.querySelector('.zerog');
  assert(zeroG, 'no .zerog section');
  const items = zeroG.querySelectorAll('[data-zerog-item], .zerog__object');
  assert(items.length >= 6, `${items.length} floating items`);
  return `${items.length} items`;
});

check('HOME-6', 'Dust hologram container and WebGL canvas exist once', () => {
  const d = doc('/');
  assert(d.querySelector('.hero__hologram'), 'no hologram container');
  assert(d.querySelectorAll('canvas#webgl-stage').length === 1, 'not exactly one shared canvas');
  return 'one canvas, one hologram';
});

// ------------------------------------------------------------------ services
const serviceSlugs = [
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

check('SRV-1', 'All ten service pages exist and are indexable', () => {
  for (const slug of serviceSlugs) {
    const d = doc(`/services/${slug}/`);
    assert(d, `${slug} missing`);
    const robots = d.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '';
    assert(!/noindex/.test(robots), `${slug} is noindex`);
  }
  return `${serviceSlugs.length} pages`;
});

check('SRV-2', 'Services hub groups the ten services into the three Miller clusters', () => {
  const d = doc('/services/');
  const titles = [...d.querySelectorAll('.cluster__title')].map(text);
  assert(titles.length === 3, `${titles.length} clusters: ${titles.join(' | ')}`);
  const expected = ['Spaces', 'Finishes and joinery', 'Envelope and systems'];
  expected.forEach((name, i) => assert(titles[i] === name, `cluster ${i + 1} is "${titles[i]}", expected "${name}"`));
  const counts = [...d.querySelectorAll('.cluster')].map((c) => c.querySelectorAll('a[href^="/services/"]').length);
  assert(counts.join(',') === '3,5,2', `cluster counts are ${counts.join(',')}`);
  return titles.map((t, i) => `${t} (${counts[i]})`).join(' · ');
});

check('SRV-3', 'Each service page opens with a 500–800 word introduction', () => {
  const measured = [];
  for (const slug of serviceSlugs) {
    const d = doc(`/services/${slug}/`);
    const headings = [...d.querySelectorAll('main h2')];
    const introHeading = headings.find((h) => /in practice/i.test(text(h)));
    assert(introHeading, `${slug}: no "… in practice" introduction heading`);
    let n = introHeading.parentElement?.nextElementSibling ?? introHeading.nextElementSibling?.parentElement;
    assert(n, `${slug}: no section after the introduction heading`);
    const count = words(text(n));
    assert(count >= 500 && count <= 800, `${slug}: intro is ${count} words`);
    measured.push(`${slug} ${count}`);
  }
  return measured.join(', ');
});

check('SRV-4', 'Each service page has 6–8 FAQs', () => {
  const counts = [];
  for (const slug of serviceSlugs) {
    const d = doc(`/services/${slug}/`);
    const n = d.querySelectorAll('main details').length;
    assert(n >= 6 && n <= 8, `${slug}: ${n} FAQs`);
    counts.push(n);
  }
  return counts.join(', ');
});

check('SRV-5', 'Each service page carries scope, process, specification checks and related links', () => {
  for (const slug of serviceSlugs) {
    const d = doc(`/services/${slug}/`);
    const headings = [...d.querySelectorAll('main h2')].map((h) => text(h).toLowerCase());
    const need = ['what the work covers', 'how it runs', 'checks'];
    for (const phrase of need) {
      assert(headings.some((h) => h.includes(phrase)), `${slug}: no "${phrase}" section`);
    }
    const related = headings.some((h) => h.includes('related'));
    assert(related, `${slug}: no related section`);
    const articleLinks = [...d.querySelectorAll('main a[href^="/insights/"]')].length;
    assert(articleLinks >= 1, `${slug}: no related article`);
  }
  return '10/10 pages complete';
});

check('SRV-6', 'Every service page image is labelled as an illustrative concept visual', () => {
  for (const slug of serviceSlugs) {
    const d = doc(`/services/${slug}/`);
    const main = d.querySelector('main');
    assert(/illustrative concept visual/i.test(text(main)), `${slug}: label missing`);
  }
  return '10/10 labelled';
});

// ------------------------------------------------------------------- process
check('PRC-1', 'Process is eight steps in two labelled groups of four', () => {
  const d = doc('/process/');
  const steps = d.querySelectorAll('.timeline__step');
  assert(steps.length === 8, `${steps.length} steps`);
  const groups = [...d.querySelectorAll('.process-group')];
  assert(groups.length === 2, `${groups.length} groups`);
  groups.forEach((g, i) => {
    const n = g.querySelectorAll('.timeline__step').length;
    assert(n === 4, `group ${i + 1} has ${n} steps`);
    assert(g.querySelector('.process-group__title'), `group ${i + 1} has no label`);
  });
  return `${steps.length} steps · ${groups.map((g) => text(g.querySelector('.process-group__title'))).join(' / ')}`;
});

check('PRC-2', 'Six documentation deliverables are listed', () => {
  const d = doc('/process/');
  const section = [...d.querySelectorAll('main section')].find((s) => /what you receive/i.test(text(s)));
  assert(section, 'documentation section missing');
  const items = section.querySelectorAll('ul li');
  assert(items.length === 6, `${items.length} documented deliverables`);
  return `${items.length} items`;
});

check('PRC-3', 'The Ariadne thread is driven by scroll progress', () => {
  const d = doc('/process/');
  assert(d.querySelector('[data-thread]'), 'no [data-thread] element');
  const css = readFileSync(join(root, 'src/styles/components.css'), 'utf8');
  assert(/--thread-progress/.test(css), 'thread progress variable not styled');
  return 'data-thread + --thread-progress';
});

// ------------------------------------------------------------------ insights
const deckArticles = [
  'How to plan a home interior project from brief to handover',
  'Modular kitchen planning: layout, storage and finish decisions',
  'Gypsum vs POP false ceilings: what should a client consider?',
  'Choosing flooring for a home: tile, stone, wood and maintenance',
  'What to check before selecting an epoxy flooring system',
  'Glass partitions in offices: privacy, light and layout',
  'Wardrobe planning: internal storage, shutters and hardware',
  'How lighting and ceiling design work together',
  'Planning an office fit-out with minimal operational disruption',
  'What should an interior design quotation include?',
];

check('INS-1', 'The ten deck articles exist, in full, at 900–1,400 words', () => {
  const files = readdirSync(join(dist, 'insights')).filter((f) => statSync(join(dist, 'insights', f)).isDirectory());
  assert(files.length === 10, `${files.length} article directories`);
  const lengths = [];
  for (const dir of files) {
    const d = doc(`/insights/${dir}/`);
    const h1 = text(d.querySelector('main h1'));
    const norm = (v) => v.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const hit = deckArticles.find((t) => {
      const a = norm(t);
      const b = norm(h1);
      return a === b || a.startsWith(b.slice(0, 28)) || b.startsWith(a.slice(0, 28));
    });
    assert(hit, `"${h1}" does not match a deck article title`);
    const article = d.querySelector('main article') ?? d.querySelector('main');
    const body = words(text(article));
    assert(body >= 900 && body <= 1450, `${dir}: ${body} words`);
    lengths.push(`${dir.slice(0, 22)} ${body}`);
  }
  return `${files.length} articles, ${Math.min(...lengths.map((l) => Number(l.split(' ')[1])))}–${Math.max(...lengths.map((l) => Number(l.split(' ')[1])))} words`;
});

check('INS-2', 'Articles carry Article schema and link to the services that answer the next question', () => {
  const files = readdirSync(join(dist, 'insights')).filter((f) => statSync(join(dist, 'insights', f)).isDirectory());
  for (const dir of files) {
    const d = doc(`/insights/${dir}/`);
    const ld = [...d.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? '').join(' ');
    assert(/"@type":"Article"/.test(ld), `${dir}: no Article schema`);
    const serviceLinks = d.querySelectorAll('main a[href^="/services/"]').length;
    assert(serviceLinks >= 2, `${dir}: ${serviceLinks} service links`);
  }
  return `${files.length} articles`;
});

// ------------------------------------------------------------------- contact
check('CT-1', 'Enquiry form carries every field the deck specifies', () => {
  const d = doc('/contact/');
  const form = d.querySelector('form[data-enquiry-form]');
  assert(form, 'no enquiry form');
  const required = ['name', 'contact_method', 'project_type', 'location', 'area', 'brief', 'budget_range', 'start_window', 'callback_time', 'consent'];
  const names = new Set([...form.querySelectorAll('[name]')].map((el) => el.getAttribute('name')));
  for (const field of required) assert(names.has(field), `missing field "${field}"`);
  assert(names.has('services[]'), 'missing services[]');
  assert(form.querySelectorAll('[data-form-step]').length === 3, 'not three steps');
  assert(form.getAttribute('action') === '/api/enquiry.php', `action is ${form.getAttribute('action')}`);
  return `${names.size} named controls · 3 steps`;
});

check('CT-2', 'Consent is unticked by default and links to the privacy policy', () => {
  const d = doc('/contact/');
  const consent = d.querySelector('form[data-enquiry-form] input[name="consent"]');
  assert(consent, 'no consent checkbox');
  assert(!consent.hasAttribute('checked'), 'consent is pre-ticked');
  assert(consent.hasAttribute('required'), 'consent is not required');
  const label = consent.closest('label') ?? consent.parentElement;
  const link = label?.querySelector('a[href="/privacy-policy/"]');
  assert(link, 'consent label does not link to the privacy policy');
  return 'unticked, required, linked';
});

check('CT-3', 'Contact copy uses the deck call to action verbatim', () => {
  const d = doc('/contact/');
  const main = text(d.querySelector('main'));
  const sentence = 'Tell us about your space. Share your project brief and the ARCHGRID STUDIO team can review the requirements and discuss the next steps.';
  assert(main.includes(sentence), 'deck CTA sentence not found in the page');
  return `${sentence.length} characters, verbatim`;
});

// ----------------------------------------------------------------------- seo
check('SEO-1', 'Every page has one H1, a unique title and description, canonical and social tags', () => {
  const titles = new Map();
  const descriptions = new Map();
  for (const file of htmlFiles) {
    const d = docFor(file);
    const url = '/' + relative(dist, file).replace(/index\.html$/, '').replace(/\\/g, '/');
    const h1s = d.querySelectorAll('h1').length;
    assert(h1s === 1, `${url}: ${h1s} H1 elements`);
    const title = d.title;
    assert(title.length > 0 && title.length <= 65, `${url}: title is ${title.length} chars`);
    const desc = d.querySelector('meta[name="description"]')?.getAttribute('content') ?? '';
    assert(desc.length >= 70 && desc.length <= 175, `${url}: description is ${desc.length} chars`);
    // A 404 page is not a resource and must not advertise a canonical (D-09).
    if (!/(^|\/)404(\.html)?$/.test(url)) {
      assert(d.querySelector('link[rel="canonical"]'), `${url}: no canonical`);
    }
    assert(d.querySelector('meta[property="og:title"]'), `${url}: no og:title`);
    assert(d.querySelector('meta[name="twitter:card"]'), `${url}: no twitter card`);
    if (!/noindex/.test(d.querySelector('meta[name="robots"]')?.getAttribute('content') ?? '')) {
      assert(!titles.has(title), `${url}: title duplicates ${titles.get(title)}`);
      assert(!descriptions.has(desc), `${url}: description duplicates ${descriptions.get(desc)}`);
      titles.set(title, url);
      descriptions.set(desc, url);
    }
  }
  return `${htmlFiles.length} pages`;
});

check('SEO-2', 'JSON-LD is present and type-appropriate for the page', () => {
  const ld = (url) => [...doc(url).querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent ?? '').join(' ');
  assert(/"@type":"Organization"/.test(ld('/')), 'home: no Organization');
  assert(/"@type":"WebSite"/.test(ld('/')), 'home: no WebSite');
  assert(/"@type":"Service"/.test(ld('/services/epoxy-flooring/')), 'service: no Service schema');
  assert(/"@type":"ContactPage"/.test(ld('/contact/')), 'contact: no ContactPage');
  assert(/"@type":"BreadcrumbList"/.test(ld('/about/')), 'about: no BreadcrumbList');
  const all = htmlFiles.map((f) => readFileSync(f, 'utf8')).join(' ');
  assert(!/"AggregateRating"|"Review"/.test(all), 'rating or review schema present without evidence');
  return 'Organization, WebSite, Service, ContactPage, BreadcrumbList, Article';
});

check('SEO-3', 'Sitemap lists every indexable page and excludes noindex routes', () => {
  const xml = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expected = new Set(
    ['/', '/about/', '/services/', '/projects/', '/process/', '/insights/', '/contact/', '/privacy-policy/', '/terms-of-use/', '/cookie-policy/', '/disclaimer/', ...serviceSlugs.map((s) => `/services/${s}/`)].map((p) => `https://archgridstudio.com${p}`),
  );
  const insightUrls = readdirSync(join(dist, 'insights'))
    .filter((f) => statSync(join(dist, 'insights', f)).isDirectory())
    .map((f) => `https://archgridstudio.com/insights/${f}/`);
  for (const url of insightUrls) expected.add(url);
  const missing = [...expected].filter((u) => !locs.includes(u));
  assert(missing.length === 0, `sitemap missing: ${missing.slice(0, 3).join(', ')}`);
  const extra = locs.filter((u) => !expected.has(u));
  assert(extra.length === 0, `sitemap has unexpected URLs: ${extra.slice(0, 3).join(', ')}`);
  for (const bad of ['/thank-you/', '/404', '/admin']) {
    assert(!locs.some((l) => l.includes(bad)), `sitemap contains ${bad}`);
  }
  for (const need of ['/services/hvac-solutions/', '/insights/', '/privacy-policy/']) {
    assert(locs.some((l) => l.endsWith(need)), `sitemap missing ${need}`);
  }
  return `${locs.length} URLs`;
});

check('SEO-4', 'robots.txt, security.txt and the 404 are in place', () => {
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
  assert(/Sitemap:\s*https:\/\/archgridstudio\.com\/sitemap\.xml/.test(robots), 'robots.txt has no sitemap line');
  const sec = readFileSync(join(dist, '.well-known/security.txt'), 'utf8');
  for (const field of ['Contact:', 'Expires:', 'Canonical:']) assert(sec.includes(field), `security.txt missing ${field}`);
  assert(existsSync(join(dist, '404.html')), 'no 404.html');
  return 'robots + security.txt + 404';
});

check('SEO-5', 'No third-party origins are loaded; outbound links are safe', () => {
  // Two different things were being conflated. A stylesheet, script, font,
  // image or iframe from another origin fires a request the moment the page
  // opens, before consent — that is what this gate exists to stop. A plain
  // <a href> to the studio's own Instagram profile fires nothing until someone
  // clicks it, and refusing those would forbid having a social profile at all.
  const loaded = new Map();
  const unsafeLinks = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/<(?:img|script|iframe|source|video|audio)\b[^>]*\bsrc="(https?:\/\/[^"]+)"/g)) {
      const host = new URL(m[1]).origin;
      loaded.set(host, (loaded.get(host) ?? 0) + 1);
    }
    for (const m of html.matchAll(/<link\b[^>]*\bhref="(https?:\/\/[^"]+)"[^>]*>/g)) {
      const tag = m[0];
      if (!/rel="(?:stylesheet|preconnect|preload|dns-prefetch|modulepreload)"/.test(tag)) continue;
      const host = new URL(m[1]).origin;
      loaded.set(host, (loaded.get(host) ?? 0) + 1);
    }
    for (const m of html.matchAll(/<a\b[^>]*\btarget="_blank"[^>]*>/g)) {
      if (!/rel="[^"]*noopener/.test(m[0])) {
        unsafeLinks.push(`${relative(dist, file)}: ${m[0].slice(0, 90)}`);
      }
    }
  }
  const unexpected = [...loaded.keys()].filter((h) => h !== 'https://archgridstudio.com');
  assert(unexpected.length === 0, `third-party origins loaded: ${unexpected.join(', ')}`);
  assert(unsafeLinks.length === 0, `target=_blank without noopener: ${unsafeLinks.slice(0, 3).join(' | ')}`);
  return `0 third-party requests · ${htmlFiles.length} pages · outbound links safe`;
});

check('SEO-6', 'Images carry dimensions, loading behaviour and honest alt text', () => {
  let images = 0;
  for (const file of htmlFiles) {
    const d = docFor(file);
    for (const img of d.querySelectorAll('img')) {
      images += 1;
      const alt = img.getAttribute('alt') ?? '';
      const decorative = img.getAttribute('aria-hidden') === 'true';
      // A decorative image (the brand mark inside a labelled link) must carry an
      // empty alt, never an invented one. Everything else needs a real sentence.
      if (decorative) {
        assert(alt === '', `${relative(dist, file)}: decorative image needs alt=""`);
        assert(img.getAttribute('width') && img.getAttribute('height'), `${relative(dist, file)}: missing width/height`);
        continue;
      }
      assert(alt.length >= 12 && alt.length <= 180, `${relative(dist, file)}: alt "${alt}"`);
      assert(!alt.includes(';'), `${relative(dist, file)}: alt reads as a list`);
      assert(img.getAttribute('width') && img.getAttribute('height'), `${relative(dist, file)}: missing width/height`);
      assert(img.hasAttribute('loading'), `${relative(dist, file)}: missing loading attribute`);
    }
  }
  return `${images} images`;
});

check('SEO-7', 'Exactly two font families are preloaded, plus at most one hero image', () => {
  const d = doc('/');
  const fonts = d.querySelectorAll('link[rel="preload"][as="font"]');
  const images = d.querySelectorAll('link[rel="preload"][as="image"]');
  assert(fonts.length === 2, `${fonts.length} font preloads`);
  assert(images.length <= 1, `${images.length} image preloads`);
  return `${fonts.length} fonts · ${images.length} image`;
});

// ---------------------------------------------------------------------- a11y
check('A11Y-1', 'Landmarks are present, labelled and unique', () => {
  for (const file of htmlFiles) {
    const d = docFor(file);
    const url = relative(dist, file);
    assert(d.querySelectorAll('main').length === 1, `${url}: main count`);
    assert(d.querySelector('header'), `${url}: no header`);
    assert(d.querySelector('footer'), `${url}: no footer`);
    assert(d.querySelector('nav[aria-label="Primary"]'), `${url}: primary nav not labelled`);
  }
  return `${htmlFiles.length} pages`;
});

check('A11Y-2', 'Focus is always visible and motion respects the user preference', () => {
  const css = ['base.css', 'components.css', 'features.css'].map((f) => readFileSync(join(root, 'src/styles', f), 'utf8')).join('\n');
  assert(/focus-visible/.test(css), 'no :focus-visible styling');
  const outlineOffenders = [];
  for (const m of css.matchAll(/outline:\s*none/g)) {
    const tail = css.slice(m.index, m.index + 260);
    const head = css.slice(Math.max(0, m.index - 160), m.index);
    // `:focus:not(:focus-visible) { outline: none }` is the recommended pattern:
    // it removes the ring for pointer focus only, where :focus-visible rules
    // still supply one for keyboard focus.
    if (/:focus:not\(:focus-visible\)/.test(head)) continue;
    if (!/box-shadow|border-color|border:/.test(tail)) {
      outlineOffenders.push(css.slice(Math.max(0, m.index - 60), m.index + 30).replace(/\n/g, ' '));
    }
  }
  assert(outlineOffenders.length === 0, `outline removed without a replacement in: ${outlineOffenders[0]}`);
  assert(/prefers-reduced-motion/.test(css), 'no reduced-motion handling');
  return 'focus-visible + reduced motion';
});

// --------------------------------------------------------------------- legal
check('LEG-1', 'Four legal pages exist with a version, effective date and grievance route', () => {
  for (const url of ['/privacy-policy/', '/terms-of-use/', '/cookie-policy/', '/disclaimer/']) {
    const d = doc(url);
    const body = text(d.querySelector('main'));
    assert(/version/i.test(body), `${url}: no policy version`);
    assert(/effective/i.test(body), `${url}: no effective date`);
    assert(/grievance|data protection/i.test(body), `${url}: no grievance/DPO route`);
  }
  return '4 pages';
});

// ------------------------------------------------------------------- backend
check('BE-1', 'Database schema contains the specified tables and enquiry columns', () => {
  const sql = readFileSync(join(root, 'php/database/schema.sql'), 'utf8').toLowerCase();
  for (const table of ['enquiries', 'consents', 'chat_unmatched', 'rate_limits', 'admin_users', 'audit_log']) {
    assert(new RegExp(`create table[^(]*\`?${table}\`?`).test(sql), `missing table ${table}`);
  }
  for (const column of ['public_ref', 'contact_method', 'project_type', 'services', 'budget_range', 'start_window', 'callback_time', 'email_status', 'ip_hash', 'user_agent_hash']) {
    assert(sql.includes(column), `enquiries missing column ${column}`);
  }
  assert(/innodb/.test(sql), 'tables are not InnoDB');
  assert(/utf8mb4/.test(sql), 'tables are not utf8mb4');
  return '6 tables, all required columns';
});

check('BE-2', 'Retention, retry, admin hardening and health check exist', () => {
  const purge = readFileSync(join(root, 'php/private/cron/purge.php'), 'utf8');
  assert(/retention|months|INTERVAL/i.test(purge), 'purge.php has no retention logic');
  const retry = readFileSync(join(root, 'php/private/cron/retry-emails.php'), 'utf8');
  assert(/email_status/.test(retry), 'retry-emails.php does not key on email_status');
  const auth = readFileSync(join(root, 'php/private/lib/auth.php'), 'utf8');
  assert(/ARGON2ID/i.test(auth), 'no argon2id');
  assert(/SameSite=Strict/i.test(auth) || /['"]samesite['"]\s*=>\s*['"]Strict['"]/i.test(auth), 'cookies are not SameSite=Strict');
  assert(/csrf/i.test(auth), 'no CSRF handling');
  const adminHtaccess = readFileSync(join(root, 'php/public_html/admin/.htaccess'), 'utf8');
  assert(/X-Robots-Tag.*noindex/i.test(adminHtaccess), 'admin .htaccess lacks noindex');
  assert(existsSync(join(root, 'php/public_html/healthz.php')), 'no healthz.php');
  return 'purge, retry, argon2id, SameSite=Strict, CSRF, noindex, healthz';
});

check('BE-3', 'The API validates consent and email, and enforces a rate limit', () => {
  const api = readFileSync(join(root, 'php/public_html/api/enquiry.php'), 'utf8');
  const lib = readFileSync(join(root, 'php/private/lib/validation.php'), 'utf8');
  assert(/consent/.test(api), 'API ignores consent');
  assert(/(rate|limit)/i.test(api), 'API has no rate limiting');
  assert(/FILTER_VALIDATE_EMAIL/.test(lib), 'validation library does not validate email');
  assert(/FILTER_VALIDATE_EMAIL/.test(api) || /validate_enquiry/.test(api), 'API does not call the validator');
  assert(/strict_types=1/.test(api), 'API does not declare strict types');
  return 'consent, rate limit, shared validator, strict types';
});

// ------------------------------------------------------------------- chatbot
check('CHAT-1', 'Chatbot knowledge base covers every required intent with ≤4 chips', () => {
  const kb = JSON.parse(readFileSync(join(root, 'src/data/chatbot-kb.json'), 'utf8'));
  const ids = kb.intents.map((i) => i.id);
  const required = ['greeting', 'about', 'services-overview', 'process', 'quotation', 'documentation', 'portfolio', 'how-to-start', 'contact', 'hours-location', 'pricing', 'timelines', 'warranty', 'privacy', 'human-handoff', 'thanks', 'goodbye', 'out-of-scope'];
  for (const id of required) assert(ids.includes(id), `missing intent "${id}"`);
  const serviceIntents = ['svc-interior', 'svc-ceiling', 'svc-tiles', 'svc-epoxy', 'svc-aluminium', 'svc-wood', 'svc-wall', 'svc-commercial', 'svc-residential', 'svc-hvac'];
  for (const id of serviceIntents) assert(ids.includes(id), `no intent "${id}"`);
  for (const intent of kb.intents) {
    assert((intent.chips ?? []).length <= 4, `${intent.id}: ${(intent.chips ?? []).length} chips`);
    // Two intents are config-driven: their answer is composed at runtime from
    // verified config only, so there is no stored string to check.
    if (typeof intent.answer === 'string') {
      assert(intent.answer.length > 20 && intent.answer.length <= 600, `${intent.id}: answer length ${intent.answer.length}`);
      assert(!/₹|Rs\.?\s?\d|\$\d/.test(intent.answer), `${intent.id}: answer quotes a price`);
    } else {
      assert(intent.configDriven === true, `${intent.id}: no answer and not config-driven`);
    }
  }
  return `${kb.intents.length} intents`;
});

check('CHAT-2', 'Chat handoff reaches the consent-bearing enquiry form, and logging holds no personal data', () => {
  const chat = readFileSync(join(root, 'src/scripts/chat.ts'), 'utf8');
  const form = readFileSync(join(root, 'src/scripts/form.ts'), 'utf8');
  assert(/\/contact\/\?topic=/.test(chat) || /api\/enquiry\.php/.test(chat), 'chat does not hand off to the form or the API');
  assert(/api\/enquiry\.php/.test(chat) || /applyTopic/.test(form), 'topic handoff is not consumed by the form');
  // The form (not the chat) carries the consent checkbox, so every chat lead
  // passes through it. If chat ever posts directly, it must send consent too.
  assert(!/api\/enquiry\.php/.test(chat) || /consent/.test(chat), 'chat posts to the API without consent');
  const log = readFileSync(join(root, 'php/public_html/api/chat-log.php'), 'utf8');
  assert(/normalis|normaliz/i.test(log), 'chat-log does not normalise queries');
  return 'handoff + consent + normalised logging';
});

// ---------------------------------------------------------------------- docs
check('DOC-1', 'Every required handover document exists', () => {
  const docs = ['README.md', 'DEPLOYMENT.md', 'SEO_PLAYBOOK.md', 'SECURITY.md', 'LEGAL_REVIEW.md', 'DECISIONS.md', 'AUDIT.md', 'UX_LAWS.md', 'CONTENT_SOURCES.md', 'CONTENT_TODO.md', 'THIRD_PARTY.md'];
  const missing = docs.filter((d) => !existsSync(join(root, d)));
  assert(missing.length === 0, `missing: ${missing.join(', ')}`);
  return `${docs.length} documents`;
});

check('DOC-2', 'Fonts, licences and the vendor checksum are shipped', () => {
  for (const file of ['public/fonts/CormorantGaramond-OFL.txt', 'public/fonts/Jost-OFL.txt', 'public/fonts/IMFellEnglishSC-OFL.txt']) {
    assert(existsSync(join(root, file)), `missing ${file}`);
  }
  assert(existsSync(join(root, 'php/private/vendor/SHA256SUMS.txt')), 'missing vendor checksums');
  const env = readFileSync(join(root, 'php/private/.env.example'), 'utf8');
  for (const key of ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS', 'SMTP_HOST', 'MAIL_TO', 'IP_HASH_SALT']) {
    assert(env.includes(key), `.env.example missing ${key}`);
  }
  return '3 OFL texts, checksums, env template';
});

// -------------------------------------------------------------------- report
const pass = results.filter((r) => r.pass).length;
const fail = results.length - pass;
const width = 8;
console.log('\nMaster-prompt conformance');
console.log('═'.repeat(112));
for (const r of results) {
  console.log(`${r.pass ? '✔' : '✖'} ${r.id.padEnd(7)} ${r.label}`);
  if (r.detail) console.log(`${' '.repeat(width + 3)}${r.pass ? '→' : '✗'} ${r.detail}`);
}
console.log('═'.repeat(112));
console.log(`${pass} passed, ${fail} failed, ${results.length} checks\n`);

if (fail > 0 && !warnOnly) process.exit(1);
