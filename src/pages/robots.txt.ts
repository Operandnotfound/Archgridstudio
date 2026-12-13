import type { APIRoute } from 'astro';
import { site } from '../config/site.config';

export const GET: APIRoute = () => {
  // A preview deployment must never be indexed: it duplicates the live site and
  // carries unverified placeholder facts.
  if (import.meta.env.PREVIEW === '1') {
    return new Response('User-agent: *\nDisallow: /\n', {
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' },
    });
  }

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
