# UX_LAWS.md — how each law is implemented, and how to check it

Every claim below is either **checkable in the repository** (file + selector) or
**measurable in a browser** (the step is written out). Where a number is quoted, it
came from a script in this repo or is a token in `src/styles/tokens.css` — not an
estimate.

Precedence used whenever rules conflict:
**security/legal → accessibility → these laws → performance budgets → visual effects.**
Effects always yield.

---

## 1. Jakob's law — work like other sites

| Applied | Where | Check |
| --- | --- | --- |
| Logo top-left, links to `/` | `components/Header.astro` | Tab from the skip link lands on the logo → Home |
| Primary nav in the header, 7 items | `Header.astro` + `src/config/site.config.ts` | Count the top-level links: Home, About, Services, Projects, Process, Insights, Contact |
| Conventional mobile menu button | `[data-nav-toggle]` | 390 px viewport: menu opens, focus traps, Esc closes and returns focus |
| Footer carries the legal links | `components/Footer.astro` | Privacy, Terms, Cookie Policy, Disclaimer present on every page |
| Native scroll everywhere | `src/scripts/spiral.ts` uses ScrollTrigger on the window | No wheel listeners, no scroll-jacking: `grep -r "wheel" src/scripts` returns only the gallery's horizontal drag |
| Links look like links, buttons look like buttons | `styles/components.css` | Gold underline on prose links; `<a>` never styled as a bare div |
| Cursor change is additive | `scripts/cursor.ts` | The system cursor is never hidden; the hand is drawn beside it |
| Cursor reinforces the familiar affordance | `cursor.ts` states `point`/`grab`/`grabbing`/`push`/`write`/`wave` | `grab` only where dragging already works, `write` only over a real field (quill + ink flourish), `wave` only over the assistant launcher; every animation is disabled under reduced motion, leaving the static shape |

## 2. Hick's law — fewer choices, faster decisions

| Constraint | Implementation | Check |
| --- | --- | --- |
| Exactly 7 nav items | `Header.astro` | `grep -c "nav__link"` against the built header |
| Max 2 hero CTAs | `pages/index.astro` hero | Primary “Discuss Your Project”, secondary “Explore Our Work” |
| ≤ 4 options at any decision point | Project type = 4 chips; budget = 4 ranges + “prefer not to say”; callback = 3 + any | Form markup |
| Chatbot chips ≤ 4 | `scripts/chat.ts` renders at most 4; KB `fallback.chips` has 3 | Ask an unknown question: three chips |
| Progressive disclosure | Enquiry form: 3 steps, one decision group each | “Step 1 of 3” visible on load with JS |
| Ten services never as a wall | Three labelled clusters (see Miller) | `/services/`, spiral, form picker |
| The assistant's answer leads somewhere | Every answer offers the form with `?topic=<intent>`; the form ticks the matching service and seeds an editable first line | Ask about epoxy, follow "Start an enquiry", land on `/contact/?topic=svc-epoxy` |

## 3. Fitts's law — big, close targets

| Constraint | Implementation | Check |
| --- | --- | --- |
| CTA heights 52–60 px | `--h-md: 52px`, `--h-lg: 60px`; `.btn--lg` | DevTools computed height |
| All targets ≥ 44 × 44 px | `--h-sm: 44px`, chips and nav toggles sized to it | e2e asserts focusability; visual check at 320 px |
| ≥ 8 px spacing between targets | `--s-2` (8 px) minimum gap in chip rows | `styles/features.css` `.chip` gap |
| Thumb-zone enquiry bar on mobile | `.sticky-cta` — appears after 520 px scroll, ≤ 900 px wide, hides when the consent banner or assistant is open, and at the page end | Scroll `/` on a phone-sized viewport |
| Chat launcher and sticky bar never overlap | `.sticky-cta { right: calc(var(--s-4) + 72px) }` | Both visible at once at 390 px |
| Magnetic hover ≤ ±6 px | `scripts/motion.ts` clamps the translate | Hover a CTA and measure the offset |
| Destructive actions kept apart | `admin/enquiry.php` puts delete/anonymise in a separate danger panel | Inspect the admin page |

## 4. Von Restorff — one distinct thing per viewport

One gold primary action per viewport; everything else is ghost/quiet. Verdigris is
reserved for hologram lines, gold flecks for emphasis moments. Check: each page has a
single `.btn--primary` above the fold (`grep` the built HTML per page).

## 5. Doherty threshold — feedback inside 400 ms

| Interaction | Feedback | Where |
| --- | --- | --- |
| Button press | `:active` translate + brightness, immediate | `components.css` `.btn:active` |
| Form submit | `is-loading` class applied before the fetch | `scripts/form.ts` |
| Step change | Instant hide/show + progress text | `scripts/form.ts` `paintSteps()` |
| Assistant answer | Typing indicator ≤ 250 ms, then a vetted string | `scripts/chat.ts` |
| Route change | View Transitions; gold wipe fallback; never blocks navigation | `scripts/motion.ts`, `.gold-wipe` |
| WebGL | Loads after first paint, never blocks input | `scripts/webgl-loader.ts` |

