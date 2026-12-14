/**
 * The nine concept studies, as data.
 *
 * They were described twice — once in `projects.astro` for the wall and the
 * viewer, and again wherever a teaser wanted one of them — and the second copy
 * is where a caption drifts out of step with its service link. This module is
 * the one description: keys, short names, full captions and the service each
 * study belongs to.
 *
 * Written test-first (`tests/unit/studies.test.mjs`) because the interesting
 * failures here are silent: a key that is not in the image manifest, a service
 * link that points at a route that does not exist, or a caption that forgets it
 * is a concept and not a photograph.
 */
import { buildSrcset } from './srcset.ts';

export interface ManifestEntry {
  alt: string;
  intrinsic: { width: number; height: number };
  widths: number[];
  sources: Record<string, { avif: string; webp: string; jpg: string }>;
}

export interface StudySource {
  /** Key in src/data/images.json. */
  key: string;
  /** Short name: the drop plates and the looping strip. */
  title: string;
  /** One sentence, used on the wall and in the viewer's caption bar. */
  caption: string;
  /** The service the study belongs to, and its route. */
  service: string;
  serviceSlug: string;
}

export interface StudyItem extends StudySource {
  alt: string;
  /** Caption with the mandatory concept label appended. */
  labelled: string;
  serviceHref: string;
  avif: string;
  webp: string;
  jpg: string;
  src: string;
  width: number;
  height: number;
}

/** The label every concept visual must carry, in one place. */
export const CONCEPT_LABEL = 'Illustrative concept visual';

export const studies: StudySource[] = [
  { key: 'living-room', title: 'Living space', caption: 'Living space with a fluted feature wall and a sculpted ring light', service: 'Interior design and execution', serviceSlug: 'interior-design-and-execution' },
  { key: 'ceiling-lighting', title: 'Ceiling light', caption: 'Ceiling detail with concealed cove lighting', service: 'False ceiling and electrical', serviceSlug: 'false-ceiling-and-electrical' },
  { key: 'modular-kitchen', title: 'Modular kitchen', caption: 'Modular kitchen with a stone island', service: 'Wooden and modular work', serviceSlug: 'wooden-and-modular' },
  { key: 'office-interior', title: 'Workplace', caption: 'Open workplace with glazed meeting rooms', service: 'Commercial projects', serviceSlug: 'commercial-projects' },
  { key: 'fluted-feature-wall', title: 'Fluted wall', caption: 'Fluted timber feature wall and console', service: 'Wall design and finishes', serviceSlug: 'wall-design-and-finishes' },
  { key: 'epoxy-flooring', title: 'Epoxy floor', caption: 'Seamless metallic epoxy floor', service: 'Epoxy flooring', serviceSlug: 'epoxy-flooring' },
  { key: 'glass-partition', title: 'Glass façade', caption: 'Glass office façade and partition', service: 'Aluminium and glass', serviceSlug: 'aluminium-and-glass' },
  { key: 'stone-flooring', title: 'Stone floor', caption: 'Polished stone flooring in a lobby', service: 'Tiles and flooring', serviceSlug: 'tiles-and-flooring' },
  { key: 'residential-exterior', title: 'Residence', caption: 'Residence at dusk', service: 'Residential projects', serviceSlug: 'residential-projects' },
];

/**
 * Turn one study into everything a template needs to render it: the manifest
 * entry's alt text, a srcset per format, a fallback src, and honest dimensions.
 *
 * The manifest is passed in rather than imported, so this stays a pure function:
 * the pages hand it `src/data/images.json`, the test hands it the real file too,
 * and neither the module nor the test needs a bundler to resolve JSON.
 */
export function studyItem(study: StudySource, manifest: Record<string, ManifestEntry>): StudyItem {
  const entry = manifest[study.key];
  if (!entry) {
    throw new Error(`studies: no image manifest entry for "${study.key}" — run npm run optimize-images.`);
  }
  const widths = [...entry.widths].sort((a, b) => a - b);
  const largest = widths[widths.length - 1] ?? 768;
  const fallback = entry.sources[String(largest)]?.jpg;
  if (!fallback) {
    throw new Error(`studies: "${study.key}" has no ${largest}px source — run npm run optimize-images.`);
  }
  return {
    ...study,
    alt: entry.alt,
    labelled: `${study.caption} — ${CONCEPT_LABEL}`,
    serviceHref: `/services/${study.serviceSlug}/`,
    avif: buildSrcset(entry, 'avif'),
    webp: buildSrcset(entry, 'webp'),
    jpg: buildSrcset(entry, 'jpg'),
    src: fallback,
    width: largest,
    height: Math.round(largest / (entry.intrinsic.width / entry.intrinsic.height)),
  };
}

export function studyItems(manifest: Record<string, ManifestEntry>): StudyItem[] {
  return studies.map((study) => studyItem(study, manifest));
}

/** Find one study by manifest key, or undefined if it is not part of the set. */
export function studyByKey(key: string, manifest: Record<string, ManifestEntry>): StudyItem | undefined {
  const study = studies.find((entry) => entry.key === key);
  return study ? studyItem(study, manifest) : undefined;
}
