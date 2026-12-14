# DEFECTS.md — the revamp register

One row per defect. Nothing in this file was fixed *in R1*; the R2 ledger at
its foot records what has since been fixed, with commits. Every claim cites source
that was read, or says `UNCONFIRMED` and names the measurement that would prove it.
Severity: **blocker** = breaks a flow or the layout at a real size; **major** =
clearly poor but usable; **minor** = polish.

Evidence shorthand: paths are relative to the repo root; `L:` means line numbers
in the file at commit `fd9414a`.

Status legend for the last column: `READ` = established by reading source,
`RAN` = established by running a script, `NOT RUN` = needs a browser or device.

## Summary

| Severity | Count | IDs |
| --- | --- | --- |
| Blocker | 3 | T-01, G-02, D-03 |
| Major | 12 | T-02, T-03, T-04, A-01, A-02, G-01, G-03, G-04, G-05, D-06, D-07, D-08 |
| Minor | 9 | T-05, T-06, G-06, D-01, D-02, D-04, D-05, D-09, D-10 |
| Fixed before this register | 5 | V1, V2, V6 (legibility floor), D-CHAT, S-01 |

Three things are **already fixed and remain fixed** (they are in the history, not
the backlog): the reduce-effects selector matching `<html>`, the consent banner
and Zero-G panel losing their centring to the minifier, and the sitemap's
changefreq/priority/'build-stamp lastmod'.

---

## T — tablet and responsive

| ID | Symptom | Where seen | Reproduction | Evidence | Root cause | Severity | Fix commit | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | Layout cuts off and misaligns at tablet width | Owner report; exact width unknown | Resize a desktop window to 744–912 px, or use an iPad in portrait, then rotate | `src/styles/features.css:L84-95` (`.spiral` min-height 320vh with a sticky pin), `spiral.ts:L92` (ScrollTrigger looked up by id, killed only on navigation) | **UNCONFIRMED.** Leading candidate: the pinned spiral's measured scroll length is computed once; a resize or rotation does not rebuild it, so the sticky stage drifts out of its spacer. Needs `npm run sweep` per width | blocker | pending | NOT RUN |
| T-02 | Grid and flex children can refuse to shrink, forcing horizontal overflow | Not yet observed on a device | Any card row at a width where its content is wider than the column | Zero occurrences of `min-width: 0` in all five stylesheets (`grep -c` returns 0 for each) | **READ, structural.** Default `min-width: auto` on flex/grid children means long words and images set a floor. Fix is `min-width: 0` on the specific children that need it, not a global overflow clamp | major | pending | READ |
| T-03 | `100vw` widths exceed the usable width when a scrollbar is present | Desktop; more visible when a vertical scrollbar appears | Open the consent banner on a page long enough to scroll | `src/styles/components.css:L683` (`calc(100vw - var(--s-6))`), `src/styles/features.css:L519` (same pattern for the chat panel) | **READ, proven by definition.** `100vw` includes the scrollbar gutter; `100%` does not. Can push a fixed element past the right edge by 15–17 px on Windows/Linux | major | pending | READ |
| T-04 | Services dropdown is wider than the smallest supported viewport | 320 px width | Open the header menu at 320 px | `src/styles/components.css:L255` (`min-width: 320px`) plus padding and border | **READ, proven by definition.** 320 px + padding > 320 px viewport. Needs a `min()`/`calc` clamp | major | pending | READ |
| T-05 | Hover-dependent affordances on touch tablets | iPad / Surface in touch mode | Touch a card or the hand-cursor target | `src/styles/features.css` uses `@media (hover: none), (pointer: coarse)` once, but hover styles are defined unconditionally elsewhere | **UNCONFIRMED scale.** The capability query exists; whether every hover-only affordance is duplicated for touch is not yet enumerated | minor | pending | READ |
| T-06 | No breakpoint coverage between 721 and 1023 px | Any tablet width | Resize across 720→1024 | Breakpoints present: 520, 600, 640, 900, 940, 1080 (`components.css`, `features.css`) | **READ, proven.** The layout jumps from the phone rules (<640) to desktop rules at 900 without an intermediate tablet composition | minor | pending | READ |

