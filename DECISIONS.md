# DECISIONS.md — ARCHGRID STUDIO build decisions

Every judgement call made during the build, recorded here per the brief's rule 6
("choose the safest option, implement it, and record the decision"). Where the brief
was ambiguous or impossible in this environment, the safest option was taken.

## D1. Deck is the single source of truth
All company content derives from `ARCHGRID_STUDIO_Company_Profile_SEO_Strategy.pdf`
(28 pages, read in full). Copy was expanded (FAQs, articles, process detail) but
never contradicts the deck and never invents facts. Anything the deck marks as
unverified is a placeholder in `src/config/site.config.ts` and is hidden from the
rendered site until `verified: true`.

## D2. TypeScript pinned to 6.0.3, not 7.0.2
TypeScript 7.0.2 is the newest stable, but `@astrojs/check` (required for
`astro check`) declares peer `typescript: ^5.0.0 || ^6.0.0`. Installing TS 7
breaks the type-check gate. **6.0.3** is the newest stable that keeps the
type-check working. Revisit when `@astrojs/check` widens its peer range.

## D3. No PHP runtime in the build sandbox
This sandbox has no PHP interpreter and no sudo/apt access, so the PHP backend
could not be executed here. Mitigations:
- All PHP is written to PHP 8.2 strict standards (`declare(strict_types=1)`,
  PDO prepared statements, no dynamic SQL).
- A static syntax sanity pass is run over every PHP file (`scripts/check-php-syntax.mjs`,
  a lightweight tokenizer-based check for balanced braces/parens/brackets and
  common error patterns) as part of `npm run lint`.
- `tests/php/run.php` is a self-contained validation suite (valid, invalid, bot-defence,
  attribution and escaping cases) that runs on any PHP 8.2 host with
  `php tests/php/run.php`; `tests/php/api-contract.php` checks the live HTTP contract.
  The manual end-to-end table (DB row, both emails, retry cron, lockout, CSV, purge) is
  in DEPLOYMENT.md §8 because it needs a real inbox.
- SECURITY.md records which checks were verified statically and which require the
  live Hostinger environment.

## D4. PHPMailer vendored, not Composer-installed
Per the brief, PHPMailer is vendored into `php/private/vendor/` (committed to the
deploy bundle) because Hostinger shared plans may lack Composer/SSH. The vendored
copy is the official PHPMailer 7.5.0 source (BSD-2-Clause), pinned and checksummed
in `php/private/vendor/SHA256SUMS.txt`. No `composer.json` is needed on the server.

## D5. Canonical host: non-www HTTPS
`site.canonicalHost` defaults to `https://archgridstudio.com` (non-www). The deck
lists `www.archgridstudio.com` as a "working reference — confirm ownership, live
status and preferred canonical URL". Non-www HTTPS is the safer default (one
canonical, 301s for the other variants). The owner confirms in config; `.htaccess`
redirects both www→non-www and http→https.

## D6. All 10 services default `offered: true`, `deliveryModel: "__CONFIRM__"`
Per the brief: HVAC and any service with `offered: false` is omitted from nav,
sitemap and schema. Until `deliveryModel` is confirmed, service pages use neutral
wording: "delivered directly or coordinated with specialist partners as agreed in
the scope". No service page claims in-house delivery.

## D7. Concept images are labelled everywhere
The nine deck images are AI-generated illustrative visuals. Every `<figure>`,
gallery item, lightbox caption and 3D station carries the label
"Illustrative concept visual". The Projects page is titled
"Design Gallery: Concept Visuals" until `portfolio.realProjectsVerified` is true
and real projects exist in `src/content/projects/*.md`.

## D8. Articles carry a hidden reviewer line
Each of the 10 Insights articles is 900–1,400 words, original, and ends with
"Reviewed by: __CONFIRM_REVIEWER__" which is **hidden** until
`site.reviewer.verified` is true. Articles are written from the deck's service
descriptions and general, accurate domain knowledge — no invented company facts,
no fake project references, no prices.

## D9. No analytics by default; consent-gated
No analytics script ships enabled. `site.analytics` is `null` until the owner
provides a measurement ID **and** the visitor accepts non-essential cookies.
Google Consent Mode v2 defaults are `denied`. This keeps the site compliant with
the DPDP Act 2023 consent model and GDPR-style principles without any third-party
runtime dependency.

