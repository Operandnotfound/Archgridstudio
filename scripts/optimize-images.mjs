#!/usr/bin/env node
/**
 * Image pipeline.
 *
 * Source files live in public/images/source/ with the nine deck filenames.
 * For each we emit AVIF + WebP + JPEG at responsive widths, a blurred LQIP data
 * URI, and a 1024px texture for the WebGL scene. A manifest in
 * src/data/images.json carries dimensions and LQIP so <Figure> can set explicit
 * width/height (no CLS) and a placeholder background.
 *
 * The deck sources are small (496×325). We never fake detail beyond 2× their
 * native width; the manifest records the true intrinsic size so layouts stay
 * honest. Whenever a source is missing we generate an on-brand SVG placeholder
 * instead of reaching for a remote image.
 */
import { mkdirSync, existsSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'public/images/source');
const outDir = join(root, 'public/images/generated');

/**
 * Descriptive, stable filenames in the URL — the deck's own naming example
 * (archgrid-studio-modular-kitchen-concept) rather than a bare key.
 */
const fileBase = (name) => `archgrid-studio-${name}-concept`;

const WIDTHS = [320, 480, 768];
const EXPECTED = [
  'living-room',
  'office-interior',
  'ceiling-lighting',
  'modular-kitchen',
  'fluted-feature-wall',
  'glass-partition',
  'stone-flooring',
  'epoxy-flooring',
  'residential-exterior',
];

const ALT = {
  'living-room': 'Living room with a fluted feature wall, a low sofa and a ring chandelier',
  'office-interior': 'Open-plan office with glass meeting rooms and timber slat ceiling',
  'ceiling-lighting': 'Circular ceiling detail with a ring chandelier and concealed cove lighting',
  'modular-kitchen': 'Modular kitchen with a stone-topped island and handleless shutters',
  'fluted-feature-wall': 'Fluted timber feature wall behind a slim console with warm accent lighting',
  'glass-partition': 'Glass office partition with dark frames separating a meeting room',
  'stone-flooring': 'Polished stone floor in a bright lobby with large-format tiles',
  'epoxy-flooring': 'Seamless grey metallic epoxy floor with soft reflections',
  'residential-exterior': 'Modern two-storey residence at dusk with warm interior lighting',
};

/** On-brand procedural placeholder (SVG) used only when a source is missing. */
function placeholderSvg(label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0B0B0C"/><stop offset="0.55" stop-color="#141416"/><stop offset="1" stop-color="#0B0B0C"/>
    </linearGradient>
    <radialGradient id="r" cx="0.5" cy="0.42" r="0.6">
      <stop offset="0" stop-color="#B98E3E" stop-opacity="0.22"/><stop offset="1" stop-color="#B98E3E" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#g)"/>
  <rect width="1280" height="800" fill="url(#r)"/>
  <g stroke="#D9B45F" stroke-opacity="0.5" fill="none" stroke-width="1.2">
    <rect x="90" y="120" width="1100" height="560"/>
    <path d="M90 400h1100M640 120v560"/>
    <path d="M420 680V400h440v280"/>
    <circle cx="640" cy="300" r="70"/>
    <path d="M570 300h140M640 230v140" stroke-opacity="0.3"/>
  </g>
  <text x="640" y="760" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#BDB2A0" letter-spacing="6">${label.toUpperCase()}</text>
</svg>`;
}

async function ensureSources() {
  mkdirSync(srcDir, { recursive: true });
  const files = existsSync(srcDir) ? readdirSync(srcDir) : [];
  const missing = EXPECTED.filter((name) => !files.some((f) => basename(f, extname(f)) === name));
  for (const name of missing) {
    const target = join(srcDir, `${name}.svg`);
    writeFileSync(target, placeholderSvg(name));
    console.warn(`WARN  ${name}.jpg missing — generated on-brand placeholder ${name}.svg`);
  }
  return missing;
}

async function main() {
  const missing = await ensureSources();
  mkdirSync(outDir, { recursive: true });
  const manifest = {};

  for (const name of EXPECTED) {
    const candidates = [`${name}.jpg`, `${name}.jpeg`, `${name}.png`, `${name}.webp`, `${name}.svg`];
    const source = candidates.map((f) => join(srcDir, f)).find((p) => existsSync(p));
    if (!source) {
      console.error(`ERROR no source for ${name}`);
      process.exitCode = 1;
      continue;
    }

    const meta = await sharp(source).metadata();
    const nativeWidth = meta.width ?? 480;
    const widths = WIDTHS.filter((w) => w <= Math.max(480, nativeWidth * 1.6));
    const effective = widths.length ? widths : [Math.min(480, nativeWidth)];

    const sources = {};
    for (const width of effective) {
      const base = join(outDir, `${fileBase(name)}-${width}`);
      await sharp(source).resize({ width, withoutEnlargement: false, kernel: 'lanczos3' }).avif({ quality: 58, effort: 5 }).toFile(`${base}.avif`);
      await sharp(source).resize({ width, withoutEnlargement: false }).webp({ quality: 78, effort: 5 }).toFile(`${base}.webp`);
      await sharp(source).resize({ width, withoutEnlargement: false }).jpeg({ quality: 80, mozjpeg: true }).toFile(`${base}.jpg`);
      sources[width] = {
        avif: `/images/generated/${fileBase(name)}-${width}.avif`,
        webp: `/images/generated/${fileBase(name)}-${width}.webp`,
        jpg: `/images/generated/${fileBase(name)}-${width}.jpg`,
      };
    }

    const lqip = await sharp(source).resize({ width: 24 }).blur(1.2).webp({ quality: 40 }).toBuffer();
    const texture = await sharp(source).resize({ width: 1024, height: 1024, fit: 'cover' }).webp({ quality: 74 }).toFile(join(outDir, `${fileBase(name)}-texture.webp`));

    manifest[name] = {
      alt: ALT[name] ?? name,
      intrinsic: { width: nativeWidth, height: meta.height ?? 325 },
      aspect: Number(((nativeWidth / (meta.height ?? 325)) || 1.5).toFixed(4)),
      widths: effective,
      sources,
      lqip: `data:image/webp;base64,${lqip.toString('base64')}`,
      texture: `/images/generated/${fileBase(name)}-texture.webp`,
      textureBytes: texture.size,
      lowResolution: nativeWidth < 1200,
    };
  }

  writeFileSync(join(root, 'src/data/images.json'), JSON.stringify(manifest, null, 2) + '\n');

  /* ---- Brand assets ------------------------------------------------------
   * The lockup, social card, favicons and app icons belong to a single master
   * file, public/images/source/brand-logo.png, and are derived by
   * scripts/brand-assets.mjs (`npm run brand`). They are deliberately not
   * written here so an image optimisation pass cannot overwrite the real logo
   * with a drawn placeholder.
   */

  // A small transparent 1×1 gif-free placeholder is not needed: LQIP is a data URI.

  const count = Object.keys(manifest).length;
  console.log(`Images optimised: ${count}/${EXPECTED.length} families, ${count * 3} variants + LQIP + textures`);
  if (missing.length) console.log(`Placeholders generated for: ${missing.join(', ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