## A — article pages

| ID | Symptom | Where seen | Reproduction | Evidence | Root cause | Severity | Fix commit | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-01 | "The element in every article" is poor — **identity not yet confirmed** | Owner report | Open any article | Three candidates on all ten articles: **A** `pages/insights/[slug].astro:L96-102` — glass panel "Planning something similar?" + one CTA, **identical wording on every article**; **B** `:L105-121` "Keep reading" related grid; **C** `:L71-75` top concept figure | **UNCONFIRMED identity.** A screenshot or the block's heading text settles it. No element named "how it runs" exists anywhere in `src/` (grep: 0 hits) | major | pending | READ |
| A-02 | Verbatim duplicate CTA block across ten articles | All articles | Compare the closing block of any two articles | `pages/insights/[slug].astro:L96-102` | **READ.** One template, no per-article variation — duplicate content at scale. If this is A-01, the fix is per-article "key decisions" content or removal | major | pending | READ |
| A-03 | No reading progress, no in-page contents, no article-level related links beyond the service | All articles | Read a long article | `[slug].astro` contains no progress element, no TOC, no `updated` display | **READ, feature gap** (revamp §5.2 asks for these) | minor | pending | READ |

## G — Design Gallery

| ID | Symptom | Where seen | Reproduction | Evidence | Root cause | Severity | Fix commit | Verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G-01 | The same nine items appear twice, carousel then static grid | `/projects/` | Scroll the page | `pages/projects.astro:L78-106` (carousel) vs `L108-123` (grid) | **READ.** Deliberate Tier-0 fallback, but nothing hides the grid for capable clients — the same duplication as D-03 on the home page | major | pending | READ |
| G-02 | No previous/next inside the viewer | `/projects/` | Open an image, try to advance without closing | `scripts/gallery.ts:L14-34` — the dialog has close, image, caption, service link only | **READ, proven.** Reaching image 5 of 9 means closing and re-finding it. Violates Jakob (expected convention) and costs the user four interactions | blocker | pending | READ |
| G-03 | Images are rendered at a fixed 1920×1280 | `/projects/` | Open the viewer on a 1440-wide screen | `scripts/gallery.ts:L26` (`width="1920" height="1280"`), sources are 768 px wide (`images.json`) | **READ, proven.** Up to 2.5× upscaling on a desktop retina screen. No `srcset` in the viewer | major | pending | READ |
| G-04 | No zoom at all | `/projects/` | Try pinch, wheel, double-tap | `scripts/gallery.ts` has no wheel/pinch/gesture handling | **READ, feature gap** (revamp §6.2). Honest limit: the 768 px sources cap useful zoom at about 1.5–3×, so the viewer must cap per image rather than fake detail | major | pending | READ |
| G-05 | No position indicator ("Image n of 9") | `/projects/` | Open the viewer | `gallery.ts` builds no counter; carousel shows dots only (`projects.astro:L95-97`) | **READ.** Goal-gradient absent in the viewer; nine dots do not tell you where you are | major | pending | READ |
| G-06 | Carousel captions are serial numbers, not descriptions | `/projects/` | Look at a carousel item | `projects.astro:L88` → "Concept 01" | **READ.** The descriptive caption exists in `gallery.ts` data but is only shown inside the viewer | minor | pending | READ |

## D — carried from the previous rounds (still open)