## D10. Three.js is tree-shaken and lazy
Only named `three` modules are imported (`three/src/...` via the package's
`exports` map where possible, otherwise the core `three` build with named
imports). The WebGL chunk is loaded only after first paint (idle/interaction)
and only if capability checks pass (WebGL2, not Save-Data, not reduced-motion,
device memory hint ≥ 4 GB where exposed). Tier 0/1/2 capability tiers with a
user "Reduce effects" toggle persisted in localStorage.

## D11. Astro 7 static output, no SSR adapter
The site is fully static (`output: 'static'`). The only dynamic endpoint is the
PHP API (`/api/enquiry.php`) on Hostinger. No Node runtime is required on the
server. The enquiry form works with JavaScript disabled via a standard POST
fallback that the PHP endpoint handles (redirect to `/thank-you/` on success,
inline errors re-rendered server-side).

## D12. Images: generated placeholders, never remote
`scripts/optimize-images.mjs` (sharp) generates AVIF/WebP at 480/768/1280/1920
plus LQIP blur placeholders and 1024px WebGL textures from `public/images/source/`.
If a source file is missing, the build warns and generates an on-brand procedural
placeholder (SVG gradient + botanical line art) — never a remote image.

## D13. Security headers live in two places, tested in one
Headers are set in `deploy/public_html/.htaccess` (LiteSpeed) **and** in PHP
responses (`private/lib/security.php`) so API/admin responses carry them even if
the server config is bypassed. `scripts/check-headers.mjs` verifies the .htaccess
rules textually and, against a live server, the actual response headers.

## D14. CSP without unsafe-inline
Inline event handlers and inline `<script>` are banned. All client JS is bundled
by Astro into external files with hashes; the CSP in `.htaccess` uses
`script-src 'self'` plus `style-src 'self' 'unsafe-inline'` — style inline is
required for the CSS custom-property-driven 3D/GSAP transforms and is documented
in SECURITY.md as a calculated exception (no script injection risk from styles).
`wasm-unsafe-eval` is **not** allowed: no WASM is used.

## D15. Admin is server-rendered PHP, no framework
`/admin/` is plain PHP with server-rendered HTML, argon2id passwords, session
hardening, CSRF on every POST, and `X-Robots-Tag: noindex, nofollow`. No JS
framework, no SPA. Admin user creation is a one-time CLI script that refuses to
run twice and deletes itself after use.

## D16. Chatbot is deterministic, KB-driven, no LLM
The chatbot matches against `src/data/chatbot-kb.json` (generated from the deck
and site content by `scripts/generate-kb.mjs`). No external LLM calls, no
hallucination: every answer is a vetted string. Unmatched queries are logged
(normalised, no personal data) to `chat_unmatched` for KB extension.

## D17. Local SEO is config-gated, never doorway
Location sections/pages are generated only when `site.city` and
`site.serviceAreas[]` are verified **and** each area has unique, locally relevant
content in config. If absent, none are generated. No doorway pages.

## D18. Fonts: latin subsets from @fontsource, OFL included
Google Fonts is not reachable from this sandbox and must not be a runtime CDN
dependency anyway. Fonts are the latin-subset WOFF2 builds from pinned
`@fontsource/*` npm packages, copied to `public/fonts/` by `scripts/fetch-fonts.mjs`,
with the SIL OFL 1.1 licence files included alongside. Only 2 families are
preloaded (Cormorant Garamond 500, Jost 400); IM Fell English SC loads on demand.

## D19. Numbers in AUDIT.md are measured or explicitly marked
`AUDIT.md` separates what was actually run in this environment (typecheck, lint, unit
tests, axe, HTML/SEO audit, link check, header review, budgets) from what needs a
browser or a PHP runtime (Lighthouse, Playwright, PHP integration). Nothing is
estimated and passed off as measured: the second group is listed with the exact
command, thresholds and where the result must be pasted. Fabricating a Lighthouse
score would be worse than leaving the row empty.

## D20. Test scope in sandbox
Unit tests (chatbot matcher, validators, placeholder/budget checks) and Playwright
e2e (static pages, gallery, consent, keyboard nav) run here. PHP integration tests
run on Hostinger (see D3). Playwright e2e against the PHP form uses a test flag
that stores to a test table and never sends email.

