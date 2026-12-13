# ARCHGRID STUDIO — website source

Production website for **ARCHGRID STUDIO** — “Designing Spaces. Creating Experiences.”
Architecture, interior design and coordinated execution solutions.

Static Astro build + a plain-PHP 8.2 backend for the enquiry pipeline and a private
admin area, packaged for Hostinger shared hosting (no Node, no SSH, no Composer on
the server).

```
Static front end   Astro 7 (SSG, zero-JS by default, islands only where needed)
3D and motion      Three.js + GSAP, lazily loaded, tiered, fully optional
Backend            PHP 8.2 · PDO/MySQL · PHPMailer (vendored) · PHPMailer SMTP
Hosting target     Hostinger hPanel — upload two folders, run two cron entries
```

---

## Quick start

```bash
npm ci
npm run dev            # http://localhost:4321
```

| Command | What it does |
| --- | --- |
| `npm run build:preview` | Build with **warnings** while `__CONFIRM_*__` placeholders remain |
| `npm run build:prod` | Build that **fails** until every placeholder is resolved, then assembles `deploy/` |
| `npm run verify` | PHP lint · source lint · typecheck · unit tests · HTML audit · axe audit |
| `npm test` | Unit tests (matcher, KB integrity, 122 phrasing variants) |
| `npm run test:e2e` | Playwright, desktop + mobile, 114 tests (build first; needs Chromium) |
| `npm run test:php` | PHP validation contract (runs on any PHP 8.2 host) |
| `npm run audit` | Lighthouse over the built site, mobile + desktop, writes `.audit/` |
| `npm run a11y` | axe-core over every built page |
| `npm run lint` | Source lint + PHP static review |
| `npm run check-links` | Internal links, assets and fragments |
| `npm run check-duplicates` | Fails if a substantial paragraph repeats across pages |
| `npm run check:spec` | 40 assertions from the build brief: nav, hero copy, clusters, intro length, process groups, form fields, schema, legal, chatbot |
| `npm run check:keywords` | Every service page carries its deck keyword cluster, without stuffing |
| `npm run check-headers` | `.htaccess` security/caching rules |
| `npm run smoke-test` | Post-deploy HTTP checks (`-- --base https://…`) |

---

## What ships

**15 page templates, 33 built pages**

| Area | Routes |
| --- | --- |
| Core | `/` · `/about/` · `/process/` · `/projects/` · `/contact/` |
| Services | `/services/` + 10 service pages |
| Insights | `/insights/` + 10 articles (900–1,400 words each) |
| Legal | `/privacy-policy/` · `/terms-of-use/` · `/cookie-policy/` · `/disclaimer/` |
| Utility | `/thank-you/` (noindex) · `/404.html` · `robots.txt` · `sitemap.xml` |
| Private | `/admin/` (login, enquiries, detail, CSV export, logout) |
| API | `POST /api/enquiry.php` · `POST /api/chat-log.php` · `GET /api/csrf.php` · `/healthz.php` |

**Features from the brief that are implemented**

- Persistent WebGL stage with adaptive quality, DPR cap, offscreen pause and full disposal; skipped entirely for reduced motion, Save-Data, low memory or no WebGL2.
- Action Spiral on the home page (10 stations, pinned, keyboard-operable, CSS-only fallback).
- Dynamic Hand cursor (SVG sprite, fine-pointer + hover only).
- Infinite Gallery of curved planes with an accessible lightbox and a CSS fallback.
- Zero-G Studio physics toy on Home and Process, with studio facts revealed on interaction.
- Dust Hologram point cloud in the hero and on Contact.
- Glassmorphism with solid fallbacks, 3D tactile buttons, gold-leaf wipe route transitions.
- Deterministic, intent-based assistant — 30 intents, 282 trigger phrases, no LLM, no network.
- Consent banner with equal Accept / Reject / Customise, Consent Mode v2 defaults denied, re-openable from the footer.
- Enquiry form with server validation, database storage, two SMTP emails, retry cron, admin triage, retention purge.

---

## Repository layout

```
src/
  config/site.config.ts     ← every company fact lives here, with verified flags
  data/                     ← services.ts, images.json, chatbot-kb.json
  lib/                      ← seo.ts (JSON-LD), chatbot-matcher.ts
  layouts/ components/ pages/
  styles/                   ← tokens.css, base.css, components.css, features.css, legal.css
  scripts/                  ← one module per interaction, all optional
  webgl/scene.ts            ← single Three.js scene
  content/                  ← insights (10), projects (empty until verified)
php/
  public_html/              ← api/, admin/, healthz.php, .htaccess
  private/                  ← lib/, cron/, vendor/, database/, .env.example
scripts/                    ← build, audit and verification tooling
tests/                      ← unit (node:test), e2e (Playwright), php
public/                     ← fonts, generated images, favicons, boot.js
```

---

## Fonts — where the files come from and where they go

The three families are **SIL Open Font License 1.1** and are self-hosted; the site
never calls Google Fonts or any CDN. The WOFF2 binaries in `public/fonts/` are the
latin-subset builds shipped by the pinned `@fontsource/*` packages and are copied by
`npm run fonts` (`scripts/fetch-fonts.mjs`).

