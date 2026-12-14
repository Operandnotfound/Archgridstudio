/**
 * Contact-link formatting, extracted so it can be tested.
 *
 * A phone number reaches the page as one string and leaves as two different
 * hrefs: `tel:` wants the separators gone but the `+` kept, `wa.me` wants digits
 * only and no `+`. Getting either wrong is silent — the link looks fine and
 * dials nothing.
 */

/** RFC 3966: tel:+digits, optional separators, no spaces. */
export const TEL_RE = /^tel:\+?\d{6,15}$/;

export function telHref(value: string): string {
  return `tel:${value.replace(/[^\d+]/g, '')}`;
}

export function waHref(value: string, message?: string): string {
  const digits = value.replace(/\D/g, '');
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
