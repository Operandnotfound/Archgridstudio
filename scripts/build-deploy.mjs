#!/usr/bin/env node
/**
 * Assembles the uploadable bundle.
 *
 *   deploy/
 *     public_html/        ← upload the CONTENTS to public_html on Hostinger
 *       index.html, about/, …, api/, admin/, _assets/, fonts/, images/
 *       .htaccess
 *     private/            ← upload as a SIBLING of public_html
 *       .env.example, lib/, cron/, vendor/, database/, logs/
 *
 * Refuses to ship unless the production checks have already passed.
 *
 *   node scripts/build-deploy.mjs            production bundle (no placeholders)
 *   node scripts/build-deploy.mjs --preview  review bundle, clearly stamped
 *                                            "do not publish", for staging runs
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const deploy = join(root, 'deploy');
const publicOut = join(deploy, 'public_html');
const privateOut = join(deploy, 'private');

if (!existsSync(dist)) {
  console.error('dist/ is missing — run the production build first.');
  process.exit(1);
}

const PREVIEW = process.argv.includes('--preview');

/**
 * Unresolved placeholders, from two places:
 *  - the config module, which is the source of truth for company facts;
 *  - any that survived into the built HTML/XML (they should not, but a bundle
 *    must never be assembled on the assumption that they did not).
 */
function configPlaceholders() {
  const source = readFileSync(join(root, 'src/config/site.config.ts'), 'utf8');
  return [...new Set([...source.matchAll(/'(__CONFIRM[A-Z0-9_]*)'?__/g)].map((m) => `${m[1]}__`))];
}

/** Any remaining __CONFIRM_*__ value in the shipped HTML blocks a prod bundle. */
function unresolvedPlaceholders(dir) {
  const hits = new Set();
  const scanHtml = (current) => {
    for (const entry of readdirSync(current)) {
      const full = join(current, entry);
      if (statSync(full).isDirectory()) {
        scanHtml(full);
      } else if (entry.endsWith('.html') || entry.endsWith('.xml')) {
        const text = readFileSync(full, 'utf8');
        for (const match of text.matchAll(/__CONFIRM_[A-Z0-9_]+__/g)) hits.add(match[0]);
      }
    }
  };
  scanHtml(dir);
  return [...hits];
}

/**
 * Two different things, treated differently:
 *
 *   leaked  — a placeholder that reached the shipped HTML/XML. That is a bug
 *             and blocks the bundle outright.
 *   unset   — a `__CONFIRM_*__` value still in the config. Every field like
 *             this is rendered only when `verified: true`, so it is simply
 *             absent from the site (no GSTIN line, no Instagram link). That is
 *             a complete site with less detail, not a broken one, so it is
 *             reported in READ-ME-FIRST.txt and does not block a deploy.
 */
const unsetFacts = configPlaceholders().sort();
const leaked = unresolvedPlaceholders(dist).sort();
if (leaked.length > 0 && !PREVIEW) {
  console.error('Refusing to build a production bundle — placeholders leaked into the shipped HTML:');
  for (const placeholder of leaked) console.error(`  ✖ ${placeholder}`);
  console.error('\nThis is a rendering bug, not a missing fact. Find the template that prints the raw value.');
  process.exit(1);
}
const placeholders = [...new Set([...unsetFacts, ...leaked])].sort();

if (existsSync(deploy)) rmSync(deploy, { recursive: true, force: true });
mkdirSync(publicOut, { recursive: true });
mkdirSync(privateOut, { recursive: true });

/* ---- 1. Static site ------------------------------------------------------ */
cpSync(dist, publicOut, { recursive: true });

/* ---- 2. Server-side PHP that lives in the document root ------------------ */
for (const entry of ['api', 'admin', 'healthz.php']) {
  cpSync(join(root, 'php/public_html', entry), join(publicOut, entry), { recursive: true });
}
cpSync(join(root, 'php/public_html/.htaccess'), join(publicOut, '.htaccess'));