## D21. Title length is enforced by dropping the brand suffix
Search titles are capped at 65 characters. The page title is `title | ARCHGRID STUDIO`
while it fits; if a long article title would push past the cap, the suffix is dropped
rather than truncating the article title mid-phrase. Enforced by
`scripts/audit-html.mjs`, which fails the build on any title over 65 characters.

## D22. Seat-belts on the assistant: phrase evidence, IDF and explicit cues
The matcher is a deterministic scorer, not a model. Three decisions make it behave:
1. **IDF-weighted token overlap with no breadth normalisation** — dividing by trigger
   count rewarded intents with short trigger lists, and normalising by vocabulary size
   caused near-ties on ordinary questions.
2. **Phrase evidence outranks scattered tokens** — a matched multi-word trigger, with
   stopwords removed for comparison, earns a fixed bonus. This is what makes
   “hvac for the office” the HVAC intent rather than the commercial one.
3. **Explicit cues route directly** — “call me”, “speak to a human” go to handoff;
   “cost / price / budget / rate” go to pricing unless the question also says
   “quotation / quote / estimate”, which goes to the quotation intent. These are the
   requests people actually make; answering them with the right page beats a clever
   tie-break.
Ambiguity still falls back by design: below the absolute floor or inside the margin,
the assistant offers chips and the form instead of guessing.

## D23. The assistant reads public facts from a rendered JSON block
The widget originally imported `site.config` in the browser to describe contact
details, which shipped unresolved placeholder strings into a public JS bundle. The
server now renders only the *public, verified* facts into
`<script type="application/json" id="chat-config">` and the client parses that. The
config module never reaches the browser, so a placeholder cannot leak into shipped JS
(`scripts/check-placeholders.mjs` also asserts this).

## D24. Accessibility is measured, and the geometric rules are covered separately
axe-core 4.11.0 runs over every built page in jsdom. jsdom has no layout engine, so
`color-contrast`, `color-contrast-enhanced` and `target-size` are disabled there rather
than left to silently pass: contrast is computed numerically for every token pair in
`scripts/audit-html.mjs`, and target geometry is enforced in the e2e suite plus the
44/52/60 px button tokens. axe also runs for real in the Lighthouse pass on the host.
Two real defects were found and fixed this way (a nested `<aside>` landmark on article
pages, and page titles over 65 characters).

## D25. Preview bundles are separated from production bundles
`build:prod` refuses to build while any placeholder is unresolved, and
`scripts/build-deploy.mjs` refuses to assemble a bundle if `__CONFIRM` text survives
into the built HTML. A review bundle is possible with
`node scripts/build-deploy.mjs --preview`, which stamps `READ-ME-FIRST.txt` with
“REVIEW BUNDLE — DO NOT PUBLISH AS-IS” and lists the unresolved values. The
distinction is deliberate: the review bundle proves the pipeline works end to end
without ever making it easy to publish invented facts.

## D26. Two extra dev dependencies, both pinned, both build-time only
`axe-core` and `jsdom` were added so accessibility can be measured for real instead of
claimed, and `@types/three` was added because three ships no type declarations. None of
the three reach `deploy/` — the site's runtime dependencies remain Astro, Three.js and
GSAP, with no third-party script at runtime.

## D27. Terms page lives at `/terms-of-use/`
The brief says “Terms”; the route is `/terms-of-use/` because that is the phrase used
in the footer, the consent banner and the sitemap, and it is unambiguous in search
results. Canonical, breadcrumbs and internal links all use the same path — no alias is
offered, since a duplicate route would need its own canonical and redirect chain for no
benefit.

## D28. Image files renamed; manifest keys deliberately kept

