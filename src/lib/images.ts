/**
 * Image URL helpers.
 *
 * Every generated asset carries a descriptive, brand-prefixed filename
 * (`archgrid-studio-modular-kitchen-concept-768.avif`) rather than a bare key,
 * so the file name itself describes the content in search and in an asset dump.
 * The manifest in src/data/images.json is the single source of these paths.
 */
import images from '../data/images.json';

type Manifest = Record<
  string,
  {
    alt: string;
    intrinsic: { width: number; height: number };
    widths: number[];
    sources: Record<string, { avif: string; webp: string; jpg: string }>;
    lqip: string;
    texture?: string;
  }
>;

const manifest = images as Manifest;

/** Largest width generated for an image — the right size for social cards. */
export function largestWidth(name: string): number {
  const entry = manifest[name];
  if (!entry) throw new Error(`No image manifest entry for "${name}" — run npm run optimize-images.`);
  return entry.widths[entry.widths.length - 1] ?? 768;
}

/** Absolute-path URL for one generated variant, e.g. imageUrl('living-room'). */
export function imageUrl(name: string, width?: number, ext: 'avif' | 'webp' | 'jpg' = 'jpg'): string {
  const entry = manifest[name];
  if (!entry) throw new Error(`No image manifest entry for "${name}" — run npm run optimize-images.`);
  const target = width ?? largestWidth(name);
  const source = entry.sources[String(target)] ?? entry.sources[String(largestWidth(name))];
  if (!source) throw new Error(`No ${target}px variant for "${name}".`);
  return source[ext];
}

/** WebGL texture (1024² WebP) for the same image. */
export function textureUrl(name: string): string | undefined {
  return manifest[name]?.texture;
}