| ID | Symptom | Evidence | Root cause | Severity | Fix commit | Verified |
| --- | --- | --- | --- | --- | --- | --- |
| D-01 | Motif labels inside link names | `pages/index.astro:L151-159` (`Athena's owl`, `Helios' sun-disc` inside the card link) | READ | minor | pending | READ |
| D-02 | Zero-G chips show one word ("False", "Wooden") | `pages/index.astro:L279` (`s.title.split(' ')[0]`) | READ | minor | pending | READ |
| D-03 | Ten services presented twice on the home page | `index.astro:L100-145` (spiral) vs `L175-187` (grid); fallback list `L145-165` hidden at Tier 2 | READ | blocker | pending | READ |
| D-04 | Copy beyond the deck | `index.astro:L74,L79,L231-235`; `process.astro:L23,L43` | READ | minor | pending | READ |
| D-05 | Preview form cannot deliver | implemented; `form.ts` preview branch, `contact.astro` notice | — | minor | pending | NOT RUN (browser) |
| D-06 | Background/motion inconsistency | Single renderer (`webgl/scene.ts:L91,L149`), but four independent rAF loops (`zerog.ts:L213-221`, `cursor.ts:L63-75`, `gallery.ts:L168-172`, `scene.ts`) | **UNCONFIRMED cause** — needs console + device observation | major | pending | READ |
| D-07 | Chatbot weak on follow-ups, typos, Hinglish | `chat.ts` keeps no last-topic state; `lib/chatbot-matcher.ts` 408 lines, no eval set | **READ** for the missing memory; accuracy unmeasured | major | pending | NOT RUN |
| D-08 | Layout problems on some platforms | overlaps T-01/T-03; device list still unknown | UNCONFIRMED | major | pending | NOT RUN |
| D-09 | 404 canonical points at `/404/` | contract C05 | READ | minor | pending | RAN |
| D-10 | Gallery captions injected by JS, so the served HTML has no visible "Illustrative concept visual" per item | contract C09 | READ | minor | pending | RAN |

## Fixed before this register (kept for history)

| ID | Was | Commit |
| --- | --- | --- |
| V1 | Reduce-effects selector matched `<html>`; any click toggled the tier | `7bafc69` |
| V2 | Consent banner and Zero-G panel lost `translate` to the minifier; half off-screen | `f5ee450` |
| V6 | `--f--1` = 9.9px across 32 rules, including field errors | `f5ee450` |
| D-CHAT | `data-chat` on `<html>` collided with the widget container's own attribute | `c969f40` |
| S-01 | Sitemap carried changefreq/priority, one build-stamp lastmod, and a noindex header in production | `fd9414a` |

---

## How each UNCONFIRMED row gets closed

| ID | Measurement | Command | Pass threshold |
| --- | --- | --- | --- |
| T-01, T-03, T-04, T-05, T-06, D-08 | width sweep across 320–1440 and named devices | `npm run sweep` (after `npx playwright install chromium`) | zero `horizontal-scroll`, `overflow`, `clipped-text`, `fixed-overlap` records |
| T-01 (spiral specifically) | `spiral-taller-than-viewport` records | same | zero |
| A-01 | a screenshot of one article page | owner | identity confirmed in one line |
| D-06 | console output plus a phone recording of the spiral and a route change | owner | cause named |
| D-07 | 250-utterance evaluation harness | to be written in R3 of the chatbot work | top-1 ≥ 90% on held-out |

---

## R2 ledger — what the revamp has since fixed

Commits on `main`: `7fe3348` (responsive), `88de42a` (gallery), `8d42eff`
(articles), `23051ad` (gates). `npm run verify` exit 0, contract 22/22 clean.

