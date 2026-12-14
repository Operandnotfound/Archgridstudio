# MOTION — inventory, flags and how to check it

Motion in this site answers to one switch with three states, stored in
`localStorage['archgrid:reduce-effects']` and reflected on `<html>`:

| state | `<html>` attributes | what runs |
| --- | --- | --- |
| default | `data-tier="2"` (WebGL ok) / `"1"`, `data-motion="full"` | reveals, thread, laurels, wipe transitions, spiral, cursor, Zero-G |
| reduced effects | `data-tier="0"`, `data-motion="reduced"`, `data-reduce-effects="true"` | nothing that moves on scroll; content appears in place |
| OS reduced motion | `data-motion="reduced"` | same as above for motion, WebGL still allowed at tier 1 |

`initEffectsToggle()` (`src/scripts/motion.ts:110`) is the only writer of these
flags. Anything new must read `dataset.motion` — never
`matchMedia('(prefers-reduced-motion: reduce)')` directly, which is how the
earlier "reduce effects" bug (selector matching `<html>`) got in.

## Element inventory

| element | file | trigger | reduced behaviour |
| --- | --- | --- | --- |
| scroll reveal (`.reveal`) | `motion.ts:8` | IntersectionObserver, −12% root margin, 0.08 threshold | everything is `is-visible` on load |
| Ariadne thread | `motion.ts:31` | scroll progress | line drawn once, static |
| laurel growth | `motion.ts:56` | in view | no growth, final state |
| gold wipe page transition | `motion.ts:86` | same-origin link click, 380 ms | skipped; navigation is instant |
| Action Spiral | `spiral.ts` | GSAP `ScrollTrigger`, pin owned by the trigger | no pin, no scrub; section reads as a normal block |
| gold cursor | `cursor.ts:31` | pointer move | never initialised |
| Zero-G panel | `zerog.ts`, `gallery.ts` | hover/pointer | static |
| gallery zoom/pan | `gallery.ts` | wheel, keys, dblclick, drag | same, but no smoothing; zoom is discrete |
| reading progress | `site.ts` `initReadingProgress` | scroll, rAF-throttled | unchanged (2 px bar, no easing) |
| lightbox/carousel | `gallery.ts` | drag, keys, buttons | autoplay-free either way; no motion dependency |

## Rules that keep it consistent

1. One pin owner per element. T-01 was two owners (a sticky CSS fallback plus
   ScrollTrigger). CSS no longer sets `position: sticky` on `.spiral__pin`.
2. Any ScrollTrigger that depends on measured layout must be rebuilt on resize
   and after fonts/images settle — see `spiral.ts` (rebuild task, R2 remainder).
3. Durations live in CSS custom properties (`--d-*`) or one JS constant per
   module; no inline magic numbers in markup.
4. New motion must have a reduced state, or the guard in `scripts/guard-css.mjs`
   (A-family checks) fails the build.

## How to verify by hand

- Toggle "Reduce effects" in the footer: no scroll-linked movement, page still
  fully readable, `<html data-motion="reduced">`.
- OS-level "Reduce motion": same, on reload.
- 400 px and 900 px wide: the spiral does not leave a 320vh gap (T-01).
- Keyboard only: the gallery zoom keys (`+ - 0`) and arrows work without a
  pointer, and the counter announces "Image n of 9".

---

## Interaction pass (2026-12-14) — after `emilkowalski/skills`

Reviewed against the `animate` and `animation-performance` skills: animate
`transform`/`opacity` by default, never `transition: all`, name the cause before
changing code, and treat `will-change` as a last step rather than a first.

### Timing scale

| Token | Value | Used for |
| --- | --- | --- |
| `--d-press` | 90ms | `:active` on buttons and cards — must land before the eye checks |
| `--d-hover` | 140ms | hover and state changes: near-imperceptible, not a show |
| `--d-fast` | 200ms | small overlays, tooltips |
| `--d-base` | 400ms | panels and drawers, where travel is the point |
| `--d-slow` / `--d-linger` | 800ms / 1200ms | ambient ornament only |

