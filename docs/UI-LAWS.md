# UI-LAWS — the nine principles, and where each one lives

Checked against the built site, not asserted. Every row names the file that
implements it and the way it can be falsified.

| Law | What it means here | Where it lives | How it fails |
| --- | --- | --- | --- |
| **Jakob's** | Visitors already know a studio site: logo left, seven links, one CTA, breadcrumbs, a footer with contact. Nothing invented. | `Header.astro`, `Breadcrumbs.astro`, `Footer.astro`; the same `.btn` vocabulary on every page | a control that behaves differently on one page |
| **Hick's** | Few decisions at a time. One primary CTA per view; the header carries one button below 1600px; the page hero offers a primary and at most one secondary; the closing band offers one. | `index.astro` hero, `ClosingBand.astro`, `components.css` header budgets | a view with two competing gold buttons |
| **Fitts's** | Targets are hit, not aimed at: `--h-sm: 44px` is the smallest button, gallery arrows are 44–52px, dots sit in a padded row, the sticky CTA is a full-width bar on small screens. | `tokens.css:155-157`, `.lightbox__nav`, `.gallery__hint`, `.sticky-cta` | `npm run sweep` (`small-cta`) |
| **Von Restorff** | Exactly one accent. Gold marks the thing to do (primary CTA, active nav underline, section rules); everything else is stone and warm white. | `tokens.css` gold scale; `.btn--primary`; `.nav__link::after` | two equal-weight accents in one viewport |
| **Doherty** | Respond within 100ms or look dead. Hover and press states are 90–160ms, buttons show `:active` travel, form submit switches to `.is-loading`, chat shows a typing indicator, reveals fire before the element is centred. | `.btn:active`, `.card:hover`, `.is-loading`, `chat.ts`, `motion.ts` (IntersectionObserver, −12% margin) | a control with no visual change on press |
| **Miller's** | Chunk, don't list. Ten services live in three named groups; the eight-step process reads as two halves of four; articles carry a contents list; the gallery reports "Image n of 9". | `Header.astro` (`SERVICE_GROUPS`), `process.astro`, `insights/[slug].astro`, `gallery.ts` | a flat list longer than about seven items |
| **Goal gradient** | Show progress so the end pulls. Reading-progress bar on articles, station counter on the spiral, step numbers on the process timeline, dot strip in the gallery. | `site.ts` (`initReadingProgress`), `spiral.ts`, `process.astro`, `gallery.ts` | a long page with no position feedback |
| **Aesthetic–usability** | Care reads as competence. Editorial serif over warm black, one alignment grid, balanced headings (`text-wrap: balance`), hover-zoom on figures, 700ms easing, no layout shift on hover. | `tokens.css`, `base.css` type rhythm, `features.css` hover life | a hover that moves the layout |
| **Peak–end** | The last screen is designed, not left over. Every top-level page ends on the closing band: one line, one action, a warm gold field — then the footer. | `ClosingBand.astro`, used on home, about, services, process, insights | a page that ends in a bare list or an orphan paragraph |

## Cross-reference: what was taken from the references

Three galleries were read on 2026-12-13 (`collectui.com`, `motionsites.ai`,
`inspora.design`). They are catalogues of other people's work, so the useful
signal is the *pattern frequency*, not any single design.

**Adopted**
- **Grouped dropdown panels with small-caps group labels** (collectui: navigation and menu categories). Ten links became three labelled groups — the single biggest Hick/Miller win on the site.
- **One closing band with an oversized serif line and one action** (motionsites' landing pages, inspora's portfolio entries). Premium sites end loudly; ours ended in a paragraph and a footer.
- **Restrained hover life** (inspora: hover interaction category): figure zoom at 1.04 over 700ms, no shadow thrash, no layout movement.
- **Editorial type balance**: `text-wrap: balance` on headings, `pretty` on body copy — cheap, visible, and consistent with the type-driven references.

**Rejected, deliberately**
- Full-bleed 3D/WebGL scenes and scroll-jacked heroes: the owner's complaint is layout reliability at tablet widths, and motion is already switchable. Adding a scroll-jack would fight the spiral that now owns exactly one pin.
- Liquid-glass panels: contrast risk against the gold-on-black system, and the a11y gate treats translucent surfaces as a hazard.
- Card grids with four different hover behaviours: Jacob's law argues for one.

## Verification

- `npm run verify` — contract 22/22, spec 40/40, axe 0, duplicate paragraphs 0.
- `npm run sweep` — per-width measurements (`small-cta`, `overflow`, `nav-multiline`, `header-clipped`, `gallery-letterbox`). **NOT RUN here**: no Chromium binary in this workspace.
- By hand: resize from 320 to 1600, tab through the header menu (Escape closes, focus returns), and check that only one gold button exists per view.
