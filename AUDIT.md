# AUDIT.md — measured results

Tag legend, used strictly in this file:

- **[RAN]** — executed in this environment; the output below is what it printed.
- **[READ]** — established by reading source or configuration, not by execution.
- **NOT MEASURED - run: `<command>`** — requires a browser, a PHP runtime or network
  access that this environment does not have. No number is offered for these.

Environment: Node 22.22.3 · astro 7.4.1 · Chromium **absent** · PHP **absent** ·
general web access **blocked**.

---

## 1. Static and content checks

| Check | Command | Result |
| --- | --- | --- |
| Type and compile | `npm run typecheck` | [RAN] **0 errors**, 0 warnings, 27 informational hints |
| Source lint + PHP review | `npm run lint` | [RAN] **64 files, 15 page templates, one H1 each**; **19 PHP files**, balanced syntax, no banned constructs |
| Unit tests | `npm test` | [RAN] **41/41 pass**, including **244 chatbot phrasing variants** across 52 intents |
| Master-prompt conformance | `npm run check:spec` | [RAN] **40/40 checks pass** (nav, hero, clusters, service intros, process groups, articles, form, schema, legal, chatbot) |
| Deck keyword clusters | `npm run check:keywords` | [RAN] **10/10 service pages** carry 3–6 of their 8 deck phrases, none stuffed |
| HTML / SEO / contrast audit | `node scripts/audit-html.mjs` | [RAN] **33 pages, 0 issues** |
| Duplicate-paragraph check | `npm run check-duplicates` | [RAN] **33 pages, 194 distinct paragraphs, 0 repeats** |
| axe-core accessibility | `npm run a11y` | [RAN] **33 pages, 1348 rule checks passed, 0 violations** (axe 4.11.0) |
| Internal links and fragments | `npm run check-links` | [RAN] **33 HTML files, 0 broken**; only host referenced is `archgridstudio.com` |
| Header / redirect rules | `npm run check-headers` | [RAN] **all required rules present** |
| Performance budgets | `npm run check-budgets --fail` | [RAN] **all met** (below) |
| Production gate | `npm run build:prod` | [RAN] **exit 1** — 19 unresolved company facts, listed by name |
| Preview build | `npm run build:preview` | [RAN] **exit 0**, warnings only, 33 pages |
| Deploy bundle | `node scripts/build-deploy.mjs --preview` | [RAN] **public_html 4.5 MB, private 0.3 MB**, all required files present |
| e2e suite compiles | `npx playwright test --list` | [RAN] **134 tests** (desktop + mobile projects) |

### Performance budgets (gzip, from the built site)

| Budget | Limit | Measured |
| --- | --- | --- |
| Initial route JS (excludes WebGL, GSAP, chat chunks) | ≤ 90 KB | [RAN] **10.7 KB** |
| Total CSS | ≤ 40 KB | [RAN] **12.0 KB** |
| Hero image, largest variant | ≤ 120 KB | [RAN] **54.5 KB** |

Lazy chunks, outside first paint: `three` 126.4 KB, `gsap` 43.5 KB, `chatbot-kb` 6.8 KB,
`chatbot-matcher` 2.5 KB, `scene` 2.5 KB, `spiral` 1.3 KB (all gzip).

### Colour contrast (WCAG 2.2 AA)

| Pair | Ratio | Requirement |
| --- | --- | --- |
| Warm white `#F6F1E7` on black `#0B0B0C` | 17.48:1 | 4.5:1 ✔ |
| Muted `#CFC7B8` on black | 11.72:1 | 4.5:1 ✔ |
| Faint `#A9A094` on black | 7.63:1 | 4.5:1 ✔ |
| Gold light `#D9B45F` on black | 9.97:1 | 4.5:1 ✔ |
| Gold `#B98E3E` on black | 6.56:1 | 4.5:1 ✔ |
| Stone `#BDB2A0` on black | 9.41:1 | 4.5:1 ✔ |
| Ink `#17130B` on gold `#D9B45F` | 9.38:1 | 4.5:1 ✔ |
| Error `#E8927C` on black | 8.28:1 | 4.5:1 ✔ |
| Success `#7FBF9A` on black | 9.20:1 | 4.5:1 ✔ |
| Verdigris `#4F7F73` on black — decorative lines only | 4.32:1 | 3:1 graphics ✔ |

