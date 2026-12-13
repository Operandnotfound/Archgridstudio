import type { APIRoute } from 'astro';
import { site } from '../config/site.config';

export const GET: APIRoute = () => {
  const host = site.canonicalHost.replace(/\/$/, '');
  const body = [
    '# ARCHGRID STUDIO — public crawling policy',
    'User-agent: *',
    'Allow: /',
    '# Private areas are protected by authentication and return noindex headers;',
    '# they are not listed here so the paths are not advertised.',
    'Disallow: /api/',
    '',
    `Sitemap: ${host}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
