#!/usr/bin/env node
/**
 * brand-assets.mjs — derives every brand surface from one master file.
 *
 * The supplied logo is a raster lockup on a dark background. This script keys
 * the background out (alpha from luminance, so the gold keeps its antialiasing),
 * splits the lockup into its bands, and writes every asset the site needs:
 * header/footer mark, social card, home-screen icon, favicons.
 *
 *   node scripts/brand-assets.mjs
 *   node scripts/brand-assets.mjs --source public/images/source/brand-logo.png
 *
 * Deterministic and re-runnable: the master file is the only input, and nothing
 * outside public/images/brand, public/images/og and public/favicon.svg is
 * written. Exit 1 if the master file is missing.
 */

import { existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const source = args.includes('--source')
  ? args[args.indexOf('--source') + 1]
  : 'public/images/source/brand-logo.png';

if (!existsSync(source)) {
  console.error(`brand-assets: ${source} is missing.`);
  process.exit(1);
}

const BRAND_DIR = 'public/images/brand';
const OG_DIR = 'public/images/og';
const INK = '#0B0B0C';
const GOLD = '#D9B45F';

/** Alpha from luminance: the background is dark, the artwork is gold. */
async function keyed(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  const low = 58;
  const high = 120;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    const t = Math.min(1, Math.max(0, (luma - low) / (high - low)));
    const alpha = Math.round(t * t * (3 - 2 * t) * 255);
    out[i] = data[i];
    out[i + 1] = data[i + 1];
    out[i + 2] = data[i + 2];
    out[i + 3] = alpha;
  }
  return { buffer: out, width: info.width, height: info.height, channels: 4 };
}

/** Horizontal bands of visible artwork (mark, wordmark, subtitle, tagline). */
function bandsOf({ buffer, width, height, channels }) {
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    let count = 0;
    for (let x = 0; x < width; x += 1) {
      if (buffer[(y * width + x) * channels + 3] > 24) count += 1;
    }
    rows.push(count);
  }
  const found = [];
  let start = -1;
  rows.forEach((count, y) => {
    const on = count > 1;
    if (on && start === -1) start = y;
    if (!on && start !== -1) {
      found.push({ top: start, bottom: y - 1 });
      start = -1;
    }
  });
  if (start !== -1) found.push({ top: start, bottom: rows.length - 1 });
  return found.filter((band) => band.bottom - band.top > 2);
}

const master = await keyed(source);
const bands = bandsOf(master);
if (bands.length < 2) {
  console.error('brand-assets: could not find separate mark and wordmark bands.');
  process.exit(1);
}

const markBand = bands[0];
const lockupTop = markBand.top;
const lockupBottom = bands[bands.length - 1].bottom;
const pad = 6;

const crop = async (top, bottom) => {
  const height = Math.min(master.height - top, bottom - top + 1);
  // Two passes: sharp cannot trim an extract that is still a raw buffer, so the
  // crop is encoded first and trimmed as a decoded PNG.
  const cropped = await sharp(master.buffer, { raw: { width: master.width, height: master.height, channels: 4 } })
    .extract({ left: 0, top, width: master.width, height })
    .png()
    .toBuffer();
  return sharp(cropped).trim().png().toBuffer();
};

const markPng = await crop(markBand.top, markBand.bottom);
const lockupPng = await crop(lockupTop, lockupBottom);
const markMeta = await sharp(markPng).metadata();

/* ---- transparent marks for the header and footer ------------------------ */
// Palette PNG: the mark is gold line art, so 48 colours are indistinguishable
// from full RGBA at a third of the bytes.
const markPngOpts = { palette: true, colours: 48, compressionLevel: 9, effort: 10 };
const mark512 = await sharp(markPng).resize({ width: 512, fit: 'inside' }).png(markPngOpts).toFile(join(BRAND_DIR, 'logo-mark.png'));
await sharp(markPng).resize({ width: 192, fit: 'inside' }).png(markPngOpts).toFile(join(BRAND_DIR, 'logo-mark-192.png'));
await sharp(markPng).resize({ width: 96, fit: 'inside' }).png(markPngOpts).toFile(join(BRAND_DIR, 'logo-mark-96.png'));