### Structure and content

| Metric | Value |
| --- | --- |
| Built routes | [RAN] 33 pages from 15 templates |
| Average title length | [RAN] 47.4 characters (max 65 enforced) |
| Average meta description | [RAN] 154.5 characters (70–175 enforced) |
| Indexable words | [RAN] 41,037 |
| Pages with one H1 | [RAN] 33/33 |
| Canonical + OG + Twitter card per page | [RAN] 33/33 |
| Insight articles | [RAN] 10, all 900–1,400 words |
| Illustrative images labelled | [RAN] 9 masters → 27 AVIF + 36 WebP + JPEG fallbacks, captions on every use |

---

## 2. Checks that require a browser or a PHP host

No number is published for these. Each is a single command with a defined pass
threshold, and each is on the go-live checklist in `DEPLOYMENT.md` §8.

### 2.1 Lighthouse

NOT MEASURED - run: `npm run build:prod && npm run audit` (or `CHROME_PATH=/path/to/chrome npm run audit`)

| Page type | Perf | A11y | Best practices | SEO |
| --- | --- | --- | --- | --- |
| 3D-heavy: `/`, `/projects/`, `/process/` | ≥ 90 | ≥ 95 | 100 | 100 |
| Text: services, insights, about, contact, legal | ≥ 97 | ≥ 95 | 100 | 100 |

Reports land in `.audit/lighthouse-<page>-<formfactor>.html`; the summary is
`.audit/lighthouse-summary.json`. Paste that table here once run.

### 2.2 Playwright e2e

NOT MEASURED - run: `npx playwright install chromium && npm run build:preview && npm run test:e2e`

134 tests across a desktop (1440×900) and a mobile (Pixel 7) project: page contract for
every sitemap route, navigation, mobile menu, focus trap, skip link, reduced motion,
effects toggle, three-step enquiry flow, no-JS fallback, assistant, consent, gallery
lightbox, sticky enquiry bar, 404, robots, sitemap, `security.txt`.

### 2.3 PHP validation contract

NOT MEASURED - run: `php tests/php/run.php`

Covers required fields, length boundaries, phone rules per contact method, enum
whitelists, consent values, honeypot, minimum fill time, attribution sanitising and HTML
escaping. Exit code 0 means every check passed.

### 2.4 Live HTTP contract

NOT MEASURED - run: `BASE_URL=https://archgridstudio.com php tests/php/api-contract.php`

Covers headers and CSP, HSTS, private paths, the admin gate, robots, sitemap and the
www redirect. Read-only: it never submits a valid enquiry.

### 2.5 Enquiry pipeline, end to end

NOT MEASURED - run: the 12-row manual table in `DEPLOYMENT.md` §8 (DB row, two emails,
SMTP-failure retry, admin lockout, CSV export, anonymise, purge).

---

## 3. Accessibility evidence

axe-core 4.11.0 over all 33 built pages, rule sets `wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`, `wcag22aa`, `best-practice`: [RAN]

```
Accessibility audit — 33 pages, axe-core 4.11.0
Rule checks passed:   1348
Violating rule hits:  0
Affected nodes:       0
```

Three rules are disabled in the jsdom run because it has no layout engine:
`color-contrast`, `color-contrast-enhanced`, `target-size`. They are covered elsewhere
rather than dropped:

- **Contrast** — computed numerically for every token pair (table above) by
  `scripts/audit-html.mjs`, and active in the Lighthouse run on the host.
- **Target size** — 44/52/60 px controls from tokens; the e2e suite asserts keyboard
  operability and visibility of every control in the menu, form, gallery and assistant.

Defects found and fixed during this audit (v1 pass): a nested `<aside>` landmark inside `<main>`
on article pages (now `role="note"`); article titles over 65 characters (brand suffix now
drops automatically); four over-long meta descriptions; and five TypeScript narrowing
errors introduced by the step form.

---

## 4. Acceptance criteria

| # | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| 1 | `build:prod` fails on unresolved placeholders; `build:preview` succeeds with warnings | **[RAN]** | exit 1 with 19 named placeholders; preview exit 0 |
| 2 | Every brief item implemented; deviations recorded | **[READ]** | `DECISIONS.md` D1–D34; gap register closed (§5) |
| 3 | Lighthouse, axe, link, header, budget, e2e checks have commands and thresholds; AUDIT holds only measured numbers | **[RAN]** partial | all but Lighthouse/e2e/PHP are [RAN] here; the rest are §2 “NOT MEASURED - run: …” |
| 4 | No invented company facts; illustrative images labelled; unverified sections hidden | **[RAN]** | placeholder gate, 0 `__CONFIRM` in `dist/`, every figure carries “Illustrative concept visual” |
| 5 | Enquiry stored, emailed, acknowledged, visible in admin, purgeable | **[READ]** code + **NOT MEASURED** run | §2.5 |
| 6 | Works without JS, with reduced motion, without WebGL | **[READ]** implementation + **[RAN]** build contains the no-JS fallbacks | e2e assertions in §2.2 must confirm in a browser |
| 7 | All nine UX laws implemented and documented | **[READ]** | `UX_LAWS.md`, with the combination matrix |
| 8 | Bundle uploadable following DEPLOYMENT.md with no undocumented step | **[RAN]** bundle assembled; **[NOT RUN]** the upload | `DEPLOYMENT.md` + `deploy/READ-ME-FIRST.txt` |

---

## 5. What changed in this pass

The v2 brief added requirements that were not in the first build. Closed here:

| Gap | Resolution |
| --- | --- |
| `UX_LAWS.md` | Written: nine laws, where each is applied, how to check, contrast table, effect matrix, tiers |
| `CONTENT_SOURCES.md` | Written: page → deck pages, deck-derived vs general guidance |
| `THIRD_PARTY.md` | Written: every licence, GSAP flagged as the one non-OSI runtime dependency |
| Miller grouping | `clusters` in `src/data/services.ts`; used on `/services/`, spiral stations, form picker |
| Three-step form | Steps with “Step n of 3”, per-step validation, jump-back on server errors; all three visible without JS |
| Sticky mobile enquiry bar | `.sticky-cta`, ≤ 900 px, after 520 px scroll, hidden when the banner/assistant is open or at page end |
| Spiral progress | Ring plus “Station n of 10”, `role="progressbar"` with `aria-valuetext` |
| Thank-you bloom | 12-leaf gold bloom, motion-safe, decorative only |
| Duplicate paragraphs | `scripts/check-duplicates.mjs`, wired into both builds and `verify` |
| Descriptive image filenames | `archgrid-studio-<name>-concept-<width>.<ext>` via `scripts/optimize-images.mjs` |
| Build warnings | Empty `projects` collection resolved with an inert, documented `_template.md`; Vite 500 kB warning replaced by an explicit, justified `chunkSizeWarningLimit` |
| Audit discipline | This file and `SECURITY.md` now tag every claim |


---

## 6. The master-prompt conformance pass

`MASTER_PROMPT_CONFORMANCE.md` maps every numbered requirement of the v2 brief to
evidence. The pass added two automated gates and fixed what they found:

| Gate | Assertions | Result |
| --- | --- | --- |
| `scripts/check-spec.mjs` | 40 | [RAN] 40/40 — nav order, hero copy, ten stations and clusters, skip control, Zero-G, service intro length, FAQ counts, section set, eight steps in two groups, six deliverables, ten articles at 900–1,450 words, form fields, consent, deck CTA, one H1, canonical/OG, sitemap set, schema types, alt quality, preloads, landmarks, focus, legal pages, six DB tables, admin hardening, chatbot intents, handoff, documents, fonts |
| `scripts/check-keywords.mjs` | 10 pages | [RAN] 10/10 — 3–6 of 8 deck phrases per page, ≥1 in title/description, ≤18 repetitions, no alt list |

Findings that were real defects and are now fixed: hero copy was a paraphrase (now the
deck's own words), About did not use the deck's studio statement, contact used half the
deck CTA, service introductions were 238–320 words against a 500–800 requirement, the
process had no visible grouping, the spiral had no skip control, three legal pages had no
grievance route, `IP_HASH_SALT` was documented but unused in code, chat handoff dropped
the topic, and `.env.example` / `DEPLOYMENT.md` disagreed on four key names. Details in
`DECISIONS.md` D36–D38.
