# PHP tests

The backend is plain PHP 8.2 with PDO and PHPMailer — no framework, no Composer on
the server. These two scripts cover it without needing a local web server setup.

## 1. Validation contract (no database)

```bash
php tests/php/run.php
```

Exercises `php/private/lib/validation.php`: required fields, length boundaries,
phone rules per contact method, enum whitelists, consent values, honeypot,
minimum fill time, attribution sanitising and HTML escaping. Exit code is 0 only
when every check passes, so it can gate a deploy.

Also run the whole tree through the linter:

```bash
for f in $(find php tests/php -name '*.php'); do php -l "$f"; done
node scripts/check-php-syntax.mjs
```

## 2. HTTP contract (against a real host)

```bash
BASE_URL=https://staging.example.com php tests/php/api-contract.php
```

Checks security headers, CSP, HSTS, the enquiry endpoint's method handling and
error shape, chat-log, that `/private/`, `.env`, SQL and dotfiles are unreachable,
the admin gate, robots and sitemap, and the www → non-www redirect. It is
read-only: it never submits a valid enquiry, so it writes nothing and sends no
mail.

## 3. What still has to be checked by hand

The following need a database, SMTP credentials and an inbox, so they are on the
post-deploy checklist in `DEPLOYMENT.md` rather than in automated tests:

- a real enquiry lands in `enquiries` with `email_status='sent'`;
- the owner notification and the client acknowledgement both arrive, with the
  correct reply-to;
- killing SMTP (wrong password in `.env`) leaves `email_status='failed'` and the
  retry cron picks it up on the next 15-minute run;
- login lockout after five failures, and the 30-minute idle timeout;
- CSV export opens in a spreadsheet without formula execution;
- `cron/purge.php` anonymises a record older than the retention period;
- `database/create-admin.php` refuses to run a second time.
