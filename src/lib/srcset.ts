/**
 * The single implementation of "turn an image manifest entry into a srcset".
 *
 * It lives here rather than in a template because it was written three times —
 * in Figure.astro, in projects.astro and, before that, as string substitution on
 * a filename in the gallery. One copy, one set of tests.
 *
 * Pure: it takes the entry, not the manifest, so it can be tested without a
 * build, a browser or a JSON import.
 */

export type ImageSources = Record<string, { avif: string; webp: string; jpg: string }>;

export interface SrcsetEntry {
  widths: number[];
  sources: ImageSources;
}

export type ImageFormat = 'avif' | 'webp' | 'jpg';

export function buildSrcset(entry: SrcsetEntry, format: ImageFormat): string {
  const widths = [...entry.widths].sort((a, b) => a - b);
  return widths
    .map((width) => {
      const source = entry.sources[String(width)];
      if (!source) {
        throw new Error(`buildSrcset: no source for width ${width}px — run npm run optimize-images.`);
      }
      return `${source[format]} ${width}w`;
    })
    .join(', ');
}
