/**
 * The infinite strip's one piece of arithmetic.
 *
 * A seamless marquee duplicates its row and translates the track by exactly one
 * half. That means the *speed* depends on the width of the content: a fixed
 * duration makes a wide row sprint and a narrow row crawl. Pace is therefore
 * expressed in pixels per second and converted to a per-lap duration here.
 *
 * Pure, so it can be tested without a browser — the strip itself needs layout,
 * and layout is the one thing this repository cannot run in CI.
 */

/** Reading pace of the strip: slow enough to look like a lit vitrine. */
export const DEFAULT_PACE = 38;

/** Floor, in seconds: below this a nine-card strip reads as a strobe. */
export const MIN_LAP = 24;

/**
 * Seconds for one seamless lap of a track whose *one half* is `halfWidth` px.
 * Nonsense in (no layout yet, NaN from a detached node, a zero pace) resolves to
 * the floor rather than to `NaN` pasted into a style attribute.
 */
export function lapSeconds(halfWidth: number, pxPerSecond: number = DEFAULT_PACE, minimum: number = MIN_LAP): number {
  if (!Number.isFinite(halfWidth) || halfWidth <= 0) return minimum;
  if (!Number.isFinite(pxPerSecond) || pxPerSecond <= 0) return minimum;
  return Math.max(minimum, Math.round(halfWidth / pxPerSecond));
}

/** The CSS custom-property value the track animates over. */
export function lapDuration(halfWidth: number, pxPerSecond: number = DEFAULT_PACE): string {
  return `${lapSeconds(halfWidth, pxPerSecond)}s`;
}
