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
