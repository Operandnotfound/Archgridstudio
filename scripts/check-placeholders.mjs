#!/usr/bin/env node
/**
 * Placeholder + claim integrity check.
 *
 * Two classes of unfinished business, deliberately treated differently:
 *
 * BLOCKING — things that would be wrong to publish:
 *   - a `__CONFIRM_*__` string that reached rendered HTML,
 *   - a banned marketing claim,
 *   - unverified business data inside JSON-LD,
 *   - no contact route at all (neither email nor phone verified).
 *
 * ADVISORY — enrichment a small studio may legitimately not have yet
 * (GSTIN, CIN, WhatsApp, social profiles, street address, legal name, hours,
 * grievance officer). Absence is handled by the code: every one of these is
 * rendered only when `verified: true`, so an unset value leaves no trace in
 * the HTML. Publishing with only an email and a phone is a complete, honest
 * site; publishing with a blank or an invented value is not.
 *
 * Usage:
 *   node scripts/check-placeholders.mjs --fail    (build:prod)
 *   node scripts/check-placeholders.mjs --warn    (build:preview)
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv.includes('--fail') ? 'fail' : 'warn';

const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const GREEN = '\x1b[32m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

const configSource = readFileSync(join(root, 'src/config/site.config.ts'), 'utf8');

/* -------------------------------------------------------------------------- */
/* 1. Unresolved placeholders in config                                       */
/* -------------------------------------------------------------------------- */
const placeholderMatches = [...configSource.matchAll(/'(__CONFIRM[A-Z_]*)__'/g)].map((m) => m[1]);
const uniquePlaceholders = [...new Set(placeholderMatches)];

/** What each unset value costs, so the report reads as a to-do, not a wall. */
const COST = {
  __CONFIRM_LEGAL_NAME: 'the footer and contracts show the trading name instead',
  __CONFIRM_CITY: 'no city in JSON-LD or the contact page',
  __CONFIRM_ADDRESS: 'no street address published (fine for a studio that meets on site)',
  __CONFIRM_BUSINESS_HOURS: 'the chatbot says hours are confirmed on enquiry',
  __CONFIRM_GSTIN: 'no GSTIN line in the footer',
  __CONFIRM_CIN: 'no CIN line in the footer',
  __CONFIRM_WHATSAPP: 'no WhatsApp button; the phone number still works',
  __CONFIRM_INSTAGRAM_URL: 'no Instagram link',
  __CONFIRM_LINKEDIN_URL: 'no LinkedIn link',
  __CONFIRM_PINTEREST_URL: 'no Pinterest link',
  __CONFIRM_BEHANCE_URL: 'no Behance link',
  __CONFIRM_HOUZZ_URL: 'no Houzz link',
  __CONFIRM_GRIEVANCE_OFFICER_NAME: 'the privacy policy routes grievances to the studio email',
  __CONFIRM_GRIEVANCE_OFFICER_EMAIL: 'the privacy policy routes grievances to the studio email',
  __CONFIRM_GRIEVANCE_OFFICER_PHONE: 'the privacy policy routes grievances to the studio phone',
  __CONFIRM: 'a service has no in-house/partner delivery decision recorded',
};

/** A site with no way to reach the business must never ship. */
const verifiedValue = (key) => new RegExp(`${key}:\\s*\\{\\s*value:\\s*'[^_][^']*'\\s*,\\s*verified:\\s*true`).test(configSource);
const hasContactRoute = verifiedValue('phone') || verifiedValue('email');

/*
 * Confirmation flags that are booleans rather than placeholder strings. They are
 * listed separately so the report is honest about what is still a decision, not
 * just what is still a blank: the canonical domain, the delivery model for each
 * of the ten services, and the local-SEO opt-in.
 */
const pending = [];
if (!/canonicalHostVerified:\s*true/.test(configSource)) {
  pending.push('canonicalHostVerified — confirm the domain and that no other variant must stay live');
}
const deliveryPlaceholders = (configSource.match(/deliveryModel:\s*'__CONFIRM__'/g) ?? []).length;
if (deliveryPlaceholders > 0) {
  pending.push(`deliveryModel — ${deliveryPlaceholders} of 10 services still have no in-house/partner decision`);
}
if (!/realProjectsVerified:\s*true/.test(configSource)) {
  pending.push('portfolio.realProjectsVerified — optional; the gallery stays labelled "Concept Visuals" until real projects exist');
}

/* -------------------------------------------------------------------------- */
/* 2. Walk dist for leaked placeholders and banned claims                      */
/* -------------------------------------------------------------------------- */
const dist = join(root, 'dist');
const htmlFiles = [];
const walk = (dir) => {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const info = statSync(full);
    if (info.isDirectory()) {
      if (entry === '_assets' || entry === 'images' || entry === 'fonts') continue;
      walk(full);
    } else if (extname(entry) === '.html') {
      htmlFiles.push(full);
    }
  }
};
walk(dist);

