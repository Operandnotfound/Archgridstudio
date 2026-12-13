/**
 * Cookie consent — equal-prominence Accept / Reject / Customise, versioned,
 * re-openable, and the gate for every optional script.
 *
 * Nothing non-essential loads before consent. Google Consent Mode v2 defaults
 * are set to denied before any measurement library could run.
 */

const KEY = 'archgrid:consent';
export const CONSENT_VERSION = '1.0.0';

export interface ConsentState {
  version: string;
  necessary: true;
  analytics: boolean;
  timestamp: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function read(): ConsentState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentState;
    if (parsed.version !== CONSENT_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

function write(state: ConsentState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked — session-only consent still applies */
  }
}

function setConsentMode(analytics: boolean): void {
  // Consent Mode v2 defaults: denied until the visitor says otherwise.
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag(...args: unknown[]) {
      window.dataLayer!.push(args);
    };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: analytics ? 'granted' : 'denied',
  });
  window.gtag('consent', 'update', { analytics_storage: analytics ? 'granted' : 'denied' });
  window.dispatchEvent(new CustomEvent('archgrid:consent', { detail: { analytics } }));
}

export function getConsent(): ConsentState | null {
  return read();
}

export function hasAnalyticsConsent(): boolean {
  return read()?.analytics === true;
}

export function initConsent(): void {
  const banner = document.querySelector<HTMLElement>('#consent-banner');
  setConsentMode(false);

  const saved = read();
  if (saved) {
    document.body.dataset.consent = saved.analytics ? 'granted' : 'denied';
    setConsentMode(saved.analytics);
    return;
  }

  document.body.dataset.consent = 'pending';
  if (!banner) return;

  const options = banner.querySelector<HTMLFieldSetElement>('[data-consent-options]');
  const analyticsBox = banner.querySelector<HTMLInputElement>('[data-consent-analytics]');
  const customiseBtn = banner.querySelector<HTMLButtonElement>('[data-consent="customise"]');

  const show = (): void => {
    banner.hidden = false;
    requestAnimationFrame(() => {
      banner.dataset.open = 'true';
    });
  };

  show();

  const commit = (analytics: boolean): void => {
    write({ version: CONSENT_VERSION, necessary: true, analytics, timestamp: new Date().toISOString() });
    document.body.dataset.consent = analytics ? 'granted' : 'denied';
    setConsentMode(analytics);
    banner.dataset.open = 'false';
    window.setTimeout(() => {
      banner.hidden = true;
    }, 320);
  };

  banner.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-consent]');
    if (!target) return;
    const action = target.dataset.consent;
    if (action === 'accept') commit(true);
    else if (action === 'reject') commit(false);
    else if (action === 'save') commit(analyticsBox?.checked === true);
    else if (action === 'customise' && options && customiseBtn) {
      const open = options.hidden;
      options.hidden = !open;
      customiseBtn.setAttribute('aria-expanded', String(open));
    }
  });

  document.querySelectorAll<HTMLElement>('[data-open-consent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const state = read();
      if (analyticsBox) analyticsBox.checked = state?.analytics === true;
      banner.hidden = false;
      requestAnimationFrame(() => {
        banner.dataset.open = 'true';
      });
      customiseBtn?.focus();
    });
  });
}