/* ---- 3. Private sibling -------------------------------------------------- */
for (const entry of ['lib', 'cron', 'vendor', '.htaccess', '.env.example']) {
  cpSync(join(root, 'php/private', entry), join(privateOut, entry), { recursive: true });
}
mkdirSync(join(privateOut, 'database'), { recursive: true });
for (const entry of ['schema.sql', 'migrations', 'create-admin.php', 'reset-admin-password.php']) {
  cpSync(join(root, 'php/database', entry), join(privateOut, 'database', entry), { recursive: true });
}
mkdirSync(join(privateOut, 'logs'), { recursive: true });
writeFileSync(join(privateOut, 'logs', '.gitkeep'), '');
writeFileSync(join(privateOut, '.htaccess'), 'Require all denied\nOptions -Indexes\n');

/* ---- 4. Guardrails ------------------------------------------------------- */
const forbidden = ['.env', 'node_modules', '.git', '.DS_Store'];
const offenders = [];
const scan = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (forbidden.includes(entry)) offenders.push(join(dir, entry));
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) scan(full);
  }
};
scan(deploy);

if (offenders.length > 0) {
  console.error('Refusing to build the bundle — sensitive paths present:');
  for (const offender of offenders) console.error(`  ✖ ${offender}`);
  process.exit(1);
}

for (const required of [
  join(publicOut, 'index.html'),
  join(publicOut, 'sitemap.xml'),
  join(publicOut, 'robots.txt'),
  join(publicOut, '.htaccess'),
  join(publicOut, 'api', 'enquiry.php'),
  join(publicOut, 'admin', 'login.php'),
  join(publicOut, 'healthz.php'),
  join(privateOut, 'lib', 'bootstrap.php'),
  join(privateOut, '.env.example'),
  join(privateOut, 'database', 'schema.sql'),
]) {
  if (!existsSync(required)) {
    console.error(`Bundle incomplete: missing ${required.replace(root, '.')}`);
    process.exit(1);
  }
}

/* ---- 5. Bundle notes ----------------------------------------------------- */
writeFileSync(
  join(deploy, 'READ-ME-FIRST.txt'),
  [
    'ARCHGRID STUDIO — deployment bundle',
    '',
    ...(!PREVIEW && unsetFacts.length > 0
      ? [
          `Optional details not published (${unsetFacts.length}) — the site omits them cleanly:`,
          ...unsetFacts.slice(0, 20).map((placeholder) => `  • ${placeholder}`),
          '  Fill any of them in src/config/site.config.ts when the fact exists, then rebuild.',
          '',
        ]
      : []),
    ...(PREVIEW
      ? [
          '⚠ REVIEW BUNDLE — DO NOT PUBLISH AS-IS',
          '',
          `  ${placeholders.length} unresolved company fact(s) still in src/config/site.config.ts:`,
          ...placeholders.map((placeholder) => `    • ${placeholder}`),
          '  Fill them in src/config/site.config.ts, then run `npm run build:prod`.',
          '  This bundle is for staging review only.',
          '',
          '  The PHP side also needs private/.env before the enquiry form can send mail,',
          '  so an enquiry submitted from this bundle will store the record and queue mail.',
          '',
        ]
      : []),
    'public_html/   Upload the CONTENTS of this folder into your domain’s public_html.',
    'private/       Upload this folder so it sits NEXT TO public_html (same parent),',
    '               never inside it. Follow DEPLOYMENT.md step by step.',
    '',
    'Before uploading:',
    '  1. Copy private/.env.example to private/.env and fill every value.',
    '  2. Import private/database/schema.sql in phpMyAdmin.',
    '  3. After upload, run private/database/create-admin.php once from the CLI.',
    '',
    'Full instructions, cron entries, rollback and go-live checklist: DEPLOYMENT.md',
    '',
  ].join('\n'),
);

const sizeOf = (dir) => {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const info = statSync(full);
    total += info.isDirectory() ? sizeOf(full) : info.size;
  }
  return total;
};

console.log('Deploy bundle ready:');
console.log(`  deploy/public_html  ${(sizeOf(publicOut) / 1024 / 1024).toFixed(1)} MB`);
console.log(`  deploy/private      ${(sizeOf(privateOut) / 1024 / 1024).toFixed(1)} MB`);
console.log('  Upload public_html/* and the private/ sibling. See DEPLOYMENT.md.');
