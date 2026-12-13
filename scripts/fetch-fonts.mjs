#!/usr/bin/env node
/**
 * Copies self-hosted WOFF2 font files (latin subset) from the pinned
 * @fontsource packages into public/fonts/ and writes their OFL licence
 * files alongside. Fonts are never loaded from a CDN at runtime.
 *
 * Run: npm run fonts
 */
import { copyFileSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'fonts');
mkdirSync(outDir, { recursive: true });

const FONTS = [
  // [package, source file, destination file]
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-400-normal.woff2', 'cormorant-garamond-400.woff2'],
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-500-normal.woff2', 'cormorant-garamond-500.woff2'],
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-600-normal.woff2', 'cormorant-garamond-600.woff2'],
  ['@fontsource/cormorant-garamond', 'cormorant-garamond-latin-400-italic.woff2', 'cormorant-garamond-400i.woff2'],
  ['@fontsource/jost', 'jost-latin-300-normal.woff2', 'jost-300.woff2'],
  ['@fontsource/jost', 'jost-latin-400-normal.woff2', 'jost-400.woff2'],
  ['@fontsource/jost', 'jost-latin-500-normal.woff2', 'jost-500.woff2'],
  ['@fontsource/jost', 'jost-latin-600-normal.woff2', 'jost-600.woff2'],
  ['@fontsource/im-fell-english-sc', 'im-fell-english-sc-latin-400-normal.woff2', 'im-fell-english-sc-400.woff2'],
];

let copied = 0;
for (const [pkg, src, dest] of FONTS) {
  const from = join(root, 'node_modules', pkg, 'files', src);
  const to = join(outDir, dest);
  if (!existsSync(from)) {
    console.error(`MISSING: ${from}`);
    process.exitCode = 1;
    continue;
  }
  copyFileSync(from, to);
  copied++;
}

// OFL licence files (SIL Open Font License 1.1) — required by the licence.
const licences = [
  ['@fontsource/cormorant-garamond', 'CormorantGaramond-OFL.txt'],
  ['@fontsource/jost', 'Jost-OFL.txt'],
  ['@fontsource/im-fell-english-sc', 'IMFellEnglishSC-OFL.txt'],
];
for (const [pkg, dest] of licences) {
  const from = join(root, 'node_modules', pkg, 'LICENSE');
  if (existsSync(from)) {
    copyFileSync(from, join(outDir, dest));
  }
}

writeFileSync(
  join(outDir, 'FONTS.md'),
  [
    '# Self-hosted fonts',
    '',
    'All fonts are served from this directory (no CDN, no Google Fonts at runtime).',
    'Files are the latin-subset WOFF2 builds from the pinned @fontsource npm packages',
    '(see package.json). Each family is licensed under the SIL Open Font License 1.1;',
    'the full licence text is included next to the files (see *-OFL.txt).',
    '',
    '- Cormorant Garamond (display serif) — OFL, by Christian Thalmann',
    '- Jost (UI/body sans) — OFL, by Owen Earl',
    '- IM Fell English SC (vintage small caps) — OFL, by Igino Marini (based on Fell types)',
    '',
  ].join('\n'),
);

console.log(`Fonts copied: ${copied}/${FONTS.length} -> public/fonts/`);