The file on disk is now `archgrid-studio-living-room-concept-768.avif` — self-describing
when it is seen out of context (a saved file, a CDN log, a client's download). The JSON
manifest keeps the bare key `living-room`, because the key is a *content* identifier and
appears in `alt`, captions and the content schema; renaming it would have churned every
call site for no reader benefit. `src/lib/images.ts` is the single resolver
(`imageUrl`, `textureUrl`, `largestWidth`) and throws on an unknown key, so a typo fails
the build rather than emitting a broken `src`. `scripts/check-budgets.mjs` names the hero
file explicitly to keep the budget honest.

## D29. The sticky enquiry bar is a mobile-only second chance, not a second CTA

It exists because the brief asked for a thumb-zone action, and it is deliberately
constrained: shown only ≤ 900 px wide, only after 520 px of scroll (so it never covers the
hero CTA), removed entirely on `/contact/` and `/thank-you/` (where it would be noise or
absurd), hidden while the consent banner or the assistant panel is open (so it can never
stack on another floating layer), and hidden again near the page end where the closing CTA
already sits. It is a plain `<a>` to `/contact/`, so it works with JavaScript disabled —
in which case it simply never appears. No new copy, no new promise.

## D30. The step form's no-JS contract is the source of truth

Three `<fieldset data-form-step>` elements are always in the HTML. JavaScript adds the
stepper by setting `form.dataset.stepper='true'`, which is what CSS keys on to hide
non-current steps. Without JavaScript nothing hides, the progress line stays hidden, and
the form posts all fields natively to `/api/enquiry.php` — one POST, server-side
validation, no loss. This ordering matters: the enhancement is additive, so a broken
script degrades to a longer form rather than a form that cannot be submitted. The same
rule protects the server-error path: when the API returns field errors the script jumps
to the step that owns the first failing field instead of leaving the visitor on step 3
with no visible explanation.

## D31. Service clusters group the page, they do not gate the service list

`clusters` in `src/data/services.ts` gives each service one `cluster`, and every surface
that lists services derives its order from that array — `/services/`, the spiral, the form
picker. A cluster with no offered service disappears entirely rather than rendering an
empty heading, and `offered: false` still removes the service itself. So the grouping can
never resurrect a service the owner has switched off, and it can never leave a ghost
header behind.

## D32. Duplicate paragraphs are a build failure, with named exceptions

`scripts/check-duplicates.mjs` fails when a paragraph over 140 characters appears on two
pages. Exemptions are explicit, never silent: `ALLOWED` holds shared sentences that must
repeat (the delivery-model neutrality line), and meta descriptions/standfirsts/card
excerpts are excluded by value and by class, because a summary legitimately appears once
on a listing and once on the page it summarises. It runs after both builds and inside
`npm run verify`. Current result: 194 distinct paragraphs across 33 pages, zero repeats.

## D33. Two documentation sets, two jobs

`CONTENT_SOURCES.md` answers “where did these words come from” for every page, splitting
deck-derived fact from general guidance. `UX_LAWS.md` answers “why is it shaped like
this” with the file and selector to check for each law. Neither repeats the other, and
neither repeats `CONTENT_INVENTORY.md` (what exists) or `CONTENT_TODO.md` (what is
missing). Splitting them keeps each short enough to be read at the point of use.

## D34. Verification claims carry a tag, or they carry no number

`AUDIT.md` and `SECURITY.md` now tag every claim **[RAN]**, **[READ]** or
**NOT MEASURED - run: `<command>`**. Where this environment had no browser, PHP runtime or
network, the document says so and gives the command and the pass threshold instead of an
estimated figure. Lighthouse, Playwright, the PHP validation suite, the live HTTP contract
and the enquiry pipeline all sit in that bucket; they are on the go-live checklist, and the
host-run results replace the placeholder rows. An audit that cannot be reproduced is not
an audit.

## D35. The hand cursor has five states, and each one means something

The cursor is original SVG, drawn beside the native pointer and never instead of it, so
nothing depends on it. Its states are semantic rather than decorative: `point` on links and
buttons, `grab`/`grabbing` on the gallery (driven by the gallery's own `data-dragging`
flag), `push` over the Zero-G area, `write` over any text field — where the hand tips into a
writing grip and a gold quill nib with an ink flourish appears — and `wave` over the
assistant launcher, with two gold greeting arcs. The shapes are pure CSS transforms and
keyframes on an inner `<svg>`, so the outer element keeps its lag-follow transform; every
animation is disabled under reduced motion and the reduce-effects toggle, which leaves the
static shape intact and therefore still informative. If the cursor fails to load, nothing
is lost: the native pointer is still there and every state has a text or visual equivalent
elsewhere on the page.

## D36. VERIFY VERSIONS — every pinned dependency, with the command to confirm it

The brief requires exact pins and a way for the owner to verify them. Run these on a
machine with registry access; the lockfile is committed, so the versions below are what
`npm ci` installs.

```bash
for p in astro three gsap typescript sharp @playwright/test lighthouse axe-core jsdom @astrojs/check @types/three @fontsource/cormorant-garamond @fontsource/jost @fontsource/im-fell-english-sc; do
  printf '%-40s %s\n' "$p" "$(npm view "$p" version)"
done
```

| Package | Pinned | Why this version |
| --- | --- | --- |
| astro | 7.4.1 | Current stable; static output + content collections used here |
| three | 0.187.0 | Named imports only; the scene uses `WebGLRenderer`, `Scene`, `Points`, `ShaderMaterial` |
| gsap | 3.15.1 | ScrollTrigger for the spiral and reveals; lazy chunk |
| typescript | 6.0.3 | `@astrojs/check` 0.9.12 does not accept TypeScript 7 yet |
| @astrojs/check | 0.9.12 | Version compatible with the TypeScript pin above |
| sharp | 0.35.6 | AVIF/WebP/JPEG pipeline |
| @playwright/test | 1.66.0 | e2e suite |
| lighthouse | 13.8.0 | `npm run audit` |
| axe-core | 4.11.0 | Accessibility audit |
| jsdom | 27.0.0 | Hosts axe over the built HTML |
| @types/three | 0.187.0 | Types; three ships none |
| @fontsource/cormorant-garamond, jost, im-fell-english-sc | 5.2.5 | Source of the self-hosted WOFF2 subsets |
| phpmailer (vendored) | 7.5.0 | Three files, checksummed in `php/private/vendor/SHA256SUMS.txt` |

Nothing is loaded at runtime from a registry, CDN or third-party origin: the deployed
site is HTML, CSS, self-hosted fonts, four local JS chunks and PHP.

## D37. The master-prompt conformance pass, and what it changed

The v2 brief was re-read against the built site with `scripts/check-spec.mjs` (40
assertions) and `scripts/check-keywords.mjs` (ten service pages against the deck's
keyword clusters). Both now run inside `npm run verify` and both builds. What the pass
found and changed:

| Requirement | Finding | Change |
| --- | --- | --- |
| Deck hero copy (p13) | Hero used an original paraphrase and sentence-case brand line | H1 restored to "Designing Spaces. Creating Experiences."; lead replaced with the deck paragraph verbatim; eyebrow now "Architecture · Interior Design · Execution" |
| Deck About copy (p13) | About page did not use the deck's studio statement | Deck paragraph inserted verbatim, with one original follow-on sentence |
| Deck contact CTA (p24) | Only the first sentence was used | Full sentence now appears on `/contact/` |
| Service introductions 500–800 words | 238–320 words each | Ten introductions expanded to 510–586 words of service-specific copy; no paragraph repeats |
| Deck keyword clusters (p5–6) | Not stored; commercial and residential pages matched 0 of their phrases | `src/data/keywords.json` added and imported by `services.ts`; titles, descriptions and one FAQ per page reworked; all ten now match 3–6 phrases with no stuffing |
| Eight process steps in two groups of four | Eight steps, no grouping | Two labelled groups ("Brief and design", "Build and hand over"), thread moved to the wrapper so it runs unbroken |
| "Skip to list view" control | Absent | Added to the spiral controls, targeting the always-visible services list |
| Legal grievance route | Only the Privacy Policy had one | Terms, Cookie Policy and Disclaimer now point to it |
| IP hash salt | Docs required `IP_HASH_SALT`; code used `APP_KEY` | Code reads `IP_HASH_SALT` first, falling back to `APP_KEY`; `.env.example` and DEPLOYMENT aligned |
| Chat handoff | Chat only linked to `/contact/` | Links now carry `/contact/?topic=<intent id>`; the form ticks the matching service, seeds an editable first line and shows a note. No typed text ever enters a URL |

## D38. Where this repository deliberately differs from the brief's literal wording

| Brief says | Repository does | Why |
| --- | --- | --- |
| "Database at `database/schema.sql`" | `php/database/schema.sql` | The deploy bundle ships `private/database/schema.sql`; keeping the source beside the PHP app makes the mapping obvious and keeps one tree per runtime. `DEPLOYMENT.md` names the deployed path. |
| "Nine images with these exact names" | `public/images/source/<name>.jpg` kept, but deployed variants are `archgrid-studio-<name>-concept-<width>.<ext>` | The deck's own filename guidance asks for descriptive filenames; `concept` is added so a downloaded file never reads as a completed project. |
| "CSP without unsafe-inline" | `script-src` has no `unsafe-inline`; `style-src` keeps `'unsafe-inline'` | Astro emits inline `style` attributes for scoped styles and CSS custom properties (`--i`, `--p`). Hashes do not apply to attributes, and `'unsafe-hashes'` is no safer. Recorded in `SECURITY.md` §1; scripts remain strictly nonce-free, hash-free and external. |
| "Backend at `public_html/`" | `php/public_html/` in source, `deploy/public_html/` in the bundle | Same reason as the database row: one source tree per runtime, one deploy tree. |
| "Eight delivery steps (deck pp7–8)" | Eight steps | The deck itself lists **seven** (consultation, site visit, concept, design development, quotation, execution, inspection and handover) plus a documentation list. The brief asks for eight, so handover and documentation are separated — recorded in `CONTENT_TODO.md` §6 for the owner's approval. |
| "React micro-interaction blocks from bencho.dev" | Vanilla TypeScript re-implementations | The stack is Astro with no React; the brief itself says not to add React. No code was copied, so nothing needs attribution — stated in `THIRD_PARTY.md`. |

## D39. The client preview is a separate static build, not a copy of production

A client who is reviewing a website should not be given a login, a staging server or the
production database. So the preview is a second build of the same source, published to
GitHub Pages, and it differs from production in exactly four documented ways:

1. **Noindex everywhere.** Every page carries `noindex, nofollow`; `robots.txt` disallows
   everything; the sitemap is empty. A preview that competes with the live domain in
   search is a liability, and the placeholder facts make it worse.
2. **The enquiry form demonstrates, it does not send.** Pages has no PHP. The form runs
   the same three-step validation, then shows what a submission would look like and says
   plainly that nothing was sent. Pretending otherwise — or letting a 404 stand in for a
   confirmation — would mislead the client about their own website.
3. **A dismissible "Client preview" badge.** Bottom-left, desktop only, because the
   bottom-right belongs to the assistant and the sticky bar on mobile would collide.
4. **Project-path URLs.** Pages serves a project repository from `/Archgridstudio/`, but
   the site is written with root-absolute URLs because it is deployed at a domain root.
   `scripts/build-pages-preview.mjs` rewrites every root-absolute URL, the canonical host,
   CSS `url()` references and the navigation strings inside JS chunks — then **validates
   the result**: every internal link, image, font, script and `url()` must resolve inside
   the output tree, or it exits 1. Rewriting without that check would be a silent
   guarantee of broken links.

`scripts/check-spec.mjs` refuses to grade a preview build, because the noindex and empty
sitemap that are correct on Pages would look like failures in production. `npm run verify`
builds the normal artefact first for the same reason.

Publishing needs one action no token can perform: **Settings → Pages → Source: GitHub
Actions**. GitHub only publishes Pages from private repositories on a paid plan; if the
setting is refused, the repository must be made public (it holds no secrets — only
`php/private/.env.example`) or the account upgraded. Recorded here so the constraint is
not rediscovered later.

## D40. Baseline lock, contract and snapshot (R0)
The refinement programme changes code the client has already accepted, so the
accepted behaviour is pinned before anything is touched: tag `baseline-v1` on
the branch head, a copy of the production build in `.baseline/dist-v1/`
(git-ignored), and two zero-dependency scripts.

`scripts/baseline-contract.mjs` is the gate: 21 checks over all 33 pages, exit 1
on any new failure, wired into `npm run verify` and `npm run build:pages` so a
regression blocks deployment. Three choices inside it are deliberate:

1. **Two defects are tracked, not fixed.** The contract found that `404.html`
   canonicalises to `/404/` and that gallery captions are injected by JS, so the
   served HTML carries the "Illustrative concept visual" label only in an
   `aria-label`. Both are real, both are registered as D-09 and D-10 for R1.
   Rather than weaken the checks or silently fix them during a lock phase, they
   are listed in `KNOWN_BASELINE` with a defect id; a failure that is not listed
   still fails the gate.
2. **Canonicals are rule-based per mode.** Production must equal
   `https://archgridstudio.com` + the route. The preview is served from
   `/Archgridstudio/` and may canonicalise there (D39), so the preview rule
   requires one consistent origin and a path that ends with the route. This is
   a definition, not a relaxation: the path is still asserted.
3. **The base path is a parameter**, never a constant in the site: `--base
   /Archgridstudio` proves C13, that no internal URL escapes the sub-path.

`scripts/baseline-snapshot.mjs` records size instead of judging it, writing
`baseline-metrics.json` (per-page HTML/image/JS/CSS bytes, every emitted bundle
with its gzip size and group). Budgets are printed and flagged, never enforced
here, because the contract is the gate and two tools that fail the build for
different reasons is how gates get disabled.

Browser measurements are outside this environment's reach (no Chromium, no
egress to `github.io`), so every report labels them `NOT RUN` with the exact
command the owner should run.

