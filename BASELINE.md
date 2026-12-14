# BASELINE.md — the rollback book

The refinement programme starts from a locked, tagged baseline. Every phase adds
one line to the log below, so any phase can be undone on its own without
disturbing the others.

## The lock

| Item | Value |
| --- | --- |
| Tag | `baseline-v1` (annotated) |
| Commit | `8f033294578b642aa9c1ae129bf8aae9deff39d4` |
| Commit subject | `chore(preview): local Pages server redirects / to the project path` |
| Branch at lock | `arena/f91bbbc4-archgridstudio` |
| Merged equivalent | `main` @ `f854821` (PR #1, the live preview) |
| Reference build | `.baseline/dist-v1/` — 33 pages, 4.9 MB, git-ignored, read-only reference |
| Metrics | `baseline-metrics.json` — committed, so size changes are visible in diffs |
| **baseline-v2** | tag at `9261625` — revamp start (R0), reference build `.baseline/dist-v2/` |

`.baseline/dist-v1/` is regenerable at any time with the two commands at the
bottom of this file. It is ignored by Git so it can never be mistaken for source.

## Emergency rollback

Pick the narrowest undo that solves the problem.

```bash
# 1. Undo a single phase (the normal case) — one commit, one concern
git revert <phase-commit>

# 2. Undo everything since the lock, keeping the history readable
git diff baseline-v1..HEAD --stat          # look first
git revert --no-commit baseline-v1..HEAD && git commit -m "revert: back to baseline-v1"

# 3. Hard reset, only if the branch is disposable
git reset --hard baseline-v1

# 4. Restore the reference build on disk (never touches source)
npm run build && rm -rf .baseline/dist-v1 && cp -r dist .baseline/dist-v1

# 5. Republish the preview from a known-good state
git push origin main                        # Pages rebuilds from main only
```

The live preview is built from `main`. Reverting the working branch does **not**
change the live URL until the revert is merged to `main`.

## The gate

`scripts/baseline-contract.mjs` asserts 21 checks across all 33 pages: routes,
one H1, unique titles and descriptions, canonicals, skip link, main landmark,
image alt/dimensions, the visible "Illustrative concept visual" label, internal
links, mixed content, empty links and buttons, sub-path safety, noindex policy,
the seven-item navigation, hero CTAs, footer legal links, consent and
reduce-effects controls, `robots.txt`, `sitemap.xml` and `security.txt`.

It runs in three places:

| Command | Purpose |
| --- | --- |
| `npm run baseline:contract` | production output in `dist/` |
| `npm run baseline:preview` | sub-path output in `preview-pages/` with `--base /Archgridstudio` |
| part of `npm run verify` and `npm run build:pages` | the gate — a failing contract blocks the build and therefore the deploy |

Exit codes: `0` clean or only tracked defects, `1` any new failure, `2` misuse
(no build present). A tracked defect is an entry in `KNOWN_BASELINE` inside the
script, keyed to a defect id; anything not listed fails, so a known defect can
never hide a regression.

Baseline state at the lock: **19/21 checks clean, 2 with tracked defects, 0 failing.**

| Defect | Check | Meaning |
| --- | --- | --- |
| D-09 | C05 | the 404 page's canonical points at `/404/`, not `/404.html` |
| D-10 | C09 | gallery captions are rendered by JS, so the visible label is absent from the served HTML |

## Snapshot

`npm run baseline:snapshot` writes `baseline-metrics.json`: per-page HTML bytes
(raw and gzip), image count and bytes, per-page JS and CSS gzip totals, and every
emitted bundle with its gzip size and group (`webgl`, `motion`, `app`).

Measured at the lock (production build, commit `8f03329`):

| Metric | Value | Budget |
| --- | --- | --- |
| Home JS excluding three.js | 11.7 KB gzip | 90 KB |
| Largest page JS excluding three.js | 11.7 KB gzip | 90 KB |
| Largest page CSS | 11.8 KB gzip | 40 KB |
| Home HTML | 76.1 KB raw / 12.6 KB gzip | — |
| Home images in markup | 15 files, 726.5 KB on disk, largest 62.9 KB | hero 120 KB |
| Emitted bundles | 8 JS, 6 CSS | — |

Largest bundles: `three` 126.4 KB gzip (on demand), `gsap` 43.5 KB gzip,
entry 10.9 KB gzip, `chatbot-kb` 6.8 KB gzip.

## Phase log

Append one row per phase. Never rewrite earlier rows.

| Phase | Commit | Concern | Contract at hand-off | Rollback |
| --- | --- | --- | --- | --- |
| R0 | `a9bdd22` | baseline lock: tag, contract, snapshot, gate wiring | 19/21 clean, 2 tracked, 0 failing | `git revert a9bdd22` |
| R0.1 | `f5ee450` | V2 centring, 12px legibility floor, tokenised z layers | 19/21 clean, 2 tracked | `git revert f5ee450` |
| R0.2 | `7bafc69` | V1 reduce-effects selector qualified | unchanged | `git revert 7bafc69` |
| R0.3 | `c969f40` | chat root attribute collision removed | unchanged | `git revert c969f40` |
| R0.4 | `9ba1d4f` | Phase 0 guards: css, selectors, geometry, contract extension | guards 0 violations, contract 0 failing | `git revert 9ba1d4f` |
| BRAND | `9261625` | supplied logo embedded everywhere from one master | verify exit 0, spec 40/40, axe 0 | `git revert 9261625` |
| R0-v3 | (this commit) | revamp baseline: tag `baseline-v2`, sitemap contract + fix, width-sweep harness, C22 | contract 22 checks, 0 failing, sweep NOT RUN | `git revert <sha>` |

## Reproduce the lock

```bash
npx astro build                       # production artefact
npm run baseline:contract             # 21 checks, exit 0
npm run baseline:snapshot             # baseline-metrics.json
npm run build:pages                   # rebuilds preview-pages/ and gates it
```

Browser-dependent measurements (Lighthouse, INP, CLS, screenshots) cannot run in
this environment — there is no Chromium — so they are recorded as `NOT RUN` with
the exact command in every phase report.
