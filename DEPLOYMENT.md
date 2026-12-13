# DEPLOYMENT.md — Hostinger, step by step

Target: **Hostinger shared hosting (hPanel)**, PHP 8.2+, MySQL, no SSH, no Node, no
Composer, no Docker. Everything below happens in hPanel, phpMyAdmin and your file
manager.

Follow the steps in order. Each one states what you should see before moving on.

---

## 0. Before you start

You need:

- hPanel access to the domain (`archgridstudio.com`, or the domain you confirmed).
- PHP 8.2 or newer selected for the domain.
- A MySQL database + user.
- The mailbox you will send from and the inbox that should receive enquiries, with
  SMTP credentials for `smtp.hostinger.com:465`.
- The `deploy/` bundle created by `npm run build:prod` on your machine.

Check the bundle first:

```
deploy/
  READ-ME-FIRST.txt
  public_html/        ← website + api/ + admin/ + .htaccess
  private/            ← PHP library, cron, vendor, database, logs
```

If `READ-ME-FIRST.txt` says **“REVIEW BUNDLE — DO NOT PUBLISH AS-IS”**, stop: the site
still contains unresolved `__CONFIRM_*__` placeholders. Fill them in
`src/config/site.config.ts` (see CONTENT_TODO.md), run `npm run build:prod` again, and
only then continue.

---

## 1. PHP version and extensions

hPanel → **Advanced → PHP Configuration**:

1. Set PHP to **8.2** or **8.3**.
2. Enable: `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `json`, `zlib`.
3. `mail()` may stay disabled — the site sends through SMTP, not `mail()`.

**Check:** the PHP Configuration page lists 8.2+ as active.

---

## 2. Database

hPanel → **Databases → MySQL Databases**:

1. Create a database, e.g. `u123456_archgrid`.
2. Create a user with a long random password; grant it all privileges on that database.
3. Note host (`localhost`), database name, user and password.

Then import the schema:

1. hPanel → **Databases → phpMyAdmin** → select the database.
2. **Import** → choose `private/database/schema.sql` → **Go**.
3. Confirm the tables: `enquiries`, `consents`, `chat_unmatched`, `rate_limits`,
   `admin_users`, `audit_log`, `schema_migrations`.

**Check:** all seven tables exist and `enquiries` is empty.

> `migrations/0001_baseline.sql` is the same schema captured as a versioned baseline.
> Fresh installs import `schema.sql`; the migrations folder is for future changes and
> is documented in `private/database/migrations/README.md`.

---

## 3. Upload the files

Using hPanel **Files → File Manager** (or FTP):

1. Upload the **contents** of `deploy/public_html/` into `public_html/`.
   Result: `public_html/index.html`, `public_html/.htaccess`, `public_html/api/`,
   `public_html/admin/`, `public_html/_assets/`, `public_html/fonts/`, …
2. Upload `deploy/private/` so it sits **next to** `public_html/`, at the same level —
   **never inside it**:

```
/home/u123456/
  domains/archgridstudio.com/public_html/   ← site
  domains/archgridstudio.com/private/       ← library, cron, vendor
```

> If your plan puts `public_html/` directly under the account root, then `private/`
> goes there too: `/home/u123456/public_html/` and `/home/u123456/private/`.
> `private/` must be reachable by PHP, but never by the web — its `.htaccess` denies
> everything and `public_html/.htaccess` also blocks any path containing `private`.

3. Make sure hidden files are visible in File Manager, so `.htaccess` and
   `.well-known/` are actually uploaded.

**Check:** `https://archgridstudio.com/` shows the site; opening
`https://archgridstudio.com/private/.env` returns **403 or 404**.

---

## 4. Configure `private/.env`

Copy `private/.env.example` to `private/.env` and fill it in:

```ini
# --- required -------------------------------------------------------------
APP_ENV=production
APP_URL=https://archgridstudio.com
APP_KEY=…                  # 64 random hex characters; signs nothing user-visible but rotates IP hashes
IP_HASH_SALT=…             # 32+ random characters; salts IP and user-agent hashes

DB_HOST=localhost
DB_PORT=3306
DB_NAME=u123456_archgrid
DB_USER=u123456_archgrid
DB_PASS=…

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_ENCRYPTION=ssl
SMTP_USER=studio@archgridstudio.com
SMTP_PASS=…
MAIL_FROM=studio@archgridstudio.com
MAIL_FROM_NAME=ARCHGRID STUDIO
MAIL_TO_COMPANY=studio@archgridstudio.com

RETENTION_MONTHS=24
CHAT_RETENTION_DAYS=90

# --- optional -------------------------------------------------------------
TURNSTILE_SECRET=          # leave empty; Turnstile stays off
```

