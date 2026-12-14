/**
 * ARCHGRID STUDIO — single source of truth for every company fact.
 *
 * RULE (from the company profile deck): nothing below marked `verified: false`
 * may be rendered as fact. Sections that depend on unverified values are
 * automatically hidden/omitted until the owner confirms them and flips the flag.
 *
 * Placeholder convention: any string starting with "__CONFIRM" is unresolved.
 * `npm run build:prod` FAILS while any placeholder remains;
 * `npm run build:preview` only warns. See scripts/check-placeholders.mjs.
 */

export interface Verified<T> {
  value: T;
  verified: boolean;
}

export interface ServiceConfig {
  slug: string;
  offered: boolean;
  /** "__CONFIRM__" until the owner states in-house vs partner-delivered. */
  deliveryModel: string;
  verified: boolean;
}

export interface ServiceArea {
  name: string;
  /** Unique, locally relevant content. Empty => no location section is generated. */
  blurb: string;
  verified: boolean;
}

export const site = {
  brand: 'ARCHGRID STUDIO',
  tagline: 'Designing Spaces. Creating Experiences.',
  positioning: 'Architecture, interior design and coordinated execution',
  corePromise: 'Thoughtful design, functional planning and careful execution',
  canonicalHost: 'https://archgridstudio.com',
  canonicalHostVerified: false as boolean,

  legalName: { value: '__CONFIRM_LEGAL_NAME__', verified: false } as Verified<string>,
  tradingName: { value: 'ARCHGRID STUDIO', verified: true } as Verified<string>,
  city: { value: '__CONFIRM_CITY__', verified: false } as Verified<string>,
  address: { value: '__CONFIRM_ADDRESS__', verified: false } as Verified<string>,
  phone: { value: '+91-8796122271', verified: true } as Verified<string>,
  whatsapp: { value: '+91-8796122271', verified: true } as Verified<string>,
  email: { value: 'info@archgridstudio.com', verified: true } as Verified<string>,
  businessHours: { value: '__CONFIRM_BUSINESS_HOURS__', verified: false } as Verified<string>,
  gstin: { value: '__CONFIRM_GSTIN__', verified: false } as Verified<string>,
  cin: { value: '__CONFIRM_CIN__', verified: false } as Verified<string>,
  reviewer: { value: '__CONFIRM_REVIEWER__', verified: false } as Verified<string>,

  serviceAreas: [] as ServiceArea[],

  social: {
    instagram: { value: 'https://www.instagram.com/archgrid_studio7/', verified: true } as Verified<string>,
    linkedin: { value: '__CONFIRM_LINKEDIN_URL__', verified: false } as Verified<string>,
    pinterest: { value: '__CONFIRM_PINTEREST_URL__', verified: false } as Verified<string>,
    behance: { value: '__CONFIRM_BEHANCE_URL__', verified: false } as Verified<string>,
    houzz: { value: '__CONFIRM_HOUZZ_URL__', verified: false } as Verified<string>,
  },

  /** Analytics stays null until the owner provides an ID and consent is given. */
  analytics: null as null | { provider: 'ga4'; measurementId: string },

  /** Data retention (months) for enquiries; chat_unmatched uses days. */
  retentionMonths: 24,
  chatUnmatchedRetentionDays: 90,

  /** Policy versions — bump when a legal page changes; stored with each consent. */
  policyVersion: '1.0.0',
  policyEffectiveDate: '2026-12-13',

  /** Grievance / Data Protection officer block (shown only when verified). */
  grievanceOfficer: {
    name: { value: '__CONFIRM_GRIEVANCE_OFFICER_NAME__', verified: false } as Verified<string>,
    email: { value: '__CONFIRM_GRIEVANCE_OFFICER_EMAIL__', verified: false } as Verified<string>,
    phone: { value: '__CONFIRM_GRIEVANCE_OFFICER_PHONE__', verified: false } as Verified<string>,
  },

  /** Turnstile (optional bot protection) — off until keys are provided. */
  turnstile: { siteKey: null as null | string, secretKey: null as null | string },

  /** SMTP defaults for Hostinger hPanel — owner must verify in DEPLOYMENT.md. */
  smtp: {
    host: 'smtp.hostinger.com',
    port: 465,
    encryption: 'ssl',
    fromName: 'ARCHGRID STUDIO',
  },
} as const;

/** The 10 services from deck section 2. HVAC is included but config-gated. */
export const services: ServiceConfig[] = [
  { slug: 'interior-design-and-execution', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'false-ceiling-and-electrical', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'tiles-and-flooring', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'epoxy-flooring', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'aluminium-and-glass', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'wooden-and-modular', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'wall-design-and-finishes', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'commercial-projects', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'residential-projects', offered: true, deliveryModel: '__CONFIRM__', verified: false },
  { slug: 'hvac-solutions', offered: true, deliveryModel: '__CONFIRM__', verified: false },
];

/** Portfolio state. Real projects live in src/content/projects/*.md. */
export const portfolio = {
  realProjectsVerified: false,
};

/** Team, certifications, awards, testimonials — all hidden until verified. */
export const trust = {
  team: [] as Array<{ name: string; role: string; qualifications: string; verified: boolean }>,
  certifications: [] as Array<{ name: string; issuer: string; validUntil: string; verified: boolean }>,
  awards: [] as Array<{ name: string; issuer: string; year: string; verified: boolean }>,
  testimonials: [] as Array<{ quote: string; author: string; permission: boolean; verified: boolean }>,
};

/** Helpers used across pages, JSON-LD, chatbot and email templates. */
export const isVerified = (v: Verified<unknown>): boolean => v.verified === true;
export const isPlaceholder = (v: unknown): boolean =>
  typeof v === 'string' && v.startsWith('__CONFIRM');

export const offeredServices = (): ServiceConfig[] => services.filter((s) => s.offered);

export const contactChannels = () => {
  const channels: Array<{ kind: 'phone' | 'whatsapp' | 'email'; label: string; href: string }> = [];
  if (isVerified(site.phone)) {
    channels.push({ kind: 'phone', label: site.phone.value, href: `tel:${site.phone.value.replace(/[^\d+]/g, '')}` });
  }
  if (isVerified(site.whatsapp)) {
    const digits = site.whatsapp.value.replace(/\D/g, '');
    channels.push({
      kind: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/${digits}?text=${encodeURIComponent('Hello ARCHGRID STUDIO, I would like to discuss a project.')}`,
    });
  }
  if (isVerified(site.email)) {
    channels.push({ kind: 'email', label: site.email.value, href: `mailto:${site.email.value}` });
  }
  return channels;
};