## D41. Guards over conventions (Phase 0)
Four rules were being held by discipline rather than by the build. Each is now a
script that fails the build, because a rule nobody can violate silently is the
only kind that survives a second developer.

**`scripts/guard-css.mjs`** — A1: no rule may declare `transform` together with
`translate`/`scale`/`rotate`; A2: every individual transform in the source must
survive minification **in a rule with the same selector**, checked against the
built CSS rather than the source, because the loss happens in the minifier; A3:
no resolved `font-size` below 12px, including through tokens; A4: every literal
`z-index` must exist in the token map. It found 42 violations on the first run.

**`scripts/guard-selectors.mjs`** — collects every attribute written onto
`<html>` (nine of them, including a local alias for `document.documentElement`)
and fails on any `querySelector`/`closest`/`matches` whose selector targets one
without an element, class or id qualifier. It has a self-test: reintroducing the
V1 selector was verified to fail it, because a guard that cannot fail is
decoration.

**What the guards proved, measured, not assumed:**
1. V2 is real in this tree and worse than reported: `.consent-banner` declared
   `translate: -50% 0` and `transform: translateY(140%)` in the same rule, and
   the built CSS (`dist/_assets/BaseLayout.*.css`) contains **no `translate`** —
   the panel was pinned at `left: 50%` with no centring shift, i.e. its left edge
   on the middle of the screen and the rest off it. `.zerog__fact` had the same
   defect. Both now centre with `left: 0; right: 0; margin-inline: auto`.
