# ENGINEERING — the working rules this repo is held to

Adopted 2026-12-14 from [`obra/superpowers`](https://github.com/obra/superpowers)
(`verification-before-completion`, `test-driven-development`,
`systematic-debugging`, `finishing-a-development-branch`), translated into the
commands that actually exist here. A rule that cannot be checked is a slogan.

---

## 1. Evidence before claims

**The iron law: no completion claim without fresh output from the command that
proves it.** Not a previous run, not "should pass", not an extrapolation from a
related check.

| Claim | The command that proves it | Not sufficient |
| --- | --- | --- |
| The site is sound | `npm run verify` → exit 0 | a build succeeding |
| Layout rules hold | `node scripts/guard-css.mjs` → A1–A5 PASS | reading the CSS |
| Content contract | `node scripts/baseline-contract.mjs` → 22/22 clean | eyeballing the page |
| Spec | `node scripts/check-spec.mjs` → 40 passed, 0 failed | the feature "looking done" |
| A unit behaves | `npm test` → 50 pass, 0 fail | a manual poke in the browser |
| A deploy shipped | `gh run list` → `completed success` for the merge commit | the PR being merged |

When a check cannot run here, it is reported as **NOT RUN** with the reason.
`npm run sweep` is the standing example: it needs Chromium, this workspace has
none, so width-sweep findings stay unmeasured rather than assumed clean.

## 2. Test first, then extract

The library layer (`src/lib/`) is pure by design, so it can be tested without a
build, a browser or a JSON import — which is exactly why the second pass of the
architecture review moved logic *into* it.

Worked example from this session, in order:

```
1. Write tests/unit/srcset.test.mjs + contact.test.mjs
2. Run them        → 2 files fail: "Cannot find module '…/src/lib/srcset.ts'"
3. Write the two modules
4. Run them        → 9 tests, 50 total, 0 fail
5. Point Figure.astro, projects.astro and site.config.ts at the new modules
6. Rebuild and diff the output: identical tel: and wa.me hrefs
```

The red run is quoted in the test file headers, so a future reader can tell the
test was watched failing rather than written to match whatever the code did.

What is now tested that was not: `buildSrcset` (ordering, formats, missing width)
and `telHref` / `waHref` (separator handling, RFC 3966 shape, encoded message).
Both were previously inline template strings in three places, with no test at all.

## 3. Debugging is root cause, then fix

A bug is not closed when the symptom disappears. The order is: reproduce,
locate the cause in source, fix the cause, add a check that would have caught it.

Two worked examples:

- **Pages deploy failed while `npm run verify` passed.** The preview builder
  rejected every absolute external URL. Root cause: the builder treated an
  anchor a visitor may click as a request the page makes — the same conflation
  already fixed in SEO-5. Fix: allowlist the two outbound hosts, keep the rule
  for subresources. Regression cover: the same builder now runs in CI on every
  merge, and it was reproduced locally end to end before re-merging.
- **A gate that cannot fail is not a gate.** After adding guard-css A5, two
  violating rules were injected on purpose, both were reported with file and
  line, and then removed. The proof is recorded in `docs/MOTION.md`.

## 4. Refactors carry characterisation evidence

A refactor that changes no behaviour must prove it changed no behaviour:

- The 1,074-line `features.css` split: both builds normalised to rule lists →
  **515 rules before, 515 after, identical order**.
- The motion pass: selector sets compared → **0 lost, 2 gained on purpose**.
- The contact extraction: built HTML compared → the same `tel:` and `wa.me`
  hrefs, byte for byte.

If the evidence cannot be produced, it is a rewrite, not a refactor, and it
needs the browser sweep before it ships.

## 5. Finishing a branch

1. `npm run verify` (fresh) — quote the counts, not the mood.
2. `npm run build:prod` — the Hostinger bundle must still assemble.
3. Commit in revertable units, one concern each, message says *why*.
4. Push to the session branch only; PR to `main` with the evidence in the body.
5. Merge, then watch the Pages run to `completed success` before saying deployed.
6. If the run fails: reproduce the CI step locally, fix the cause, re-merge.
   The earlier failure is reported, not quietly overwritten.

## 6. Known blind spots

| Blind spot | Why | Mitigation |
| --- | --- | --- |
| Frame timing on a real device | no Chromium, no device | properties are gated by A5; timings documented; unmeasured frame rate stated as such |
| PHP endpoints | no PHP runtime | `tests/php/*` runs on the host; DEPLOYMENT.md step 11 exercises the real path |
| Visual regressions | no screenshots | every visual change is paired with a structural check (contract, guard, selector diff) and owner screenshots close the loop |

Naming a blind spot is part of the rule. "It works on my machine" is not a
verification result.