/* ---- social card: the lockup on the site ink ---------------------------- */
const lockupForCard = await sharp(lockupPng).resize({ height: 430, fit: 'inside' }).toBuffer();
const cardBase = sharp({ create: { width: 1200, height: 630, channels: 4, background: INK } });
const cardLines = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${GOLD}" stop-opacity="0.16"/>
        <stop offset="1" stop-color="${GOLD}" stop-opacity="0.03"/>
      </linearGradient>
    </defs>
    <g stroke="url(#g)" stroke-width="1">
      ${Array.from({ length: 13 }, (_, i) => `<line x1="${(i + 1) * 90}" y1="0" x2="${(i + 1) * 90}" y2="630"/>`).join('')}
      ${Array.from({ length: 7 }, (_, i) => `<line x1="0" y1="${(i + 1) * 78}" x2="1200" y2="${(i + 1) * 78}"/>`).join('')}
    </g>
    <rect x="24" y="24" width="1152" height="582" fill="none" stroke="${GOLD}" stroke-opacity="0.28"/>
  </svg>`,
);
await cardBase
  .composite([
    { input: cardLines, top: 0, left: 0 },
    { input: lockupForCard, gravity: 'center' },
  ])
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(join(OG_DIR, 'archgrid-studio.jpg'));

/* ---- app icon tiles: mark on ink, safe inside a maskable circle --------- */
const tile = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" rx="${Math.round(size * 0.19)}" fill="${INK}"/>
    <rect x="${size * 0.02}" y="${size * 0.02}" width="${size * 0.96}" height="${size * 0.96}" rx="${Math.round(size * 0.18)}" fill="none" stroke="${GOLD}" stroke-opacity="0.22" stroke-width="${Math.max(1, size * 0.004)}"/>
  </svg>`;

const tileWith = async (size, out) => {
  const inner = await sharp(markPng).resize({ height: Math.round(size * 0.6), fit: 'inside' }).toBuffer();
  await sharp(Buffer.from(tile(size)))
    .composite([{ input: inner, gravity: 'center' }])
    .png({ palette: true, colours: 48, compressionLevel: 9, effort: 10 })
    .toFile(join(BRAND_DIR, out));
};

await tileWith(512, 'archgrid-mark.png');
await tileWith(192, 'archgrid-mark-192.png');
await tileWith(180, 'apple-touch-icon.png');

/* ---- favicons ----------------------------------------------------------- */
const favicon32 = await sharp(markPng).resize({ width: 32, fit: 'inside' }).png({ palette: true, colours: 32, compressionLevel: 9 }).toFile(join(BRAND_DIR, 'favicon-32.png'));
const favicon16 = await sharp(markPng).resize({ width: 16, fit: 'inside' }).png().toBuffer();

const faviconSvgPng = await sharp(markPng).resize({ width: 64, fit: 'inside' }).png({ palette: true, colours: 32, compressionLevel: 9 }).toBuffer();
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <image width="128" height="128" href="data:image/png;base64,${faviconSvgPng.toString('base64')}"/>
</svg>
`;
writeFileSync(join('public', 'favicon.svg'), faviconSvg);
writeFileSync(join(BRAND_DIR, 'favicon-16.png'), favicon16);

/* ---- report ------------------------------------------------------------- */
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log('');
console.log(`BRAND ASSETS — from ${source}`);
console.log('-'.repeat(72));
console.log(`  artwork bands        ${bands.map((b) => `${b.top}-${b.bottom}`).join(', ')}`);
console.log(`  mark (trimmed)       ${markMeta.width}×${markMeta.height}`);
console.log(`  logo-mark.png        ${kb(mark512.size)}`);
console.log(`  og card              ${kb(statSync(join(OG_DIR, 'archgrid-studio.jpg')).size)}`);
console.log(`  favicon.svg          ${kb(Buffer.byteLength(faviconSvg))}`);
console.log(`  favicon-32.png       ${kb(favicon32.size)}`);
console.log('');
