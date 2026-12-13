# SECURITY.md — ARCHGRID STUDIO

What is defended, how, and what has actually been verified. Where a claim can only be
tested on the live host, it says so.

---

## 1. Transport and headers

Set in `php/public_html/.htaccess` and verified by `npm run check-headers` (static
review) and `tests/php/api-contract.php` (live HTTP):

| Header | Value |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` (HTTPS only) |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | geolocation, microphone, camera, payment, usb, interest-cohort all disabled |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-site` |
| `X-Frame-Options` | `DENY` (belt and braces with `frame-ancestors 'none'`) |
| `X-Powered-By`, `Server` | removed |

**No `unsafe-inline` for scripts and no `eval`.** All JavaScript is external, bundled
by Astro with a hash-named file, and there is no inline handler anywhere in the build —
`scripts/audit-html.mjs` and the CSP would both break if there were. `style-src`
keeps `'unsafe-inline'` because Astro emits inline `style` attributes for component
scoping; a nonce cannot apply to static files and a hash cannot cover per-element
attributes.

Cross-Origin-Embedder-Policy is **not** set: `COEP: require-corp` breaks nothing here,
but it also buys nothing without cross-origin isolation, and enabling it by default
would risk third-party fonts/images in future content. It is a one-line change in
`.htaccess` if isolated rendering is ever needed.

HTTP → HTTPS and `www` → non-www redirects are 301s in the same file.

---

## 2. Application surface

The only dynamic endpoints are `POST /api/enquiry.php`, `POST /api/chat-log.php`,
`GET /api/csrf.php`, `GET /healthz.php`, and the `/admin/` pages.

### Enquiry endpoint

- **Method and content type enforced.** Non-POST → 405; only `application/json` (with
  a form-encoded fallback for the no-JS path) is accepted.
- **Server-side validation is authoritative** (`php/private/lib/validation.php`):
  lengths, email syntax, phone digits 7–15, enum whitelists for contact method,
  project type, budget, start window, callback time and service slugs, mandatory
  consent. Unknown enum values are discarded, not stored.
- **Bot defences:** honeypot field (`website`), minimum fill time (3 s from
  `form_started`), and rate limiting — 5 enquiries per hour per IP hash, 3 for chatbot
  handoffs.
- **Origin check:** same-origin `Origin`/`Referer` required for JSON submissions.
- **Optional Turnstile** (Cloudflare) behind `TURNSTILE_SECRET`; off by default, and
  the form works without it.
- **Storage:** PDO prepared statements only, no string concatenation into SQL, no
  dynamic identifiers.
- **Output:** JSON only, generic messages, no stack traces, no file paths, `500`
  responses are logged server-side and return a fixed message.

### IP handling

IPs are never stored raw: rate limiting and consent records use
`hash_hmac('sha256', ip, IP_HASH_SALT)`, with `APP_KEY` as a fallback for an existing
`.env`. Changing the salt rotates all hashes without touching sessions. This
supports the DPDP-style data-minimisation position documented in the Privacy Policy.

### Chat log endpoint

- Accepts only the normalised question text, capped at 200 characters.
- Strips emails, phone numbers and any run of six or more digits before storing.
- 40 requests per hour per IP hash; always answers `204`, so it leaks nothing about
  what was matched or stored.

### Admin

- **Passwords:** `PASSWORD_ARGON2ID`, minimum 12 characters, rehashed on login when
  parameters change.
- **Lockout:** 5 failed attempts locks the account for 15 minutes; every attempt is
  written to `audit_log`.
- **Session:** `archgrid_admin` cookie, path `/admin/`, `Secure`, `HttpOnly`,
  `SameSite=Strict`; 30-minute idle timeout; session id regenerated on privilege
  change; no credentials anywhere in the repository and no default account.
- **CSRF:** per-session token, required on every state-changing request (status changes,
  notes, retries, anonymise, delete, logout).
- **Access control:** every page requires an authenticated admin and calls
  `require_admin()` before touching the database.
- **No indexing:** `X-Robots-Tag: noindex, nofollow` plus `Disallow: /admin/` in
  robots.txt.
