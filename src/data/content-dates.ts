/**
 * content-dates.ts — the editorial date of every indexable page.
 *
 * A sitemap <lastmod> must say when the page's content last changed. Using the
 * build clock would tell crawlers that all 31 pages changed on every deploy,
 * which trains them to ignore the field. File mtimes are no better: a CI
 * checkout resets every mtime to the clone time.
 *
 * So each page carries a date here, maintained by hand — the same discipline as
 * a changelog. When copy on a page changes, change its date in the same commit.
 * Articles are not listed: their own front matter (published, or updated when
 * present) is the source of truth and sitemap.xml reads it from there.
 */
export const CONTENT_REVIEWED = '2026-12-14';

export const contentDates: Record<string, string> = {
  '/': CONTENT_REVIEWED,
  '/about/': CONTENT_REVIEWED,
  '/services/': CONTENT_REVIEWED,
  '/services/interior-design-and-execution/': CONTENT_REVIEWED,
  '/services/false-ceiling-and-electrical/': CONTENT_REVIEWED,
  '/services/tiles-and-flooring/': CONTENT_REVIEWED,
  '/services/epoxy-flooring/': CONTENT_REVIEWED,
  '/services/aluminium-and-glass/': CONTENT_REVIEWED,
  '/services/wooden-and-modular/': CONTENT_REVIEWED,
  '/services/wall-design-and-finishes/': CONTENT_REVIEWED,
  '/services/commercial-projects/': CONTENT_REVIEWED,
  '/services/residential-projects/': CONTENT_REVIEWED,
  '/services/hvac-solutions/': CONTENT_REVIEWED,
  '/projects/': CONTENT_REVIEWED,
  '/process/': CONTENT_REVIEWED,
  '/insights/': CONTENT_REVIEWED,
  '/contact/': CONTENT_REVIEWED,
  '/privacy-policy/': CONTENT_REVIEWED,
  '/terms-of-use/': CONTENT_REVIEWED,
  '/cookie-policy/': CONTENT_REVIEWED,
  '/disclaimer/': CONTENT_REVIEWED,
};