2. `--f--1` resolved to **9.9px** and carried 32 rules — eyebrow, badges,
   captions, breadcrumbs, chat chips, footer legal, field hints and errors. The
   floor is now `0.75rem` (12px). The golden-ratio scale loses to legibility:
   precedence R8 puts accessibility above visual effects, and 9.9px fails the
   plainest reading test there is.
3. Five `z-index` literals (2, 3, 5, 60, 9999) bypassed the map. They are now
   `--z-stage`, `--z-fact`, `--z-lift`, `--z-sticky-cta`, `--z-wipe` with
   identical values, so nothing about stacking changed.
4. `chat.ts` wrote `data-chat` on `<html>` while the widget container is also
   `data-chat`; `querySelector('[data-chat]')` would return `<html>` on any
   re-initialisation after the panel opened. Renamed to `data-chat-state` and the
   query is qualified. Latent today, guaranteed broken the moment the site gains
   view-transition re-initialisation — which Phase 2 asks for.

**Contract extensions.** `baseline-contract.mjs` now also requires `/thank-you/`,
**exactly seven** primary nav items in order (the services submenu is excluded by
structure, not by counting anchors — a flat nav of 17 anchors passes a
"contains" test and fails a real one), and the footer labels "Cookie
preferences" and "Reduce effects". Still 21 checks; C15 got stricter.