This block is copied from `php/private/.env.example`, which is the single source of
truth for the names. If you add a key, add it there too.

Rules:

- Generate `IP_HASH_SALT` with a password manager (32+ characters).
- `MAIL_TO_COMPANY` is the inbox that receives enquiries. It may equal `MAIL_FROM`.
- Leave `TURNSTILE_SECRET` empty unless you have keys; the honeypot, minimum fill time
  and rate limits work without it.
- File permissions: `private/.env` → **600** if your plan allows, otherwise 644.
- Never put `.env` inside `public_html/`.

**Check:** `https://archgridstudio.com/healthz.php` returns `200` with
`{"status":"ok"}` and nothing else.

---

## 5. Create the admin account

There are no default credentials. Create the first admin once, from the file manager’s
terminal or the hPanel **Cron Jobs → Run now** entry, or by temporarily visiting the
script from the CLI:

```bash
php /home/u123456/domains/archgridstudio.com/private/database/create-admin.php
```

It prompts for an email and a password (minimum 12 characters), writes an
argon2id hash, and **deletes itself** on success.

- If you cannot run CLI: create the account locally with the same script against a
  local PHP, then insert the generated row into `admin_users` through phpMyAdmin.
- If the script refuses to run, an admin already exists — use
  `reset-admin-password.php` instead.

**Check:** `https://archgridstudio.com/admin/` shows the login form, and the file
`private/database/create-admin.php` is gone.

---

## 6. Cron jobs

hPanel → **Advanced → Cron Jobs**. Add both, using the PHP binary path hPanel shows
(usually `/usr/bin/php` or `php`):

```
*/15 * * * * /usr/bin/php /home/u123456/domains/archgridstudio.com/private/cron/retry-emails.php >> /home/u123456/domains/archgridstudio.com/private/logs/cron.log 2>&1
15 2 * * *   /usr/bin/php /home/u123456/domains/archgridstudio.com/private/cron/purge.php >> /home/u123456/domains/archgridstudio.com/private/logs/cron.log 2>&1
```

- `retry-emails.php` retries up to 25 failed sends per run, giving up after 6 attempts
  or 30 days.
- `purge.php` anonymises enquiries older than `RETENTION_MONTHS` (24), deletes chat logs
  older than `CHAT_RETENTION_DAYS` (90), clears expired rate-limit rows, and keeps the
  audit trail.

**Check:** after the first 15 minutes, `private/logs/cron.log` exists and contains a
timestamped run with no errors.

---

## 7. HTTPS, domain and redirects

hPanel → **Security → SSL**:

1. Install the free SSL certificate for the domain and `www`.
2. Enable **Force HTTPS**.

`.htaccess` already redirects `www` → non-www and HTTP → HTTPS with 301s, so nothing
else is needed. Confirm the canonical host matches `src/config/site.config.ts`
(`canonicalHost`), which is baked into canonicals, sitemap and JSON-LD.

**Check:**

```bash
curl -I http://archgridstudio.com/           # 301 → https://archgridstudio.com/
curl -I https://www.archgridstudio.com/      # 301 → https://archgridstudio.com/
curl -I https://archgridstudio.com/          # 200, with CSP and HSTS
```

---

## 8. Verify the deployment

Run these in order; all must pass before you announce the site.

```bash
# 1. Static + real-browser checks against the live host
npm run smoke-test -- https://archgridstudio.com
BASE_URL=https://archgridstudio.com php tests/php/api-contract.php
node scripts/check-headers.mjs --live https://archgridstudio.com

# 2. Lighthouse on the live site
CHROME_PATH=/path/to/chrome npm run audit
```

Then do the manual pass, which needs a real inbox and a database:

