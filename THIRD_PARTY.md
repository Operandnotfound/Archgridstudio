# THIRD_PARTY.md — licences, versions and what was actually reused

Everything the site needs at runtime is either first-party or permissively licensed and
self-hosted. No CDN, no third-party script, no external font service, no API call.

---

## 1. Runtime dependencies (shipped in the built site)

| Package | Version (pinned) | Licence | How it is used | Verify |
| --- | --- | --- | --- | --- |
| `astro` | 7.4.1 | MIT | Static build, islands, content collections | `npm ls astro` |
| `three` | 0.187.0 | MIT | WebGL scene, dust hologram, gallery planes, Zero-G | `npm ls three` |
| `gsap` | 3.15.1 | GSAP Standard “no charge” licence (free for this use; not OSI) | ScrollTrigger timeline for the spiral and reveals | `npm ls gsap` — read the licence before any commercial redistribution of the library itself |

GSAP is the only runtime dependency whose licence is not an OSI licence. It is used
under GSAP's standard no-charge licence for a public website; the library is bundled as
a lazily-loaded chunk and its licence header is preserved by the bundler. If the owner
prefers to avoid it entirely, the spiral and reveals degrade to the CSS fallbacks — the
site remains fully functional (recorded as D10 in `DECISIONS.md`).

## 2. Fonts (self-hosted, OFL 1.1)

| Family | Files | Licence file |
| --- | --- | --- |
| Cormorant Garamond | `cormorant-garamond-{400,400i,500,600}.woff2` | `public/fonts/CormorantGaramond-OFL.txt` |
| Jost | `jost-{300,400,500}.woff2` (subset present) | `public/fonts/Jost-OFL.txt` |
| IM Fell English SC | `im-fell-english-sc-400.woff2` | `public/fonts/IMFellEnglishSC-OFL.txt` |

The WOFF2 binaries come from the pinned `@fontsource/*` packages (build-time only,
`5.2.5`), copied into `public/fonts/` by `scripts/fetch-fonts.mjs`. The full OFL text
sits beside them and ships in `deploy/public_html/fonts/`. No Google Fonts request is
ever made at runtime.

## 3. Backend

| Component | Version | Licence | Notes |
| --- | --- | --- | --- |
| PHPMailer | 7.5.0 (vendored) | LGPL-2.1 (see `php/private/vendor/phpmailer/phpmailer/LICENSE`) | Three source files only (`PHPMailer.php`, `SMTP.php`, `Exception.php`), checksummed in `SHA256SUMS.txt`. Unmodified. |

The PHP application code itself (api, admin, lib, cron, database) is first-party, written
for this project.

## 4. Build and test tooling (never shipped)

| Package | Version | Licence | Purpose |
| --- | --- | --- | --- |
| `typescript` | 6.0.3 | Apache-2.0 | Type checking |
| `@astrojs/check` | 0.9.12 | MIT | `astro check` |
| `sharp` | 0.35.6 | Apache-2.0 | Image pipeline (AVIF/WebP/JPEG) |
| `@playwright/test` | 1.66.0 | Apache-2.0 | e2e suite |
| `lighthouse` | 13.8.0 | Apache-2.0 | Performance/SEO audit |
| `axe-core` | 4.11.0 | MPL-2.0 | Accessibility audit |
| `jsdom` | 27.0.0 | MIT | Runs axe over the built HTML |
| `@types/three` | 0.187.0 | MIT | Types only |

`deploy/` is assembled from `dist/`, `php/public_html/` and `php/private/` only.
`scripts/build-deploy.mjs` refuses to include `node_modules`, so no build tooling
reaches the server.

## 5. Design references — what was and was not reused

The brief named three references. No code, layout, asset or image was copied from any of
them.

| Reference | What was taken | What was not |
| --- | --- | --- |
| bencho.dev (React micro-interaction blocks, MIT subset) | Interaction *ideas* only: press physics, magnetic hover feel, drag-with-inertia, carousel-on-turntable. All re-implemented in vanilla TypeScript and CSS because this stack has no React. | No React, no framer-motion, no copied component code. Nothing to attribute because no code was adapted. |
| collectui.com | Pattern research only (form layouts, empty states, focus treatment). | No markup, CSS, imagery or copy. Those designs belong to their authors. |
| motionsites.ai, inspora.design | Motion language research only (timing, easing, restraint). | No code, assets or layouts. |

**Navigation caveat, stated plainly:** these sites were not opened during this build —
the environment had no general web access. The interactions implemented here are
well-known patterns reproduced from first principles (drag inertia, magnetic buttons,
pinned scroll sequences), not transcriptions of those sites. Nothing in the codebase
claims otherwise.

## 6. Imagery

The nine photographs in `public/images/source/` are AI-generated illustrative visuals
supplied with the project brief. They are labelled “Illustrative concept visual”
wherever they appear and are never presented as completed client projects. No stock
imagery, no third-party photographs, no copied illustrations are used.

All ornament — manuscript borders, Greek-key dividers, laurels, botanical line art, the
hand cursor, the hologram geometry — is original SVG or shader work authored in this
repository (`src/components/*.astro`, `src/webgl/scene.ts`, `src/styles/*`).

## 7. Licence audit commands

```bash
npm ls --all --json                      # dependency tree
npx license-checker --summary            # optional: per-licence counts
grep -R "SPDX\|Licence\|License" -n php/private/vendor/phpmailer/phpmailer/LICENSE
```

The only licence that needs a business decision before launch is GSAP (§1). Everything
else is MIT, Apache-2.0, LGPL-2.1, MPL-2.0 or OFL — all permissive for this use.
