import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { offeredServices } from '../config/site.config';
import { canonical } from '../lib/seo';
import { services } from '../data/services';

export const GET: APIRoute = async () => {
  if (import.meta.env.PREVIEW === '1') {
    return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    });
  }

  const offered = new Set(offeredServices().map((s) => s.slug));

  const staticPaths: Array<[string, number, string, string]> = [
    ['/', 1.0, 'monthly', '2026-12-13'],
    ['/about/', 0.8, 'monthly', '2026-12-13'],
    ['/services/', 0.9, 'monthly', '2026-12-13'],
    ['/projects/', 0.8, 'monthly', '2026-12-13'],
    ['/process/', 0.8, 'monthly', '2026-12-13'],
    ['/insights/', 0.7, 'weekly', '2026-12-13'],
    ['/contact/', 0.9, 'yearly', '2026-12-13'],
    ['/privacy-policy/', 0.3, 'yearly', '2026-12-13'],
    ['/terms-of-use/', 0.3, 'yearly', '2026-12-13'],
    ['/cookie-policy/', 0.3, 'yearly', '2026-12-13'],
    ['/disclaimer/', 0.3, 'yearly', '2026-12-13'],
  ];

  const servicePaths = services
    .filter((s) => offered.has(s.slug))
    .map<[string, number, string, string]>((s) => [`/services/${s.slug}/`, 0.8, 'monthly', '2026-12-13']);

  const insights = await getCollection('insights');
  const insightPaths = insights.map<[string, number, string, string]>((entry) => [
    `/insights/${entry.id}/`,
    0.6,
    'monthly',
    (entry.data.updated ?? entry.data.published).toISOString().slice(0, 10),
  ]);

  const urls = [...staticPaths, ...servicePaths, ...insightPaths]
    .map(
      ([path, priority, changefreq, lastmod]) => `  <url>
    <loc>${canonical(path)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority.toFixed(1)}</priority>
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
      'X-Robots-Tag': 'noindex',
    },
  });
};