To replace them with files downloaded by hand — the only step an offline machine
cannot do for you — fetch the **official** originals and rename as follows:

| Family | Official source | Download | Put this file in `public/fonts/` | Licence text |
| --- | --- | --- | --- | --- |
| Cormorant Garamond (display) | Google Fonts → github.com/google/fonts `ofl/cormorantgaramond` | `CormorantGaramond-Regular.ttf`, `-Medium.ttf`, `-SemiBold.ttf`, `-Italic.ttf` | `cormorant-garamond-400.woff2`, `-500.woff2`, `-600.woff2`, `-400i.woff2` (convert with `fonttools` or any WOFF2 tool) | `CormorantGaramond-OFL.txt` |
| Jost (UI/body) | github.com/indestructible-type/Jost | `Jost-300.ttf`, `Jost-400.ttf`, `Jost-500.ttf` | `jost-300.woff2`, `jost-400.woff2`, `jost-500.woff2` | `Jost-OFL.txt` |
| IM Fell English SC (captions) | Google Fonts → `ofl/imfellenglishsc` | `IMFellEnglishSC-Regular.ttf` | `im-fell-english-sc-400.woff2` | `IMFellEnglishSC-OFL.txt` |

Rules that keep the build honest: exactly **two** families are preloaded
(`cormorant-garamond-500` and `jost-400`); every file is WOFF2 with `font-display: swap`;
the `*-OFL.txt` licence text ships in the same folder and in the deploy bundle; if you
add a weight, add only the subset you use. See `public/fonts/FONTS.md` for the short
version.

---

## Shareable client preview (GitHub Pages)

A second, static build exists for showing the site to a client without handing over
hosting or a database. It is the same 33 pages and the same interactions — spiral,
gallery, Zero-G, assistant — with three deliberate differences:

| On the preview | Why |
| --- | --- |
| Every page is `noindex, nofollow`, and `robots.txt` disallows everything | The preview must never compete with the live domain or be found in search |
| The enquiry form validates and then shows a demonstration confirmation | Pages has no PHP, so nothing is sent; the panel says so plainly |
| A dismissible "Client preview" badge sits bottom-left on desktop | So a client never mistakes the concept visuals for delivered work |

```bash
npm run build:pages     # PREVIEW=1 astro build + rewrite for the project path
npm run preview:pages   # serve it at http://localhost:4322/Archgridstudio/
```

`scripts/build-pages-preview.mjs` rewrites every root-absolute URL to
`/Archgridstudio/`, points canonical/OG/JSON-LD URLs at the Pages host, adds
`.nojekyll`, and then **validates the result**: every internal link, image, font,
script and CSS `url()` must resolve inside the output tree, or the script exits 1.
`scripts/check-spec.mjs` refuses to grade a preview build, because its noindex and
empty sitemap are correct there and wrong for production.

Publishing is handled by `.github/workflows/pages.yml` on every push to `main` or to
the working branch. It needs **one** action from the repository owner, which a token
cannot do: **Settings → Pages → Build and deployment → Source: GitHub Actions**. After
that the site appears at `https://<owner>.github.io/Archgridstudio/`.

Note: GitHub only publishes Pages from a **private** repository on a paid plan. If the
setting is refused, either make the repository public (it contains no secrets — only
`php/private/.env.example`) or upgrade the account.

## Deployment in one paragraph

Run `npm run build:prod`, then upload `deploy/public_html/*` to `public_html/` and
`deploy/private/` as a **sibling** of `public_html/`. Create `private/.env` from the
example, import `private/database/schema.sql`, run `private/database/create-admin.php`
once from the Hostinger cron/CLI, then add the two cron entries. Full steps, rollback
and the go-live checklist are in **[DEPLOYMENT.md](DEPLOYMENT.md)**.

---

## Current state of the deliverable

The build is complete and verified as far as this offline sandbox allows. Two things
are deliberately **not** finished, because finishing them would mean inventing facts
or needing a browser/PHP runtime that does not exist here:

1. **18 company facts are still placeholders** (`__CONFIRM_*__`) — phone, email,
   WhatsApp, office address, hours, GSTIN/CIN, social URLs, grievance officer details,
   legal name, city, named reviewer. Until they are filled in, `npm run build:prod`
   refuses to produce a bundle, and the sections that depend on them stay hidden.
   See [CONTENT_TODO.md](CONTENT_TODO.md).
2. **Lighthouse and the PHP integration runs** need a browser and a PHP host. The
   exact commands and thresholds are in [AUDIT.md](AUDIT.md); everything measurable
   without them has been measured and recorded there.

Read next: [DECISIONS.md](DECISIONS.md) for every judgement call,
[CONTENT_INVENTORY.md](CONTENT_INVENTORY.md) for the route and content model,
[SECURITY.md](SECURITY.md), [SEO_PLAYBOOK.md](SEO_PLAYBOOK.md),
[LEGAL_REVIEW.md](LEGAL_REVIEW.md).
