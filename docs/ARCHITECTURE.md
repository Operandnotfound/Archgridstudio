# ARCHITECTURE — what holds, what was improved, what is still owed

Reviewed 2026-12-14 against the UX guideline set in
[`nextlevelbuilder/ui-ux-pro-max-skill`](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
(MIT), used only as a checklist: `python3 src/ui-ux-pro-max/scripts/search.py
"<topic>" --domain ux` returned 141 interaction/usability rules, of which the
relevant ones are applied below.

---

## 1. Shape of the system

```
src/
  config/site.config.ts   single source of contact facts, all gated on `verified`
  data/images.json        single source of every image path, width and format
  lib/                    seo, images, chat matcher  (pure, no DOM)
  components/             10 .astro partials (header, footer, figure, closing band…)
  layouts/BaseLayout      head, skip link, consent, chrome
  pages/                  33 routes, static output
  scripts/                TS islands, one file per behaviour, imported by site.ts
  styles/                 tokens → base → components → features/{15 modules}
scripts/                  30+ gates and builders (contract, spec, guard, preview)
php/                      the only server side: enquiry, chat log, admin, cron
```

Two decisions carry the whole design:

1. **One switch per fact.** A phone number exists once (`site.config.ts`) and
   reaches the footer, contact page, JSON-LD, chatbot, `security.txt` and the
   mailer. An image exists once (`images.json`) and every `<picture>` is
   generated from it. There is no second place to forget.
2. **No client framework.** Astro renders HTML; TypeScript islands attach
   behaviour. Nothing ships to the browser that a page does not use, and the
   spiral pulls GSAP only on the one page that contains a spiral.

---

## 2. What this pass changed

| # | Finding | Severity | Fix |
| --- | --- | --- | --- |
| 1 | The gallery carousel bypassed the image manifest: it derived its 480w file by string-replacing `-768.jpg`, served JPEG only, and declared `768×503` for a slot that paints at ~420 — inflating bytes and reserving the wrong box | high (perf + CLS) | Carousel builds `<picture>` + full `srcset` from `images.json`: AVIF, WebP, JPEG, real `width`/`height`, explicit `sizes`. `gallery.ts` renders the lightbox from the same data instead of filename math |
| 2 | `features.css` was 1,074 lines serving fifteen unrelated concerns (spiral, gallery, lightbox, cursor, chat, 404, article, home) — one file, many owners, no way to review a change to the gallery without scrolling past the custom cursor | medium (maintainability) | Split into `src/styles/features/*.css`, one per concern; `features.css` is now a 22-line barrel whose `@import` order is the cascade. Verified mechanically: **515 rules before, 515 after, identical order** |
| 3 | `guard-css` read only the top level of `src/styles` — after the split it would have silently stopped checking 90% of the sheet while still reporting PASS | high (gate integrity) | The guard walks recursively: 521 source rules checked instead of 519 |

Everything else in the sheet is unchanged, which is the point: the CSS split is
provably a no-op on output, and the gates confirm it.

### Second pass (2026-12-14) — `emilkowalski/skills`

| # | Finding | Severity | Fix |
| --- | --- | --- | --- |
| 4 | One `transition: all` and two layout-property transitions (`width` on the reading and spiral progress bars) | medium (jank) | explicit property lists; progress bars are `transform: scaleX()` driven by a 0–1 custom property |
| 5 | Permanent `will-change: transform` on `.btn` and the full-width gallery track — composer layers allocated for elements that are idle most of the time | medium (memory) | removed from buttons; the gallery track gets it on `pointerdown` and drops it when the inertia loop idles |
| 6 | Every hover ran on the 200ms/400ms scale — the "sluggish dropdown" failure | medium (feel) | `--d-press: 90ms`, `--d-hover: 140ms`; `--ease-out` aligned to `cubic-bezier(0.23, 1, 0.32, 1)` |
| 7 | Nothing stopped these from coming back | — | `guard-css` **A5**: fails on `transition: all` or any layout property in a transition; proven non-vacuous with two injected violations |

Details and the trade-offs kept on purpose are in `docs/MOTION.md`.

---

## 3. Where the guideline checklist stands

| Guideline (from the skill's `ux` domain) | Status | Evidence |
| --- | --- | --- |
| Skip link to main content | pass | `BaseLayout.astro:111`, `.skip-link` |
| Sticky nav must not obscure content | pass | `--header-h` padding on every hero |
| Reduced motion honoured | pass | `data-motion` switch + `prefers-reduced-motion` blocks; guard A1/A2 |
| Animate 1–2 key elements per view | pass with caveat | one pin (spiral), one cursor, one wipe; all behind the effects toggle |
| Contrast ≥ 4.5:1 | pass | `audit-html` prints 17.48:1 … 6.56:1; axe 0 |
| Touch targets ≥ 44 px, ≥ 8 px apart | pass | `--h-sm: 44px` floor, dots gap `--s-2`, social links 44 px |
| Visible focus on every control | pass | global `:focus-visible`, axe 0 |
| Form keeps input on error, shows submit state | pass | `form.ts` never calls `reset()`; `.is-loading` + live status region |
| Lazy-load below-fold images, modern formats | pass (after #1) | `Figure` already did it; the carousel now does too |
| Render-blocking CSS | pass | one 60 KB stylesheet, no blocking third-party |
| Caching headers | n/a on Pages | GitHub Pages ignores `_headers`; Hostinger sets them in `.htaccess` (see DEPLOYMENT.md) |

---

## 4. Debt that is real but was not touched

Ranked by value ÷ risk. Each needs a dedicated pass with the browser sweep
available; doing them blind is how a "cleanup" breaks a layout.

1. **162 inline `style=` attributes in templates.** Presentation decided inline
   by whoever wrote the page. This is the largest maintainability cost in the
   repo. It is also invisible to `guard-css`, so a rule there cannot be checked.
2. **Gate scripts duplicate HTML parsing.** `docFor`, `linkHref` and CSS parsing
   exist in three or four shapes across `scripts/`. A `scripts/lib/` module would
   remove ~200 lines, but five gates depend on the current semantics.
3. **No automated browser check.** `width-sweep` and Lighthouse need Chromium,
   which this workspace does not have, so C22 stays `NOT RUN`. That is the single
   biggest verification gap in the project, and no amount of static checking
   closes it.
4. **Page-level CSS has no ownership boundary.** Every page rule can match every
   other page's markup. Astro scoped styles would fix it, at the cost of a large
   migration and a new class of regression.
5. **Two deploy targets from one source.** Pages (static) and Hostinger (static +
   PHP) are built by different scripts. They agree today because both run from
   the same commit; nothing enforces it.

---

## 5. How to verify this pass

```
npm run verify                 # contract 22/22, spec 40/40, audit 0, axe 0
npm run build:prod             # Hostinger bundle still assembles
node scripts/guard-css.mjs     # 521 source rules (recursive)
```

The CSS claim is checkable directly: parse `dist/_assets/BaseLayout.*.css` before
and after the split and compare the normalised rule list — same 515 rules, same
order.