Before this pass every hover ran on `--d-fast` (200ms) or `--d-base` (400ms);
a 400ms hover is the "sluggish dropdown" failure the skill names. `--ease-out`
is now `cubic-bezier(0.23, 1, 0.32, 1)`, the strong UI curve, and every timing
token collapses to 1ms under reduced motion.

### What changed, and why

| Finding | Fix |
| --- | --- |
| `.chip` used `transition: all` | explicit `border-color / background-color / color / box-shadow` |
| `.btn` carried a permanent `will-change: transform` | removed — twenty buttons each promoted to their own layer is memory spent while the pointer is elsewhere |
| `.gallery__track` carried a permanent `will-change` | set on `pointerdown`, cleared when the rAF loop goes idle, so the full-width strip is only a layer while it is actually moving |
| Reading progress animated `width` | `transform: scaleX(var(--reading))` — a width change re-lays-out the bar every frame, a transform is composited |
| Spiral progress animated `width` | same, `scaleX(var(--p))` with `--p` as a 0–1 fraction |
| Hover timing | `--d-hover` / `--d-press` on buttons, cards, nav links, gallery items, social links |

### Enforced, not just fixed

`guard-css` gained **A5**: a stylesheet fails if any rule uses `transition: all`
or names a layout property (`width`, `height`, `top`, `left`, `margin`, `padding`,
`inset`, `border-width`) inside a transition. The check was verified to be
non-vacuous — two injected violations were caught and reported with file and
line, then removed.

```
A5  PASS  no `transition: all`, no layout properties in a transition 0 violation(s)
```

### Deliberately kept

- **`box-shadow` still transitions on cards and buttons.** It repaints the
  element each frame, which the performance skill flags. The alternative
  (`filter: drop-shadow`) measures worse on Safari, and an opacity-crossfaded
  shadow pseudo-element is a visual change I cannot verify without a browser.
  Recorded as a known trade-off rather than silently "optimised".
- **The gold wipe stays a CSS animation** (620ms) — predetermined motion that
  must survive a busy main thread, which is exactly what CSS animation is for.
- **The custom cursor keeps `will-change`** permanently: one element, always
  moving while the pointer is on the page.

### Still needs a device

Frame timing on a mid-range phone is unmeasured. `npm run sweep` needs Chromium,
which this workspace does not have, so the honest statement is: the properties
are right and the gate enforces them; the frame rate is unconfirmed.

## Design Gallery rebuild (2026-12-14) — four movements, no physics

The old infinite carousel is gone. It moved a track with hand-written pointer
maths, inertia and wheel handling, and it had three failure modes the owner hit
in one afternoon: in the reduced tier it collapsed to a tall empty box with a
stranded focus ring, in the middle it could refuse to scroll at all, and the
"all concept visuals" grid that should have carried the page was `display:none`
for every visitor with WebGL — a heading over an empty section.

The replacement is four blocks, each with one job and one technique:

| Movement | Effect | Technique | Falls back to |
| --- | --- | --- | --- |
| Drop | three plates fall in and settle | `transform` + `opacity`, staggered by `--i` | shown immediately |
| Wall | portfolio zoom, dimmed siblings, gold sweep | `scale()` on the picture, `opacity` on the sibling, one translated gradient | static grid, no dimming |
| Strip | infinite two-row loop behind a lifting curtain | CSS `animation` on `translateX` over a row cloned exactly once | native horizontal scroller |
| Slices | vertical blades lift off two detail studies | `translateY` per blade, `--k` stagger, picture settles from `scale(1.06)` | picture shown, no blades |