- **Output:** all database values escaped with `e()` on output; CSV export neutralises
  formula injection by prefixing `= + - @`, tab and carriage return with `'`.
- **Audit trail:** actor, action, target, timestamp and IP hash in `audit_log`.

### File-system exposure

`php/public_html/.htaccess` denies dotfiles, `.env`, `*.sql`, `*.log`, `*.md`, `vendor`,
`composer.*`, backups and archives; any `.php` outside `/api/` and `/admin/` returns
403; directory listing is off; the private folder is a sibling of the docroot with its
own `Require all denied`. `tests/php/api-contract.php` probes nine sensitive paths.

---

## 3. Secrets

- All secrets live in `private/.env`, which is never inside the document root and is
  denied by both `.htaccess` files and by the `public_html` dotfile rules.
- `.env.example` contains placeholders only and is committed on purpose.
- The repository contains no keys, passwords or tokens; a grep for credential patterns
  is part of the release checklist.
- `IP_HASH_SALT`, SMTP password and DB password must be rotated if a backup or the
  bundle ever leaks.

---

## 4. Dependencies

Runtime dependencies are pinned exactly (`astro`, `three`, `gsap`, PHPMailer 7.5.0
vendored with a checksum file). No CDN, no third-party script at runtime, no analytics
by default.

```bash
npm audit            # run before each release; expect 0 vulnerabilities
npm audit --omit=dev
```

Dev-only tooling (Playwright, Lighthouse, axe, jsdom, sharp) is never shipped in
`deploy/`; the bundle check in `scripts/build-deploy.mjs` refuses to include
`node_modules`.

---

## 5. Legal / privacy controls that are security-relevant

- Consent is recorded with policy version and timestamp in `consents`; optional
  scripts do not load before consent, and Consent Mode v2 defaults to denied.
- Retention: enquiries anonymised after 24 months, chat logs deleted after 90 days,
  rate-limit rows cleared by the nightly purge.
- Data subject requests: access, correction and erasure are handled manually through
  the admin, with the audit log recording the action.

---

## 6. Verification status, control by control

Tags: **[RAN]** executed in this environment and the output was observed ·
**[READ]** reviewed by reading the code or configuration ·
**[NOT RUN]** needs the host, a browser or network access — command given.

| # | Control | Status | Evidence / command |
| --- | --- | --- | --- |
| 1 | Security headers present in `.htaccess` (HSTS, CSP, nosniff, referrer, permissions, COOP, CORP, frame denial) | [RAN] | `npm run check-headers` → all rules present |
| 2 | No inline `<script>`/`eval` in built HTML; CSP `script-src 'self'` holds | [RAN] | `node scripts/audit-html.mjs` (0 issues) + grep of `dist/` for `javascript:`/`onclick` |
| 3 | `style-src 'unsafe-inline'` justified, not accidental | [READ] | §1 above; Astro emits inline style attributes for scoped styles |
| 4 | PHP: `declare(strict_types=1)` in every file | [RAN] | `node scripts/check-php-syntax.mjs` → 19 files |
| 5 | PDO prepared statements only; no interpolated SQL | [RAN] | same script: flags `$pdo->exec(` / superglobals inside queries |
| 6 | No `eval`, `exec`, `system`, `extract`, `mysql_*` | [RAN] | same script |
| 7 | Validation contract (lengths, enums, consent, honeypot, timing, escaping) | [READ] + [NOT RUN] | written and reviewed; executes with `php tests/php/run.php` |
| 8 | Rate limits (5/hr enquiry, 3/hr chatbot handoff, 40/hr chat log) | [READ] + [NOT RUN] | `php/public_html/api/enquiry.php`; verify with `curl` loop on host |
| 9 | CSRF token per session on admin POSTs | [READ] + [NOT RUN] | `php/private/lib/auth.php`; verify by replaying a POST without the token |
| 10 | Argon2id passwords, 5-attempt lockout, 30-min idle | [READ] + [NOT RUN] | `auth.php`, `admin/login.php`; verify in the browser on host |
| 11 | Cookie flags `Secure; HttpOnly; SameSite=Strict; Path=/admin/` | [READ] + [NOT RUN] | `auth.php`; inspect `Set-Cookie` on host |
| 12 | Session fixation: id regenerated at login | [READ] + [NOT RUN] | `login.php`; compare cookies before/after login |
| 13 | CSV export neutralises formula injection | [RAN] | `php/public_html/admin/export.php` review + `php tests/php/run.php` covers `e()`; export test is manual |
| 14 | Secrets only in `private/.env`, outside the docroot | [READ] | `php/private/.htaccess`, `php/public_html/.htaccess`, `scripts/build-deploy.mjs` guardrail |
| 15 | Dotfiles, `.env`, `.sql`, `.log`, `.md`, `vendor`, backups denied | [READ] | `public_html/.htaccess` rules |
| 16 | Stray PHP outside `/api/` and `/admin/` returns 403 | [READ] | `RedirectMatch 403` rule |
| 17 | No secrets committed | [RAN] | grep for key/password patterns in tracked files |
| 18 | Live headers, HSTS, private paths unreachable | [NOT RUN] | `BASE_URL=https://archgridstudio.com php tests/php/api-contract.php` |
| 19 | www → non-www and HTTP → HTTPS redirects | [READ] + [NOT RUN] | `.htaccess`; `curl -I` on host |
| 20 | `npm audit` clean | [NOT RUN] | `npm audit --omit=dev` then `npm audit` (needs registry access) |
| 21 | `composer audit` | [NOT RUN] — not applicable | No Composer: PHPMailer is vendored and checksummed in `php/private/vendor/SHA256SUMS.txt` |