| # | Test | Expected |
| --- | --- | --- |
| 1 | Submit the enquiry form as a visitor | Redirect to `/thank-you/?ref=…`, row in `enquiries`, `email_status='sent'` |
| 2 | Check both inboxes | Owner notification + visitor acknowledgement, correct reply-to |
| 3 | Submit with JS disabled | Same result via the native POST fallback |
| 4 | Break SMTP (wrong password), submit | Page still works, `email_status='failed'`, retry cron fixes it within 15 min |
| 5 | Log in at `/admin/` | Enquiry listed, search and status filter work |
| 6 | Five wrong passwords | Account locks for 15 minutes, `audit_log` records it |
| 7 | Idle 30 minutes in admin | Session expires, back to login |
| 8 | Export CSV, open in a spreadsheet | Values are not executed as formulas |
| 9 | Anonymise an enquiry | Personal fields replaced, row retained for reporting |
| 10 | Ask the assistant an unknown question | Fallback with three chips + link to the form; row in `chat_unmatched` |
| 11 | Reject cookies, reload | No optional script loads; banner stays closed |
| 12 | Try `/private/.env`, `/php/database/schema.sql`, `/.git/config` | 403 or 404 |

---

## 9. Going live checklist

- [ ] `npm run build:prod` completed with **zero** unresolved placeholders.
- [ ] `src/config/site.config.ts` values match what you entered in `.env`
      (phone, email, city) so the page and the mail headers agree.
- [ ] `canonicalHost`, `siteUrl` and SSL agree on non-www + HTTPS.
- [ ] Schema imported; database user is not `root`.
- [ ] `private/.env` filled, not world-readable, not inside `public_html`.
- [ ] `create-admin.php` deleted itself; admin password is in your password manager.
- [ ] Both cron jobs listed and their log file is being written.
- [ ] `healthz.php` returns 200; unknown PHP under `public_html` returns 403.
- [ ] Smoke test, API contract and header check pass.
- [ ] Lighthouse scores meet the thresholds in AUDIT.md.
- [ ] Privacy Policy, Terms, Cookie Policy and Disclaimer reviewed by a lawyer
      (see LEGAL_REVIEW.md) and the policy version updated if anything changed.
- [ ] Google Search Console verified, `sitemap.xml` submitted, and the
      “thank-you” page confirmed as noindex.

---

## 10. Rollback

The bundle is static, so rollback is a file operation:

1. **Before each deploy**, download the current `public_html/` (or use hPanel’s
   backup) to `backup-YYYY-MM-DD/`.
2. To roll back: delete the contents of `public_html/`, upload the previous backup,
   and keep `private/` as it is — it only changes when the PHP code changes.
3. If a database migration was part of the release, restore the database from the
   phpMyAdmin export you took immediately before importing.
4. Clear the hPanel **LiteSpeed cache** if it is enabled.

The site holds no generated state in `public_html/` — uploads, logs and `.env` all
live in `private/` — so a rollback never loses enquiries.

---

## 11. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| 500 on every PHP page | `.env` missing or unparseable | Check `private/.env` exists and has no quotes/spaces around values |
| `/healthz.php` returns 503 | Database connection failing | Recheck `DB_*` values; confirm the user is granted on that database |
| Enquiries stored but no email | SMTP credentials or port | Use `smtp.hostinger.com`, port 465, `SMTP_ENCRYPTION=ssl`; check `email_status` and `private/logs` |
| Form returns 429 | Rate limit hit (5/hour per IP) | Expected; wait, or raise the limit in `api/enquiry.php` |
| `/admin/` shows a blank page | PHP fatal in an include | Check hPanel → **Advanced → Error Log** |
| Assets 404 after upload | Hidden files skipped | Re-upload with “show hidden files” enabled |
| Site shows `__CONFIRM_*__` | Preview bundle published | Rebuild with `npm run build:prod` after filling config |
| Cron never runs | Wrong PHP path | Copy the exact command hPanel offers in the Cron UI |


---

## 10. Optional: the GitHub Pages client preview

This is not the production deployment — it is a shareable, static copy for review.

1. Confirm `npm run build:pages` succeeds locally (`preview-pages/` is produced and
   validated).
2. Repository → **Settings → Pages → Source: GitHub Actions**.
3. Push to `main` (or run the “Client preview (GitHub Pages)” workflow manually).
4. The URL is `https://<owner>.github.io/Archgridstudio/`.

What differs from production: noindex everywhere, empty sitemap, disallow-all
robots.txt, demonstration-only enquiry form, preview badge. No database, SMTP, cron or
PHP is involved. Never treat the preview URL as the live site, and never point the
canonical domain at it.