**`scripts/geometry-report.mjs`** measures what this environment cannot see: 8
routes × 12 viewports, overflow, off-screen fixed layers, sub-44px targets,
sub-12px text, colliding fixed controls, console errors, failed requests, dataset
stability after clicking empty space, CLS and long tasks. It exits non-zero on
any category. It runs with `reducedMotion: 'reduce'` so geometry is deterministic;
motion behaviour is a separate, later measurement. Chromium is not installed in
this sandbox and cannot be fetched, so this script is written but unexecuted
here — the owner runs it and pastes the JSON.

**Gate wiring.** `npm run verify` now runs guard-css, guard-selectors and the
contract between the build and the HTML audit; `npm run build:pages` runs
guard-css and the sub-path contract before anything is uploaded, so a regression
cannot reach the live preview.

## D42. One master file owns every brand surface
The supplied logo arrived as a 490×470 raster lockup on a dark background
(`#2A2F32`), not a transparent vector. Rather than hand-place it in the header
and leave the rest of the brand inconsistent, `scripts/brand-assets.mjs` derives
every surface from that single master, `public/images/source/brand-logo.png`:

1. **Keyed, not cropped square.** The background is removed by mapping luminance
   to alpha with a smoothstep between 58 and 120, so the gold keeps its
   antialiasing and the mark sits on ink, on glass and in a browser tab without a
   grey rectangle behind it.
