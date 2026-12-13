# AUDIT.md — measured results

Everything in this file was **run**, not estimated. The "measured here" column means
the number came out of this repository in this build environment; the "run on the
host" column lists checks that need a browser or a PHP runtime, with the exact command.

Environment: Node 22.22.3 · astro 7.4.1 · Chromium — *not available* · PHP — *not
available*. Both gaps are stated plainly rather than papered over, and every number
that depends on them is clearly marked.

---

## 1. What was measured here

| Check | Command | Result |
| --- | --- | --- |
| Type/compile check | `npm run typecheck` (`astro check` + `tsc --noEmit`) | **0 errors**, 0 warnings, 26 informational hints |
| Source lint | `npm run lint` | **60 files, 15 page templates, one H1 each — pass** |
| PHP static review | included in lint | **19 PHP files, balanced syntax, no banned constructs** |
| Unit tests | `npm test` | **41/41 pass**, including 122 chatbot phrasing variants |
| HTML / SEO / a11y structure audit | `node scripts/audit-html.mjs` | **33 pages, 0 issues** |
| axe-core accessibility | `npm run a11y` | **33 pages, 1348 checks passed, 0 violations** (axe 4.11.0) |
| Internal links and fragments | `npm run check-links` | **33 HTML files, 0 broken**, one external host referenced |
| Header / redirect rules | `npm run check-headers` | **all present** |
| Performance budgets | `npm run check-budgets` | **all met** (table below) |
| e2e suite compiles | `npx playwright test --list` | **114 tests** across desktop and mobile projects |
| Deploy bundle | `node scripts/build-deploy.mjs --preview` | **4.9 MB** public_html, **393 KB** private, all required files present |

### Performance budgets (gzip, measured on the built site)

| Budget | Limit | Measured |
| --- | --- | --- |
| Initial route JS (excludes WebGL/chat/GSAP chunks) | ≤ 90 KB | **9.2 KB** |
| Total CSS | ≤ 40 KB | **10.7 KB** |
| Hero image, largest variant | ≤ 120 KB | **54.5 KB** |

Lazy chunks, never part of first paint: `three` 126.4 KB, `gsap` 43.5 KB,
`chatbot-kb` 6.8 KB, `chatbot-matcher` 2.5 KB, `scene` 2.5 KB, `spiral` 1.3 KB — all
gzip values. Only `three` + `scene` + `gsap` load after first paint, and only when the
tier gate allows it (WebGL2, ≥4 GB RAM, no Save-Data, no reduced motion).

### Colour contrast (WCAG 2.2 AA)

| Pair | Ratio | Requirement |
| --- | --- | --- |
| Warm white `#F6F1E7` on `#0B0B0C` | 17.48:1 | 4.5:1 ✔ |
| Muted `#CFC7B8` on black | 11.72:1 | 4.5:1 ✔ |
| Faint `#A9A094` on black | 7.63:1 | 4.5:1 ✔ |
| Gold light `#D9B45F` on black | 9.97:1 | 4.5:1 ✔ |
| Gold `#B98E3E` on black | 6.56:1 | 4.5:1 ✔ |
| Stone `#BDB2A0` on black | 9.41:1 | 4.5:1 ✔ |
| Ink `#17130B` on gold `#D9B45F` | 9.38:1 | 4.5:1 ✔ |
| Error `#E8927C` on black | 8.28:1 | 4.5:1 ✔ |
| Success `#7FBF9A` on black | 9.20:1 | 4.5:1 ✔ |
| Verdigris `#4F7F73` on black — **decorative lines only, never text** | 4.32:1 | 3:1 graphics ✔ |

Verdigris is used exclusively for hologram line work and ornamental SVG, so it is held
to the 3:1 non-text threshold. It is never used for body copy, labels or links.

### Content and SEO structure

| Metric | Value |
| --- | --- |
| Built routes | 33 (15 templates) |
| Average title length | 44 characters (max 65 enforced) |
| Average meta description | 153 characters (70–175 enforced) |
| Total indexable words | 36,930 |
| Pages with exactly one H1 | 33/33 |
| Pages with canonical + OG + Twitter card | 33/33 |
| Insight articles | 10, all 900–1,400 words |
| Illustrative images labelled | 9 master visuals → 27 AVIF + 36 WebP derivatives, all captioned |

Titles longer than 65 characters drop the `| ARCHGRID STUDIO` suffix automatically
(`BaseLayout.astro`), so long article titles are not truncated in search results.

---

## 2. What must be measured on the host

These need a browser or PHP 8.2. Neither exists in the build environment, so quoting a
number here would be fabrication. The commands and the thresholds they enforce are
below; the deploy checklist in `DEPLOYMENT.md` requires them to be run before launch.

### 2.1 Lighthouse

