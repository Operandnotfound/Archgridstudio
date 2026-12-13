import { site, services, isVerified, offeredServices } from '../config/site.config';

export interface SeoInput {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
}

const host = site.canonicalHost.replace(/\/$/, '');

export const canonical = (path: string): string => {
  const clean = path === '/' ? '/' : `/${path.replace(/^\/+|\/+$/g, '')}/`;
  return `${host}${clean}`;
};

/** Absolute URL for an image path (handles Astro's hashed asset names). */
export const absImage = (src: string): string => {
  if (src.startsWith('http')) return src;
  return `${host}${src.startsWith('/') ? src : `/${src}`}`;
};

export const breadcrumbItems = (
  crumbs: Array<{ label: string; href?: string }>,
): Array<{ label: string; href?: string }> => [{ label: 'Home', href: '/' }, ...crumbs];

/* -------------------------------------------------------------------------- */
/* JSON-LD — generated from config only, never invented                        */
/* -------------------------------------------------------------------------- */

const ORG_ID = `${host}/#organization`;
const SITE_ID = `${host}/#website`;

export function organizationSchema() {
  const org: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: isVerified(site.tradingName) ? site.tradingName.value : site.brand,
    url: host,
    description: `${site.positioning}. ${site.corePromise}.`,
    logo: {
      '@type': 'ImageObject',
      url: `${host}/images/brand/archgrid-mark.png`,
      width: 512,
      height: 512,
    },
    image: `${host}/images/og/archgrid-studio.jpg`,
    sameAs: Object.values(site.social)
      .filter((s) => s.verified && !s.value.startsWith('__CONFIRM'))
      .map((s) => s.value),
  };
  if (isVerified(site.email)) org.email = site.email.value;
  if (isVerified(site.phone)) org.telephone = site.phone.value;
  if (isVerified(site.legalName)) {
    org.legalName = site.legalName.value;
    org.identifier = [];
  }
  if (isVerified(site.address)) {
    org.address = {
      '@type': 'PostalAddress',
      streetAddress: site.address.value,
      ...(isVerified(site.city) ? { addressLocality: site.city.value } : {}),
      addressCountry: 'IN',
    };
  }
  return org;
}

/** LocalBusiness is emitted ONLY when name, address, phone and city are verified. */
export function localBusinessSchema(): Record<string, unknown> | null {
  const ready =
    isVerified(site.legalName) &&
    isVerified(site.address) &&
    isVerified(site.phone) &&
    isVerified(site.city);
  if (!ready) return null;

  const lb: Record<string, unknown> = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${host}/#localbusiness`,
    name: site.legalName.value,
    url: host,
    image: `${host}/images/og/archgrid-studio.jpg`,
    telephone: site.phone.value,
    address: {
      '@type': 'PostalAddress',
      streetAddress: site.address.value,
      addressLocality: site.city.value,
      addressCountry: 'IN',
    },
    parentOrganization: { '@id': ORG_ID },
    areaServed: site.serviceAreas
      .filter((a) => a.verified)
      .map((a) => ({ '@type': 'City', name: a.name })),
  };
  if (isVerified(site.email)) lb.email = site.email.value;
  if (isVerified(site.businessHours)) lb.openingHours = site.businessHours.value;
  if (site.serviceAreas.filter((a) => a.verified).length === 0) delete lb.areaServed;
  return lb;
}

export function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': SITE_ID,
    url: host,
    name: site.brand,
    description: `${site.positioning}. ${site.tagline}`,
    publisher: { '@id': ORG_ID },
    inLanguage: 'en-IN',
  };
}

export function breadcrumbSchema(items: Array<{ label: string; href?: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.label,
      ...(item.href ? { item: canonical(item.href) } : {}),
    })),
  };
}

export function serviceSchema(opts: {
  name: string;
  description: string;
  path: string;
  serviceType: string;
  image: string;
}) {
  return {
    '@type': 'Service',
    '@id': `${canonical(opts.path)}#service`,
    name: opts.name,
    serviceType: opts.serviceType,
    description: opts.description,
    url: canonical(opts.path),
    image: absImage(opts.image),
    provider: { '@id': ORG_ID },
    areaServed: { '@type': 'Country', name: 'India' },
  };
}

export function articleSchema(opts: {
  headline: string;
  description: string;
  path: string;
  image: string;
  datePublished: string;
  dateModified: string;
  authorName?: string;
}) {
  return {
    '@type': 'Article',
    '@id': `${canonical(opts.path)}#article`,
    headline: opts.headline,
    description: opts.description,
    image: absImage(opts.image),
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    inLanguage: 'en-IN',
    author: opts.authorName
      ? { '@type': 'Person', name: opts.authorName }
      : { '@type': 'Organization', name: site.brand, '@id': ORG_ID },
    publisher: { '@id': ORG_ID },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical(opts.path) },
    isAccessibleForFree: true,
  };
}

export function contactPageSchema(path = '/contact/') {
  return {
    '@type': 'ContactPage',
    '@id': `${canonical(path)}#contactpage`,
    url: canonical(path),
    name: `Contact ${site.brand}`,
    isPartOf: { '@id': SITE_ID },
    about: { '@id': ORG_ID },
  };
}

export function faqSchema(faqs: Array<{ q: string; a: string }>) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** Full @graph for any page. */
export function graph(nodes: Array<Record<string, unknown> | null>) {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes.filter((n): n is Record<string, unknown> => n !== null),
  };
}

/** Sitemap entries — every public, indexable page. */
export interface SitemapEntry {
  path: string;
  lastmod: string;
  priority: number;
  changefreq: 'weekly' | 'monthly' | 'yearly';
}

export const staticSitemapEntries = (): SitemapEntry[] => [
  { path: '/', lastmod: '2026-12-13', priority: 1.0, changefreq: 'monthly' },
  { path: '/about/', lastmod: '2026-12-13', priority: 0.8, changefreq: 'monthly' },
  { path: '/services/', lastmod: '2026-12-13', priority: 0.9, changefreq: 'monthly' },
  { path: '/projects/', lastmod: '2026-12-13', priority: 0.8, changefreq: 'monthly' },
  { path: '/process/', lastmod: '2026-12-13', priority: 0.8, changefreq: 'monthly' },
  { path: '/insights/', lastmod: '2026-12-13', priority: 0.7, changefreq: 'weekly' },
  { path: '/contact/', lastmod: '2026-12-13', priority: 0.9, changefreq: 'yearly' },
  { path: '/privacy-policy/', lastmod: '2026-12-13', priority: 0.3, changefreq: 'yearly' },
  { path: '/terms-of-use/', lastmod: '2026-12-13', priority: 0.3, changefreq: 'yearly' },
  { path: '/cookie-policy/', lastmod: '2026-12-13', priority: 0.3, changefreq: 'yearly' },
  { path: '/disclaimer/', lastmod: '2026-12-13', priority: 0.3, changefreq: 'yearly' },
  ...offeredServices().map((s) => ({
    path: `/services/${s.slug}/`,
    lastmod: '2026-12-13',
    priority: 0.8,
    changefreq: 'monthly' as const,
  })),
];

export { services };
