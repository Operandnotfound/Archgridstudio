#!/usr/bin/env node
/**
 * guard-css.mjs — permanent lessons L1 and L4, enforced.
 *
 * The build's CSS minifier drops an individual property (`translate`, `scale`,
 * `rotate`) when the same rule also declares `transform`. Two centred panels in
 * this project used exactly that pairing, so they rendered pinned to
 * `left: 50%` with no centring shift — half off-screen. This guard makes that
 * class of bug impossible to reintroduce and checks the built artefact, not
 * just the source, because the loss happens during minification.
 *
 *   node scripts/guard-css.mjs                      # source + dist/_assets
 *   node scripts/guard-css.mjs --build preview-pages
 *
 * Checks
 *   A1  no rule declares transform together with translate/scale/rotate
 *   A2  every translate/scale/rotate declaration in source survives the build
 *   A3  no font-size resolves below 12px (0.75rem)
 *   A4  every literal z-index comes from the token map
 *
 * Exit 0 clean, exit 1 on any violation, exit 2 if a required input is missing.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const buildDir = args.includes('--build') ? args[args.indexOf('--build') + 1] : 'dist';
const assetDir = join(buildDir, '_assets');
const STYLE_DIR = 'src/styles';
const MIN_FONT_PX = 12;
const INDIVIDUAL = ['translate', 'scale', 'rotate'];

if (!existsSync(STYLE_DIR)) {
  console.error('guard-css: src/styles is missing');
  process.exit(2);
}
if (!existsSync(assetDir)) {
  console.error(`guard-css: ${assetDir} is missing. Run a build first (npx astro build).`);
  process.exit(2);
}

/* ------------------------------------------------------------------ parse */

/** Walks a stylesheet and returns rules with selector, declarations and line. */
function parseCss(css) {
  const rules = [];
  let i = 0;
  let line = 1;
  const stack = [];

  while (i < css.length) {
    const char = css[i];
    if (char === '\n') {
      line += 1;
      i += 1;
      continue;
    }
    if (css.startsWith('/*', i)) {
      const end = css.indexOf('*/', i + 2);
      const chunk = css.slice(i, end === -1 ? css.length : end + 2);
      line += (chunk.match(/\n/g) || []).length;
      i = end === -1 ? css.length : end + 2;
      continue;
    }
    if (char === '}') {
      stack.pop();
      i += 1;
      continue;
    }
    const open = css.indexOf('{', i);
    if (open === -1) break;
    const prelude = css.slice(i, open).trim();
    const close = matchBrace(css, open);
    if (close === -1) break;
    const body = css.slice(open + 1, close);
    const startLine = line;
    line += (css.slice(i, close).match(/\n/g) || []).length;

    if (prelude.startsWith('@')) {
      if (/^@(media|supports|layer|container)/.test(prelude)) {
        stack.push(prelude);
        // Descend into the block, keeping the at-rule on the stack.
        for (const rule of parseCss(body)) {
          rule.at = stack.slice();
          rule.line = startLine + rule.line - 1;
          rules.push(rule);
        }
      }
      // @keyframes and @font-face bodies are not selector rules.
      i = close + 1;
      continue;
    }

    const decls = parseDeclarations(body);
    rules.push({ selector: normaliseSelector(prelude), decls, line: startLine, at: stack.slice() });
    i = close + 1;
  }
  return rules;
}

function matchBrace(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseDeclarations(body) {
  const out = [];
  for (const piece of body.split(';')) {
    const index = piece.indexOf(':');
    if (index === -1) continue;
    const prop = piece.slice(0, index).trim().toLowerCase();
    const value = piece.slice(index + 1).trim();
    if (prop && value) out.push({ prop, value });
  }
  return out;
}

const normaliseSelector = (selector) => selector.replace(/\s+/g, ' ').replace(/\s*([>+~,])\s*/g, '$1').trim();

// Walk recursively: the styles are split per concern (src/styles/features/*.css)
// and a guard that only looked at the top level would silently stop checking
// nine tenths of the sheet.
const cssFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(full);
    return entry.name.endsWith('.css') ? [full] : [];
  });

const files = cssFiles(STYLE_DIR).sort();

const sourceRules = files.flatMap((file) => parseCss(readFileSync(file, 'utf8')).map((rule) => ({ ...rule, file })));
const builtFiles = readdirSync(assetDir)
  .filter((name) => name.endsWith('.css'))
  .map((name) => join(assetDir, name));
const builtRules = builtFiles.flatMap((file) => parseCss(readFileSync(file, 'utf8')).map((rule) => ({ ...rule, file })));
const builtSelectors = new Map();
for (const rule of builtRules) {
  const entry = builtSelectors.get(rule.selector) || [];
  entry.push(rule);
  builtSelectors.set(rule.selector, entry);
}

/* ----------------------------------------------------------------- checks */

const failures = [];
const fail = (check, where, message) => failures.push({ check, where, message });

/* A1 — transform plus an individual transform property in one rule */
for (const rule of sourceRules) {
  const props = new Set(rule.decls.map((d) => d.prop));
  if (!props.has('transform')) continue;
  for (const single of INDIVIDUAL) {
    if (props.has(single)) {
      fail('A1', `${rule.file}:${rule.line}`, `${rule.selector} declares both transform and ${single}`);
    }
  }
}

