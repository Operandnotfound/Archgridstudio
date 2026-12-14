# ABUSE & LOAD — what is protected, what is not

Two different surfaces, two different answers.

## 1. The static site (GitHub Pages)

`dist/` is static HTML with hashed assets. There is no dynamic endpoint on the
Pages host, so "DDoS" here means bandwidth and cache behaviour, not CPU:

- All HTML is CDN-served; the only origin cost is the Pages deploy.
- Fonts and images are local files with long cache lives (`_headers` /
  `_astro` hashing). No third-party calls happen before consent
  (`src/scripts/consent.ts`) — nothing leaks the visitor's IP upstream until a
  category is accepted.
- No page accepts input that is processed server-side on Pages; the forms post
  to the PHP origin (below).

## 2. The PHP origin (`php/public_html/`)

| endpoint | control in source | limit |
| --- | --- | --- |
| `api/enquiry.php` | CSRF double-submit (`api/csrf.php`), honeypot field, per-IP `rate_limit()` | 5/hour, 3/hour for chatbot-sourced |
| `api/chat-log.php` | normalised, truncated query only, no PII | 40/hour per IP |
| `api/csrf.php` | issues/refreshes token only | none needed |
| `admin/*` | session login, no public writes | — |

Rate limiting is file/session based inside the PHP host — it holds for a single
node but **not** for a botnet across IPs. The honest statement is: the app
survives casual abuse and simple scripted floods; it has no WAF, no CAPTCHA and
no CDN in front of the PHP origin. That is a hosting decision, not a code one:

1. Put the PHP origin behind Cloudflare (or the host's WAF) with a rate-limit
   rule on `/api/*`, e.g. 20 requests/min per IP, challenge above it.
2. Keep Pages as the public site; never expose the PHP origin's admin paths
   without an IP allowlist or basic auth.
3. Server-side caps already exist; the CDN rule is what stops a distributed
   flood before it reaches PHP.

## What the code refuses to do

- No third-party analytics or fonts on first paint.
- The chatbot matcher runs entirely in the browser
  (`src/lib/chatbot-matcher`); the only network call is the optional unmatched
  query log, capped at 200 characters and stripped of punctuation.
- `fetch` failures in the chat are swallowed — logging can never break the UI.

## Verification

- `tests/php/run.php` covers the enquiry contract, including the rate-limit
  branch; run it on the PHP host (`php tests/php/run.php`).
- `npm run audit:html` fails the build if a page gains an unintended
  `target="_blank"` without `rel` or an inline handler.
- A load test is **NOT RUN**: there is no PHP runtime in this workspace, so no
  number here is a throughput claim.