```bash
npm run build:prod            # or build:preview for a staging run
npm run audit                 # Lighthouse, 10 pages × mobile + desktop
# with an explicit browser:
CHROME_PATH=/path/to/chrome npm run audit
```

Thresholds enforced by `scripts/lighthouse-audit.mjs` (DECISIONS D19, D21):

| Page type | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| 3D-heavy: `/`, `/projects/`, `/process/` | ≥ 90 | ≥ 95 | 100 | 100 |
| Text pages: services, insights, about, contact, legal | ≥ 97 | ≥ 95 | 100 | 100 |

Reports land in `.audit/lighthouse-<page>-<formfactor>.html`. Paste the summary table
from `.audit/lighthouse-summary.json` below when they have been run:

| Page | Form factor | Perf | A11y | BP | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| _to be filled on the host — `npm run audit`_ | | | | | | | | |

### 2.2 PHP integration suite

```bash
php tests/php/run.php                                   # validation contract, no DB
BASE_URL=https://archgridstudio.com php tests/php/api-contract.php
```

| Check | Where it lives |
| --- | --- |
| Validation, boundaries, enums, consent, honeypot, timing, escaping | `tests/php/run.php` — 60+ assertions |
| Security headers, CSP, HSTS, private paths, admin gate, robots, sitemap | `tests/php/api-contract.php` |
| Live enquiry → DB → both emails → retry cron → admin → purge | manual table in `DEPLOYMENT.md` §8 |

### 2.3 Playwright e2e

```bash
npx playwright install chromium
npm run test:e2e
```

114 tests: page contract for every route in the sitemap, navigation, mobile menu and
focus trap, skip link, reduced-motion behaviour, effects toggle persistence, enquiry
validation and JSON submission (API intercepted), no-JS fallback, assistant open /
answer / fallback / handoff, consent accept-reject-reopen, gallery lightbox, 404,
robots, sitemap, `security.txt`.

---

## 3. Accessibility evidence

axe-core 4.11.0 was run over all 33 built pages with the `wcag2a`, `wcag2aa`,
`wcag21a`, `wcag21aa`, `wcag22aa` and `best-practice` rule sets:

```
Accessibility audit — 33 pages, axe-core 4.11.0
Rule checks passed:   1348
Violating rule hits:  0
Affected nodes:       0
```

Two rules are disabled in that run because jsdom has no layout engine —
`color-contrast`, `color-contrast-enhanced` and `target-size` — and each is covered
elsewhere instead of being dropped:

- **Contrast:** computed numerically for every token pair (table above), and the
  colour-contrast rule is active in the Lighthouse run on the host.
- **Target size:** buttons are 44/52/60 px by token; the e2e suite asserts visibility
  and keyboard operability of every control in the menu, form, gallery and assistant.

Findings fixed during the audit: an `<aside>` nested inside `<main>` on article pages
was flagged as a complementary landmark inside another landmark; it is now a
`role="note"` block. Article titles over 65 characters were trimmed by dropping the
brand suffix. Long meta descriptions on `/`, `/services/`, `/process/`, `/projects/`
and two articles were rewritten to fit 70–175 characters.

---

## 4. Performance evidence beyond Lighthouse

- **Zero layout shift by construction:** every image declares width and height through
  `<Figure>` (`ratio` prop), fonts are `font-display: swap` with metric-matched
  fallbacks, and no content is injected above existing content after paint.
- **First paint never waits on 3D:** `three`, `scene`, `gsap`, the matcher and the
  knowledge base are dynamic imports inside idle callbacks, gated by an explicit tier
  check (`html[data-webgl="2"]`, memory, Save-Data, reduced motion).
- **No third-party runtime requests:** no CDN, no analytics by default, no web fonts
  from Google, no external LLM. `check-links` confirms `archgridstudio.com` is the only
  host referenced in the HTML.
- **Assets:** 27 AVIF + 36 WebP derivatives with `srcset`/`sizes`, nine self-hosted
  WOFF2 files totalling 232 KB (two preloaded), immutable caching with hashed names.
- **CSS:** four hand-written stylesheets, 10.7 KB gzip total, no utility framework.

---

## 5. Open items

| Item | Why it is open | Owner action |
| --- | --- | --- |
| 18 company facts unresolved | Cannot be invented (brief: no fabrication) | Fill `src/config/site.config.ts`, then `npm run build:prod` |
| Lighthouse numbers | No browser in the build environment | Run `npm run audit` on the host / CI and paste §2.1 |
| PHP integration run | No PHP interpreter here | Run §2.2 on Hostinger before launch |
| Playwright execution | No browser here | `npx playwright install chromium && npm run test:e2e` |
| Legal review | Requires a qualified lawyer | `LEGAL_REVIEW.md` checklist |
| Real project case studies | Need verified projects + permissions | Add `src/content/projects/*.md`, set `portfolio.realProjectsVerified` |