**Why CSS owns the strip.** A marquee is predetermined motion: it must keep
running while the main thread is busy, and it must be pausable. A CSS animation
does both and cannot leak an rAF loop. The lap duration is *derived*, not fixed —
`lapSeconds(halfWidth)` in `src/lib/marquee.ts`, tested in
`tests/unit/marquee.test.mjs` — because a fixed duration makes a wide row sprint
and a narrow row crawl. Measured on the nine-study row: 3114px half-track →
**82s** per lap at 38px/s.

**Why the duplication is measured, not assumed.** `translateX(-50%)` is only
seamless if the row is exactly two identical halves, and the glow only starts
when the clone exists: `data-loop="true"` is written *after* cloning, and the
animation is declared on that attribute. An un-cloned row never animates.

**Why lazy loading was a bug here, not an optimisation.** The strip's pictures
sit in a horizontally transformed row. Chromium's lazy-loading heuristic never
sees them enter the viewport, so eighteen frames stayed blank — the strip read as
an empty black band. They are authored `loading="eager"` (same nine cached files
as the wall), and `Figure` gained an explicit `loading` prop rather than
overloading `priority`.

**The safety property.** Every hiding rule is written as
`html.js[data-motion='full'] …` so the *absence* of JavaScript, motion or a
working observer leaves the pictures visible. `initGalleryReveals` also runs a
backstop sweep every 1.5s that reveals whatever is *on screen* and still
unrevealed — a picture that arrives without its transition beats a picture that
never arrives. (The first version of that backstop revealed the whole page after
five seconds, which quietly opened every curtain long before the reader reached
it.)

### Verified in a real browser this time

A sandboxed headless Chromium became available (npm `@sparticuz/chromium`, its
AL2023 library bundle unpacked onto `LD_LIBRARY_PATH`), so the gallery and the
spiral were measured rather than reasoned about:

- strip: 18 cells, `data-loop="true"`, `--gal-dur: 82s`, mask computed, 0 page errors
- reduced tier: `data-mode="static"`, 9 cells, `overflow-x: auto`, scrolls (491px after a 400px nudge)
- reveals: 5/5 `[data-reveal]` reach `.is-in`; curtain and blades end at `translateY(-101%)`
- images: 0 unloaded after one scroll pass (was 18 strip frames before the eager fix)
- lightbox: click opens, Escape closes, Enter opens from the keyboard, focus returns to the opener
- layout: no horizontal overflow on `/`, `/projects/`, `/about/`, `/services/` at 320–1920px
- spiral: pins for 7200px of scroll, one station visible at a time, index 0 → 9, then unpins

---

## Home page (2026-12-13) — six movements, ten laws, no new machinery

The home page was rebuilt section by section on the components the gallery
rebuild had already tested. No new observer, no new scroll library, no new
geometry code: `Figure`, `[data-reveal]` + `.is-in`, the marquee from
`src/scripts/gallery.ts`, and the blade curtain.

| Movement | Where it is | Technique | Reduced motion / no JS |
| --- | --- | --- | --- |
| Hero drop | `/` hero | `hero-settle` on five text blocks (70ms stagger) and `hero-plate-drop` on the plate | everything in place |
| Sliced layers | `/` hero plate | three banded slabs leave in sequence (`--k` stagger, `translateX` only) | slabs are `display:none` |
| Gradient sweep | hero plate on arrival, service rows on hover, gallery plate on hover, process thread | one translated `linear-gradient` pseudo-element per target | sweep hidden; the row still tints |
| Portfolio zoom | gallery plate, wall tiles | `scale(1.04)` on the picture inside a fixed window | picture static |
| Curtain lift | gallery plate (5 blades), closing card (7 blades) | `translateY` per blade, `--k` stagger | blades never armed |
| Infinite gallery | gallery strip | row cloned exactly once, `--gal-dur` from `lapSeconds()` | native horizontal scroller |

### The ten laws, and the decision each one made

