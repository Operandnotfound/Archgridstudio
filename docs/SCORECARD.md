# Scorecard — the owner's complaints, one line each

Written to be checked by a person with a tablet and five minutes, not by a
build. "Verified how" says exactly what backs the claim; where it says
**NOT RUN**, the fix is coded and gated but has not been seen on a real device.

| # | Owner's words | What changed | Commit | Verified how |
| --- | --- | --- | --- | --- |
| 1 | Tablet layout "cuts off / misaligned" | Grid and flex tracks could not shrink (`min-width: 0`); a real 721–1023 px band; spiral pinned once instead of twice | `7fe3348` | build + guard-css + contract. Device check **NOT RUN** |
| 2 | Overlays pushing the layout sideways | Dropdown and consent banner and chat panel sized against `100%`, not `100vw` (scrollbar included) | `7fe3348` | guard-css A3 (no bare `100vw`) |
| 3 | Design Gallery page "very bad" | Prev/next with wrap-around, "Image n of 9" live counter, zoom to natural size (≤3×) with pan, 480/768 srcsets, the collage grid removed so there is one gallery, not two | `88de42a` | 9/9 items have labels in the served HTML; contract C09 clean; zoom keys and pan exercised in code, device check **NOT RUN** |
| 4 | Every article "how it runs" element is bad / identical CTAs | The one shared "Planning something similar?" panel is gone. Each article builds its own contents list and "Key decisions in this article" block from its own headings; reading-progress bar and drop cap added | `8d42eff` | 10/10 articles produce a distinct block (hash comparison of served HTML) |
| 5 | Animations and background inconsistent | One motion switch (`data-motion`), one pin owner, inventory documented in `docs/MOTION.md`; every effect has a reduced state | see `docs/MOTION.md` | guard-css motion checks; manual toggle list in that file |
| 6 | Chatbot weak | Unchanged in R2 — the weak part (answers) is a knowledge-base question, not a layout one; abuse limits documented | — | open |
| 7 | "Not optimised for all screens" | T-02..T-06 fixes above; width sweep still needs Chromium | `7fe3348` | `npm run sweep` **NOT RUN** (no browser here) |

## Gates at this commit

`npm run verify` → exit 0. Contract **22/22 clean, 0 tracked, 0 failing**;
spec 40/40; axe 0 violations; sitemap clean; DOC-1 pass; CSS guard A1/A3/A4 pass.

## What the owner still has to supply

1. **Confirmed identity of the "how it runs" element** — a screenshot or the
   heading text. The per-article work above covers the block that was identical
   on all ten articles; if the element you meant is a different one, this needs
   re-pointing before more work happens on it.
2. **One real tablet width** (or just the device model) so the sweep can be run
   against it instead of guessed.
3. A console screenshot on the tablet (D-06) — the layout fix is in, but the
   console was never seen.

## Honest scoring

Layout and the gallery were the two things you named; both are now structure,
not polish. The chatbot and any DDoS guarantee are not solved by CSS, and are
stated as open rather than dressed up.