2. **Split by measured bands, not guesswork.** The script scans row occupancy to
   find the artwork bands — mark 46–290, ARCHGRID 316–362, STUDIO 378–403,
   tagline 421–432 — then trims each crop to its own bounding box.
3. **Six outputs, all reproducible:** `logo-mark.png` (512, 58 KB),
   `logo-mark-192` / `logo-mark-96` for 2x and 3x header rendering,
   `archgrid-mark.png` + `archgrid-mark-192.png` (mark on an ink tile for the
   manifest and JSON-LD), `apple-touch-icon.png` (180), `favicon-32/16.png`,
   a self-contained `favicon.svg` with the 64px mark embedded as a data URI
   (5 KB), and a 1200×630 social card (40 KB, down from 64 KB) built from the
   lockup over a faint gold grid.
4. **Two owners would drift.** `scripts/optimize-images.mjs` used to draw the
   brand mark and OG card from a hard-coded SVG. That block is deleted and
   replaced with a pointer to `npm run brand`, so an image-optimisation pass can
   never overwrite the real logo with a placeholder.
5. **Placement:** header and footer mark on all 33 pages — decorative, so
   `alt=""` with `aria-hidden="true"` and the accessible name stays on the link
   ("ARCHGRID STUDIO — home"); the wordmark remains real text, because an image
   of a word is worse for screens, search and translation than the word. Tab
   icon, home-screen icon and social card all carry the supplied artwork.

**Two rules adjusted, deliberately, both recorded here:**
- `check-spec` SEO-6 required every `<img>` alt to be 12–180 characters. That is
  wrong for a decorative image: WCAG requires an empty alt so assistive tech
  skips it. The check now requires `alt=""` **and** `aria-hidden="true"` for
  decorative images and keeps the strict rule for everything else.
- `baseline-contract` C09 applied the "Illustrative concept visual" label rule to
  every image. It now applies to the nine concept visuals under
  `/images/generated/`; brand marks are not concept imagery and must not be
  labelled as such.

Header mark stays at 30px with a 2x source rather than growing to 36px: the
brief's first rule is not to break what already works, and the header rhythm is
measured and accepted.

## D43. Revamp baseline: what is locked, and one fix pulled forward
The revamp starts from tag **`baseline-v2`** at `9261625` with the build archived
in `.baseline/dist-v2/`. The contract grew from 21 to 22 checks, and the sitemap
gained its own contract rather than extending the page one, because it compares
two artefacts against each other (XML against canonicals) instead of inspecting
one.

**One fix was pulled forward out of R7, deliberately.** `scripts/check-sitemap.mjs`
failed on the baseline in three ways, all measured:
1. `<changefreq>` and `<priority>` were emitted for every URL. Search engines
   ignore both; my check fails on their presence (§9).
2. Every static and service URL carried the same hardcoded `lastmod`
   (`2026-12-13`), which is a build stamp wearing a content date's clothes. It is
   now `src/data/content-dates.ts` — one editorial date per page, changed in the
   same commit as the copy, with articles keeping their own front-matter dates.
3. The production sitemap response set `X-Robots-Tag: noindex`, telling crawlers
   not to index the sitemap itself. Removed for production, kept for preview.

Leaving a red gate in place so a later phase could turn it green would teach
everyone to ignore the gate. The fix is three lines of intent in one file, it is
tested by the new checker, and R7 keeps its real work: Search Console submission,
`lastmod` discipline across future content, and a live crawl.

**The width sweep is an artefact, not a promise.** `scripts/width-sweep.mjs`
walks 320–1440 in 8px steps plus 13 named devices (portrait and landscape) plus
125/150/200% zoom at 1280, asserting no sideways scroll, no element off the
viewport, no clipped text, no colliding fixed controls, no undersized CTA, and a
pinned spiral that fits the screen. This environment has no Chromium, so the
contract's C22 check reads `.audit/width-sweep.json`: absent means **NOT RUN**
(reported, and fatal only with `--require-sweep`), present means every failure in
it fails the contract. The zoom pass is a CSS-`zoom` approximation because
Playwright cannot set the browser's own zoom; every record carries
`zoomMethod: "css-zoom-approximation"` so no one mistakes it for the real thing.