const leaks = [];
const claims = [];
const BANNED = [
  /\baward[- ]winning\b/i,
  /\bno\.?\s*1\b/i,
  /\bbest in india\b/i,
  /\b\d+\+?\s*years? of experience\b/i,
  /\b[5-9]\d{2}\+?\s*(completed\s*)?projects\b/i,
  /\bguaranteed\s+(top|#1|first)\b/i,
  /\b100%\s+(satisfaction|guarantee)\b/i,
  /\blorem ipsum\b/i,
];

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const text = decode(html.replace(/<[^>]+>/g, ' '));
  if (text.includes('__CONFIRM')) leaks.push(file);
  for (const pattern of BANNED) {
    const hit = text.match(pattern);
    if (hit) claims.push([file, hit[0]]);
  }
}

/* -------------------------------------------------------------------------- */
/* 3. JSON-LD guards                                                           */
/* -------------------------------------------------------------------------- */
const verified = (name) => new RegExp(`${name}:\\s*\\{[^}]*verified:\\s*true`).test(configSource) || new RegExp(`${name}:\\s*\\{\\s*value:`).test(configSource) && new RegExp(`${name}:\\s*\\{[^}]*verified:\\s*true`).test(configSource);
const schemaIssues = [];
const homeHtml = existsSync(join(dist, 'index.html')) ? readFileSync(join(dist, 'index.html'), 'utf8') : '';

if (!verified('legalName') || !verified('address') || !verified('phone') || !verified('city')) {
  if (homeHtml.includes('HomeAndConstructionBusiness')) {
    schemaIssues.push('LocalBusiness schema is rendered while address/phone/city are unverified.');
  }
}
if (!verified('phone') && /"telephone"\s*:/.test(homeHtml)) {
  schemaIssues.push('JSON-LD contains a telephone value while phone is unverified.');
}
if (!verified('address') && /"streetAddress"\s*:/.test(homeHtml)) {
  schemaIssues.push('JSON-LD contains a street address while address is unverified.');
}
if (homeHtml.includes('aggregateRating') || homeHtml.includes('"Review"')) {
  schemaIssues.push('JSON-LD contains reviews or ratings, which are not permitted without verified data.');
}

/* -------------------------------------------------------------------------- */
/* Report                                                                      */
/* -------------------------------------------------------------------------- */
const lines = [];
const unresolved = uniquePlaceholders.length;

if (unresolved > 0) {
  lines.push(`${YELLOW}Optional details still unset: ${unresolved}${RESET}`);
  for (const name of uniquePlaceholders) {
    lines.push(`  ${YELLOW}•${RESET} ${name} — ${COST[name] ?? 'not published until confirmed'}`);
  }
} else {
  lines.push(`${GREEN}✔ All config values verified — no placeholders remain.${RESET}`);
}
if (!hasContactRoute) {
  lines.push(`${RED}No contact route: both email and phone are unverified.${RESET}`);
}

if (pending.length > 0) {
  lines.push(`${YELLOW}Decisions still open: ${pending.length}${RESET}`);
  for (const item of pending) lines.push(`  ${YELLOW}•${RESET} ${item}`);
}

if (leaks.length > 0) {
  lines.push(`${RED}Placeholders leaked into rendered HTML:${RESET}`);
  for (const file of leaks) lines.push(`  ${RED}✖${RESET} ${file.replace(root, '.')}`);
}

if (claims.length > 0) {
  lines.push(`${RED}Banned marketing claims found:${RESET}`);
  for (const [file, hit] of claims) lines.push(`  ${RED}✖${RESET} "${hit}" in ${file.replace(root, '.')}`);
}

if (schemaIssues.length > 0) {
  lines.push(`${RED}JSON-LD integrity issues:${RESET}`);
  for (const issue of schemaIssues) lines.push(`  ${RED}✖${RESET} ${issue}`);
}

const hardFailures = leaks.length + claims.length + schemaIssues.length + (hasContactRoute ? 0 : 1);
const printed = lines.join('\n');

if (mode === 'fail') {
  if (hardFailures > 0) {
    console.error(`${RED}Production build blocked.${RESET}\n${printed}`);
    console.error(
      `\n${DIM}Resolve every value in src/config/site.config.ts (set the real value and verified: true).${RESET}\n` +
        `${DIM}Preview builds are allowed to proceed with warnings: npm run build:preview${RESET}`,
    );
    process.exit(1);
  }
  console.log(printed);
  if (unresolved > 0 || pending.length > 0) {
    console.log(
      `${DIM}Advisory only: ${unresolved} optional detail(s) and ${pending.length} open decision(s) are unpublished, ` +
        `not wrong. Fill them in src/config/site.config.ts whenever the facts exist.${RESET}`,
    );
  }
  process.exit(0);
}

// Preview mode: warn only, but never allow actual leaks or banned claims.
if (hardFailures > 0) {
  console.error(`${RED}Preview blocked: content integrity failures.${RESET}\n${printed}`);
  process.exit(1);
}
console.warn(printed);
if (unresolved > 0) {
  console.warn(`${DIM}Preview build allowed. ${unresolved} optional detail(s) remain unpublished.${RESET}`);
}