| Law | Decision on `/` |
| --- | --- |
| Jakob | Nav, buttons, breadcrumbs, figure labels and the lightbox behave exactly as they do on every other page. The home page invents no new control. |
| Hick | Ten services are offered as three named clusters of three (plus envelope systems), not as one list of ten. Nine studies appear as one featured plate and one strip, not as a grid of nine choices. |
| Fitts | Every service row is the target, not the word (`::after` stretched inside a `position:relative` row, 61px tall at 1440). Buttons are 44px+. The gallery plate is one large target across its full width. |
| Von Restorff | One 21:9 plate carries the gallery teaser; the strip is small and rhythmic by contrast. One gold primary button per section. |
| Doherty | Hover feedback resolves in 180–240ms (row sweep, plate zoom). The page never asks the reader to wait for a response to their input; the longest reveal is the 1.15s curtain, which is a *reward*, not a gate. |
| Miller | Three clusters × three services, nine studies, four messages in the hero meta line. |
| Goal-gradient | The Ariadne thread draws as the eight steps pass, and the spiral announces "Station n of 10" with a progress ring — both start empty and fill with progress. |
| Aesthetic-usability | The hero now fits one screen at 900–1080px heights (it used to push its proof line and part of both CTAs below the fold), the plate is flush with its hairline, and every cropped figure shows the crop it was designed for. |
| Peak–end | A drop-and-slice hero at the start; the page closes on the same curtain metaphor the gallery uses, on the enquiry card. |

### What changed in shared code (and why it is safe)

- **`src/lib/studies.ts`** — the nine concept studies are now described once.
  `projects.astro` and `index.astro` both read it, so a caption or service link
  cannot drift between the two pages. Seven unit tests (`tests/unit/studies.test.mjs`)
  cover the manifest lookup, the three-format srcsets, the intrinsic-ratio
  height, and that the disclosure label appears exactly once per study.
- **`.ratio-4-5` and `.ratio-21-9`** — `<Figure ratio>` advertised both, and the
  stylesheet had neither, so a "21:9" figure silently rendered at the source
  image's ratio. Both now exist; `/thank-you/` gained its intended banner too.
- **`.figure picture { height: 100% }`** — the CSS reset gives `<picture>`
  `height:auto`, so `height:100%` on the image resolved against an indefinite
  box and every cropped figure fell back to its source ratio. One rule, whole
  site: crops now crop.
- **Hero sizing** — the title is `clamp(f-6, min(7.4vw, 9.2svh), f-8)` and the
  plate is capped at `min(74svh, 740px)`. Width alone gave a 106px title on a
  1440×900 laptop, which is what pushed the fold through the CTAs.
- **Service rows** — the original `.service-index` styles were reintroduced when
  the section was rebuilt (the first pass lost them and shipped plain underlined
  links), plus the stretched-link target above.
- **Reveal backstop** — see the gallery section: a 1.5s in-view sweep replaced
  the "reveal everything after five seconds" timer.

### Verified in a real browser

Same rig as the gallery round: `@sparticuz/chromium` on a local static server.

- hero: `hero-settle` + `hero-plate-drop` running, three slabs leaving with a
  `--k` stagger, reduced motion leaves the slabs `display:none`, 0 page errors
- fold: at 1440×900, 1366×768, 1280×800, 1024×768 and 1920×1080 the proof line
  and both CTAs sit inside the viewport (previously 27–129px below it)
- gallery: 18 strip cells, `data-loop="true"`, `--gal-dur: 82s`, marquee transform
  advancing, plate at 21:9 (1341×576), label and caption no longer overlap
- curtain: 5 blades on the plate, 7 on the closing card, all ending at
  `translateY(-101%)`; reduced tier never arms them
- service rows: whole row hit-tests to its link, the section heading does not
- width sweep 320–1600px: no horizontal scroll on `/`, `/projects/`, `/about/`,
  `/insights/`, `/services/interior-design-and-execution/`, `/thank-you/`
- gates: `guard:css` A1–A5, `guard:selectors`, baseline C01–C21, spec, duplicates,
  keywords, axe 0 violations on 33 pages, budgets 11.7KB JS / 15.1KB CSS / 54.5KB hero