Cancellation of animations is handled by the two global durational tokens
(`--d-base: 400ms`, `--d-slow: 800ms`), both disabled under
`prefers-reduced-motion` and `[data-reduce-effects='true']`.

## 6. Miller's law — chunk information

| Grouping | Implementation |
| --- | --- |
| 10 services → 3 clusters: **Spaces** (interior design & execution, residential, commercial) · **Finishes and joinery** (false ceiling, tiles & flooring, epoxy, wall finishes, wooden & modular) · **Envelope and systems** (aluminium & glass, HVAC) | `clusters` in `src/data/services.ts`, used by `/services/`, the Action Spiral station labels and the form's service picker |
| Process → 8 steps in 2 groups of 4 | `/process/`: “Brief and design” (steps 01–04) and “Build and hand over” (05–08), each its own `<ol>`, one Ariadne thread across both |
| Long pages carry a contents list | `/process/`, service pages, articles with ≥ 6 sections |
| Paragraphs ≤ ~75 words | `scripts/lint.mjs` warns on long prose blocks |
| FAQs as accordions | `<details class="faq__item">` |

If a service is switched off (`offered: false`) its cluster count drops and an empty
cluster disappears entirely — no empty headings.

## 7. Goal-gradient — progress is visible

| Surface | Signal |
| --- | --- |
| Enquiry form | “Step 1 of 3”, three step dots with done/active states, endowed start (step 1 prefilled with nothing to decide beyond a name) |
| Process page | Gold Ariadne thread fills on `[data-thread]` as the two groups pass; step headings now sit under group headings (h2 → h3 → h4) |
| Action Spiral | `role="progressbar"` bar + circular ring (`--ring`) + “Station n of 10”, plus a “Skip to list view” anchor for anyone who does not want the sequence |
| Zero-G | Never gates content; the enquiry CTA is always reachable |

## 8. Aesthetic–usability effect

The Gilded Atelier look is applied through tokens only (`src/styles/tokens.css`), so
proportion, spacing and easing cannot drift page to page. Beauty never buys an
exception: every rule above is enforced independently of the visual layer.

### Contrast pairs (measured, not eyeballed)

From `node scripts/audit-html.mjs`, which fails the build if a pair drops below its
threshold:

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
| Verdigris `#4F7F73` on black — **decorative lines only** | 4.32:1 | 3:1 graphics ✔ |

## 9. Peak–end rule

| Moment | Design |
| --- | --- |
| Peak 1 | Hero dust hologram assembling on load (tier 2) |
| Peak 2 | Action Spiral's final station — the tenth service, full-bleed |
| End 1 | Thank-you page: gold-leaf bloom (12 leaves + core), “what happens next”, conversion fired only with analytics consent |
| End 2 | Footer sign-off with the brand line, calm, single-column on mobile |
| Errors | Gentle and recoverable: a failed submit keeps every value, shows a retry message, never clears the form |

---

## Effect combination matrix

Tested combinations — “tested” means checked in a real browser session during the
build; where that was impossible it says so.

| Combination | Behaviour | Status |
| --- | --- | --- |
| Hand cursor over the gallery | Cursor switches to grab/grabbing; the gallery's own drag still wins | [READ] — logic in `cursor.ts` checks `data-dragging` |
| Assistant panel over Zero-G | Sticky CTA hides while the panel is open; Zero-G physics keeps running (cheap) | [READ] `site.ts` MutationObserver |
| Hologram under glass panels | Glass uses backdrop-filter; the canvas sits behind `main` at z-index 0 | [READ] `tokens.css` z-index map |
| Spiral + global scroll + hand cursor | One ScrollTrigger, native scroll only; cursor is pointer-based | [READ] |
| Route transition + canvas | View transition snapshots the DOM; the canvas is re-initialised after navigation and disposed on `pagehide` | [READ] `webgl-loader.ts` |
| Reduced motion + spiral | Spiral returns before GSAP loads; station list renders vertically | [RAN] build output contains no gsap chunk for the reduced path |
| Reduce-effects + gallery | CSS fallback carousel, no WebGL textures | [READ] |
| No JS + form | All three steps visible, native POST, consent still required | [READ] markup; **NOT RUN** in a browser here |

## Capability tiers

| Tier | Trigger | What renders |
| --- | --- | --- |
| 0 | No JS, or `prefers-reduced-motion`, or “Reduce effects” | Static site, vertical service list, CSS fallbacks, native form POST |
| 1 | JS, no WebGL2 / low memory / Save-Data | CSS effects only: glass, gold rules, reveals, gallery fallback |
| 2 | WebGL2 + ≥ 4 GB device memory + no Save-Data + motion allowed | Full Three.js scene, dust hologram, Zero-G |

Selection happens in `scripts/webgl-loader.ts` before any Three.js import, and the
choice is written to `html[data-tier]` so CSS and tests can assert it.