/* A2 — individual transforms must survive minification */
for (const rule of sourceRules) {
  for (const decl of rule.decls) {
    if (!INDIVIDUAL.includes(decl.prop)) continue;
    const matches = builtSelectors.get(rule.selector) || [];
    const survived = matches.some((built) => built.decls.some((d) => d.prop === decl.prop));
    if (!survived) {
      fail('A2', `${rule.file}:${rule.line}`, `${decl.prop} on ${rule.selector} is absent from the built CSS`);
    }
  }
}

/* A3 — nothing below 12px */
const tokenFile = readFileSync(join(STYLE_DIR, 'tokens.css'), 'utf8');
const fontTokens = new Map();
for (const m of tokenFile.matchAll(/(--f(?:-{1,2}\d)?)\s*:\s*([^;]+);/g)) {
  fontTokens.set(m[1], m[2].trim());
}
const rootPx = (() => {
  const m = tokenFile.match(/--fs-root\s*:\s*([\d.]+)px/);
  return m ? Number(m[1]) : 16;
})();
const resolveFont = (value) => {
  const ref = value.match(/var\((--f(?:-{1,2}\d)?)\)/);
  if (ref) return resolveFont(fontTokens.get(ref[1]) || '');
  const rem = value.match(/^([\d.]+)rem$/);
  if (rem) return Number(rem[1]) * rootPx;
  const px = value.match(/^([\d.]+)px$/);
  if (px) return Number(px[1]);
  const clamp = value.match(/^clamp\(\s*([\d.]+rem)/);
  if (clamp) return Number(clamp[1]) * rootPx;
  return null;
};
for (const rule of sourceRules) {
  for (const decl of rule.decls) {
    if (decl.prop !== 'font-size') continue;
    const size = resolveFont(decl.value);
    if (size !== null && size < MIN_FONT_PX) {
      fail('A3', `${rule.file}:${rule.line}`, `${rule.selector} sets font-size ${decl.value} = ${size.toFixed(1)}px`);
    }
  }
}

/* A4 — z-index from the token map only */
const zTokens = new Set();
for (const m of tokenFile.matchAll(/--z-[a-z-]+\s*:\s*(-?\d+)/g)) zTokens.add(Number(m[1]));
const ALLOWED_Z = new Set([...zTokens, 0]);
for (const rule of sourceRules) {
  for (const decl of rule.decls) {
    if (decl.prop !== 'z-index') continue;
    if (/var\(--z-/.test(decl.value)) continue;
    const value = Number(decl.value);
    if (Number.isNaN(value)) {
      fail('A4', `${rule.file}:${rule.line}`, `${rule.selector} uses z-index ${decl.value}, which is not a token`);
    } else if (!ALLOWED_Z.has(value)) {
      fail('A4', `${rule.file}:${rule.line}`, `${rule.selector} uses literal z-index ${value}; tokens are ${[...zTokens].sort((a, b) => a - b).join(', ')}`);
    }
  }
}

/* ----------------------------------------------------------------- report */

/* A5 — motion stays on the compositor
 *
 * `transition: all` animates whatever changes next, including properties that
 * force layout. Naming a layout property in a transition is the same mistake
 * with a smaller blast radius. Both are the cheapest kind of jank to prevent:
 * the fix is always `transform` or `opacity`.
 */
const LAYOUT_PROP = /^(width|height|top|right|bottom|left|inset|margin|padding|border-width)(-|$)/;
for (const rule of sourceRules) {
  for (const decl of rule.decls) {
    if (!/^transition(-property)?$/.test(decl.prop)) continue;
    if (/\ball\b/.test(decl.value)) {
      fail('A5', `${rule.file}:${rule.line}`, `${rule.selector} uses \`transition: all\`; name the properties`);
      continue;
    }
    // Each comma-separated segment starts with the property it animates.
    for (const part of decl.value.split(',')) {
      const first = part.trim().split(/\s+/)[0];
      if (LAYOUT_PROP.test(first)) {
        fail('A5', `${rule.file}:${rule.line}`, `${rule.selector} transitions \`${first}\`; use transform or opacity`);
      }
    }
  }
}

const checks = [
  ['A1', 'no transform + translate/scale/rotate in one rule'],
  ['A2', 'individual transforms survive the build'],
  ['A3', `no font-size below ${MIN_FONT_PX}px`],
  ['A4', 'every z-index comes from the token map'],
  ['A5', 'no `transition: all`, no layout properties in a transition'],
];

console.log('');
console.log(`GUARD CSS — ${sourceRules.length} source rules, ${builtRules.length} built rules (${buildDir})`);
console.log('-'.repeat(78));
for (const [id, title] of checks) {
  const hits = failures.filter((f) => f.check === id);
  console.log(`${id}  ${hits.length === 0 ? 'PASS' : 'FAIL'}  ${title.padEnd(48)} ${hits.length} violation(s)`);
}
if (failures.length) {
  console.log('');
  for (const item of failures) console.log(`${item.check}  ${item.where}  ${item.message}`);
}
console.log('');
process.exit(failures.length ? 1 : 0);
