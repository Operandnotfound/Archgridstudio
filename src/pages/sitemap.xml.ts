import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { offeredServices } from '../config/site.config';
import { canonical } from '../lib/seo';
import { services } from '../data/services';
import { contentDates } from '../data/content-dates';

/**
 * sitemap.xml — built from the same route set the contract checks.
 *
 * Rules this file obeys (revamp §9):
 *  - only indexable pages (no thank-you, no 404, no admin, nothing noindex);
 *  - each <loc> is byte-identical to that page's canonical, so the base path and
 *    host come from the single config value inside canonical();
 *  - <lastmod> is the page's editorial date (content-dates.ts) or the article's
 *    own published/updated date — never the build clock;
 *  - no <changefreq>, no <priority>: search engines ignore both, and a stale
 *    value is worse than silence;
 *  - preview builds ship an empty sitemap and are never submitted.
 */
export const GET: APIRoute = async () => {
  if (import.meta.env.PREVIEW === '1') {
    return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    });
  }

  const offered = new Set(offeredServices().map((s) => s.slug));

  const staticPaths = [
    '/',
    '/about/',
    '/services/',
    '/projects/',
    '/process/',
    '/insights/',
    '/contact/',
    '/privacy-policy/',
    '/terms-of-use/',
    '/cookie-policy/',
    '/disclaimer/',
  ].map((path) => ({ path, lastmod: contentDates[path] }));

  const servicePaths = services
    .filter((s) => offered.has(s.slug))
    .map((s) => ({ path: `/services/${s.slug}/`, lastmod: contentDates[`/services/${s.slug}/`] }));

  const insights = await getCollection('insights');
  const insightPaths = insights.map((entry) => ({
    path: `/insights/${entry.id}/`,
    // The article owns its date; this is the one place a real publication date
    // exists, so it is used verbatim rather than inferred.
    lastmod: (entry.data.updated ?? entry.data.published).toISOString().slice(0, 10),
  }));

  const entries = [...staticPaths, ...servicePaths, ...insightPaths];
  const missing = entries.filter((entry) => !entry.lastmod);
  if (missing.length > 0) {
    throw new Error(
      `sitemap: no editorial date for ${missing.map((entry) => entry.path).join(', ')}. Add it to src/data/content-dates.ts.`,
    );
  }

  const urls = entries
    .map(
      ({ path, lastmod }) => `  <url>
    <loc>${canonical(path)}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`,
    )
    .join('\n');

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