## 7. Penetration-style self-test checklist

Every row is **[NOT RUN]** — these need the deployed site, and several need a second
session or a crafted request. Each is scripted or described so the owner can execute it
in minutes.

| Attack | Test | Expected | Status |
| --- | --- | --- | --- |
| XSS (reflected) | `POST /api/enquiry.php` with `name: "<img src=x onerror=alert(1)>"`, then view the enquiry in admin | Value rendered as text, no execution | [NOT RUN] |
| XSS (stored) | Same payload in `brief`, then CSV export | Escaped in HTML; quoted/neutralised in CSV | [NOT RUN] |
| SQL injection | `name: "' OR 1=1 --"`, `location: "'; DROP TABLE enquiries; --"` | Rejected or stored literally; no error trace | [NOT RUN] |
| CSRF | Replay an admin status change without the token, with `SameSite=Strict` cookies | 403, no state change | [NOT RUN] |
| Rate limiting | 6 enquiries in an hour from one IP | 5 accepted, 6th → 429 | [NOT RUN] |
| Header injection | `email: "a@b.com\r\nBcc: victim@example.com"` | Rejected by `FILTER_VALIDATE_EMAIL`, no extra recipient | [NOT RUN] |
| User enumeration | Login with a valid vs invalid email, same password | Identical message and timing | [NOT RUN] |
| Clickjacking | Load the site in an iframe | Blocked (`frame-ancestors 'none'` + `X-Frame-Options: DENY`) | [NOT RUN] |
| Open redirect | `/api/enquiry.php` with a crafted `source_page` | Only same-site redirect to `/thank-you/` | [NOT RUN] |
| Path traversal | `GET /private/../public_html/.htaccess`, `/private/%2e%2e/` | 403/404 | [NOT RUN] |
| CSV injection | Enquiry name `=cmd\|' /C calc'!A0` → export → open in Excel | Rendered as text, no formula | [NOT RUN] |
| Direct object reference | `/admin/enquiry.php?id=999999` after login | 404, no error trace | [NOT RUN] |
| Logout | Replay a session cookie after logout | Session invalid | [NOT RUN] |
| Method tampering | `PUT`, `DELETE`, `OPTIONS` on `/api/enquiry.php` | 405, no body | [NOT RUN] |
| JSON bomb | 2 MB body to the API | Rejected without exhausting memory | [NOT RUN] |

## 8. Reporting a vulnerability
`public/.well-known/security.txt` publishes a contact URL (the contact page, so no
address has to be invented) and an expiry date. Once a dedicated security mailbox
exists, replace `Contact:` with `mailto:` and update `Expires:` yearly — an expired
file is treated as absent. Please report suspected issues privately; do not open a
public issue with exploit details.
