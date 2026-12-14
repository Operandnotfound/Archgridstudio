#!/usr/bin/env node
/**
 * guard-selectors.mjs — permanent lesson L2, enforced.
 *
 * `public/scripts/boot.js` writes `data-tone`, `data-tier`, `data-motion`,
 * `data-webgl`, `data-pointer`, `data-reduce-effects` and `data-ready` onto
 * <html>. A bare `[data-x]` selector therefore also matches the document root:
 * `querySelectorAll('[data-reduce-effects]')` returned <html>, so clicking
 * anywhere on the page toggled Reduce effects. This guard fails the build if a
 * selector for a root-level attribute is not qualified by an element, class,
 * id or another attribute.
 *
 *   node scripts/guard-selectors.mjs
 *
 * Exit 0 clean, exit 1 on any violation, exit 2 if the sources are missing.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['src', 'public/scripts'];
const JS = /\.(?:ts|mjs|js|astro)$/;

if (!existsSync('src') || !existsSync('public/scripts')) {
  console.error('guard-selectors: src/ or public/scripts/ is missing');
  process.exit(2);
}

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (JS.test(entry.name)) files.push(full);
  }
};
for (const root of ROOTS) walk(root);

const camelToKebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Attributes written onto <html>, as `data-…` strings. */
const rootAttributes = new Map();
const noteAttribute = (attr, where) => {
  const current = rootAttributes.get(attr) || new Set();
  current.add(where);
  rootAttributes.set(attr, current);
};

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const where = `${file}:${index + 1}`;
    // document.documentElement.dataset.foo = …
    for (const m of line.matchAll(/documentElement\.dataset\.([A-Za-z0-9_]+)/g)) {
      noteAttribute(`data-${camelToKebab(m[1])}`, where);
    }
    // document.documentElement.setAttribute('data-foo', …)
    for (const m of line.matchAll(/documentElement\.setAttribute\(\s*['"](data-[a-z0-9-]+)['"]/g)) {
      noteAttribute(m[1], where);
    }
    // const html = document.documentElement; … html.dataset.foo = …
    if (/=\s*document\.documentElement\b/.test(line)) {
      const alias = line.match(/(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*document\.documentElement/);
      if (alias) {
        const name = alias[1].replace(/\$/g, '\\$');
        const aliasPattern = new RegExp(`\\b${name}\\.dataset\\.([A-Za-z0-9_]+)`, 'g');
        for (const m of text.matchAll(aliasPattern)) {
          const lineOfAlias = text.slice(0, m.index ?? 0).split('\n').length;
          noteAttribute(`data-${camelToKebab(m[1])}`, `${file}:${lineOfAlias}`);
        }
      }
    }
  });
}

/** Bare attribute selector: `[data-x]` not preceded by an element, class, id or ] */
const isBare = (selector, index) => {
  const before = selector.slice(0, index).trimEnd();
  if (before === '') return true;
  const last = before[before.length - 1];
  return /[\s,>+~(]/.test(last);
};

const violations = [];
const inspected = [];

const QUERY = /(?:querySelectorAll|querySelector|closest|matches)\s*(?:<[^>]*>)?\s*\(\s*(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/g;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(QUERY)) {
    const selector = m[2];
    const line = text.slice(0, m.index ?? 0).split('\n').length;
    for (const attrMatch of selector.matchAll(/\[(data-[a-z0-9-]+)\]/g)) {
      const attr = attrMatch[1];
      if (!rootAttributes.has(attr)) continue;
      inspected.push({ file, line, selector, attr });
      if (isBare(selector, attrMatch.index ?? 0)) {
        violations.push({
          file,
          line,
          message: `bare [${attr}] also matches <html>; qualify it (e.g. 'button[${attr}]')`,
          selector,
        });
      }
    }
  }
}

console.log('');
console.log(`GUARD SELECTORS — ${files.length} files, ${rootAttributes.size} root attributes, ${inspected.length} matching selectors`);
console.log('-'.repeat(78));
for (const [attr, where] of [...rootAttributes].sort()) {
  console.log(`  ${attr.padEnd(22)} written by ${[...where].join(', ')}`);
}
console.log('-'.repeat(78));
if (violations.length === 0) {
  console.log('PASS  no bare selector targets a root-level attribute');
} else {
  console.log(`FAIL  ${violations.length} bare selector(s)`);
  for (const v of violations) console.log(`  ${v.file}:${v.line}  ${v.message}  in ${v.selector}`);
}
console.log('');
process.exit(violations.length ? 1 : 0);