| ID | State | Evidence |
| --- | --- | --- |
| T-01 | fixed (code) | one pin owner: `.spiral` 320vh spacer and `.spiral__pin` sticky removed; ScrollTrigger pins alone. Spiral *rebuild on resize* is still owed — see below |
| T-02 | fixed | `min-width: 0` on `.grid`, `.footer__grid`, `.page-hero__grid`, `.split`, `.rail` children |
| T-03 | fixed | consent banner and chat panel sized `min(…, calc(100% - var(--s-6/8)))`; guard A3 passes |
| T-04 | fixed | dropdown `min-width: min(320px, calc(100vw - var(--s-6)))` |
| T-05 | open | minor; fixed target sizing on the carousel arrows only |
| T-06 | fixed | new `@media (min-width: 721px) and (max-width: 1023px)` band in `features.css` |
| G-01 | fixed | static collage grid hidden at tiers 1–2, still in the DOM |
| G-02 | fixed | prev/next with wrap-around |
| G-03 | fixed | 480/768 srcset + `sizes`; the nine `-480.jpg` files exist on disk |
| G-04 | fixed | zoom to `naturalWidth/clientWidth`, ≤3×, pointer pan |
| G-05 | fixed | "Image n of 9" in a live region |
| G-06 | fixed | captions name the image and label it "Illustrative concept visual" |
| A-01 | fixed | identical closing panel replaced by a per-article decisions block |
| A-02 | fixed | 10/10 articles render distinct blocks (hash of served HTML) |
| A-03 | fixed | reading-progress bar + drop cap |
| D-09 | fixed | 404 emits no canonical; C05 exempts it explicitly |
| D-10 | fixed | label text server-rendered; the baseline allowlist is now empty |
| D-03 | mitigated | the second run of the ten summaries is gone: the grid is now a title index (`.service-index`) that the spiral's "skip to list view" still targets. Full removal is the owner's call |
| D-06, D-07, D-08 | open | need a device/console/recording |

Still owed for T-01: a `gsap.matchMedia` rebuild and `ScrollTrigger.refresh()`
after fonts and images settle, so rotation does not leave a stale pin.

---

## R3 — visual regressions from the owner's screenshots (2026-12-13)

Four screenshots at 1512 px and 1568 px wide, reduced-effects tier
(`data-tier="0"`). Each row is a defect the gates could not see, with the fix.

| ID | What the screenshot shows | Cause in source | Fix | Severity |
| --- | --- | --- | --- | --- |
| V-01 | Header's right-hand button cut in half at 1512 px | brand ~224 + nav ~785 + two buttons ~434 + gaps ~72 = ~1515 px needed, against 1432 px of container: nothing in the header could shrink, and the ghost CTA only disappeared below 1080 px | nav padding is fluid `clamp(8px, .65vw, 16px)`; ghost CTA hidden below 1600 px viewport; drawer nav below 1320 px instead of 1080 px | blocker |
| V-02 | "SERVICES" lifted above the nav row, its caret left behind below it | the caret `<svg>` had no `flex: none` and the link was inline, so the label and the caret broke onto two lines and the flex row centred the taller box | `.nav__link` is `inline-flex` with `white-space: nowrap` and a 5 px gap; inline `margin-left` removed from the markup | major |
| V-03 | Gallery card 21/9 with ~300 px of empty card under the images and a raw OS scrollbar inside the border | reduced tier makes the track `position: static`, but the viewport kept `aspect-ratio: 21 / 9` from the JS-track design | tier-0 viewport is `aspect-ratio: auto` with `padding-block`, a themed 6 px scrollbar, `overscroll-behavior-x: contain` and snap | blocker |
| V-04 | Captions clipped mid-word ("Illustrative concept visu…") | `.gallery__cap` was one unwrapped line wider than the card | `max-width: calc(100% - var(--s-6))`, `line-height: 1.35` | minor |
| V-05 | Last carousel dots hidden under the floating chat button | hint row had no clearance from the fixed FAB | hint row wraps and reserves `clamp(0px, 5vw, 76px)` at its end | minor |
| V-06 | ~140 px of nothing between the header and the breadcrumb | page-hero top padding was `header-h + clamp(3rem, 8vw, 7rem)` | `header-h + clamp(1.75rem, 4.5vw, 4.5rem)` | minor |

Verification: `npm run verify` exit 0 (contract 22/22, 0 errors). The four new
conditions (`nav-multiline`, `header-clipped`, `gallery-letterbox`, plus the
existing `overflow`/`clipped-text`) are now measured by
`scripts/width-sweep.mjs` — **the sweep itself is NOT RUN here** (no Chromium
binary in this workspace), so V-01 and V-03 are fixed by construction and gated
by code, not yet re-photographed.
