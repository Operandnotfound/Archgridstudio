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
