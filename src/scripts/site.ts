/**
 * Client entry. Everything here is progressive enhancement: the site is fully
 * readable and the enquiry form fully usable with this file absent.
 */
import { initHeader } from './header';
import { initConsent } from './consent';
import { initCursor } from './cursor';
import { initReveals, initThread, initLaurels, initTransitions, initEffectsToggle } from './motion';
import { initGallery } from './gallery';
import { initZeroG } from './zerog';
import { initChat } from './chat';
import { initWebGL } from './webgl-loader';
import { initEnquiryForm } from './form';

/**
 * Mobile sticky enquiry bar (Fitts's law).
 *
 * Shown only on small screens, only after the visitor has read past the first
 * screenful, and never while the consent banner or the assistant panel owns the
 * bottom of the viewport. It is an <a>, so it works without this file at all.
 */
function initStickyCta(): void {
  const bar = document.querySelector<HTMLElement>('[data-sticky-cta]');
  if (!bar) return;

  const smallScreen = window.matchMedia('(max-width: 900px)');
  const banner = document.querySelector<HTMLElement>('#consent-banner');
  const chat = document.querySelector<HTMLElement>('.chat-panel');
  let visible = false;

  const update = (): void => {
    const bannerOpen = banner?.getAttribute('data-open') === 'true';
    const chatOpen = chat?.getAttribute('data-open') === 'true';
    const atEnd = window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 240;
    const shouldShow =
      smallScreen.matches && window.scrollY > 520 && !bannerOpen && !chatOpen && !atEnd;
    if (shouldShow === visible) return;
    visible = shouldShow;
    bar.hidden = !shouldShow;
    document.body.classList.toggle('has-sticky-cta', shouldShow);
  };

  let frame = 0;
  const schedule = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  smallScreen.addEventListener('change', schedule);
  // Consent and chat toggle data-open without scrolling.
  const observer = new MutationObserver(update);
  if (banner) observer.observe(banner, { attributes: true, attributeFilter: ['data-open'] });
  if (chat) observer.observe(chat, { attributes: true, attributeFilter: ['data-open'] });
  update();
}


/** Client preview: the badge is dismissible and the choice lasts the session. */
function initPreviewBadge(): void {
  const badge = document.querySelector<HTMLElement>('.preview-badge');
  if (!badge) return;
  const close = badge.querySelector<HTMLButtonElement>('[data-preview-dismiss]');
  if (sessionStorage.getItem('archgrid:preview-badge') === 'hidden') badge.hidden = true;
  close?.addEventListener('click', () => {
    badge.hidden = true;
    sessionStorage.setItem('archgrid:preview-badge', 'hidden');
  });
}

/** Reading progress: one rAF-throttled scroll reader, only on article pages. */
const initReadingProgress = (): void => {
  const bar = document.querySelector<HTMLElement>('[data-reading-progress] span');
  if (!bar) return;
  let frame = 0;
  const update = (): void => {
    frame = 0;
    const article = document.querySelector<HTMLElement>('article');
    if (!article) return;
    const rect = article.getBoundingClientRect();
    const total = Math.max(1, rect.height - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / total));
    bar.style.setProperty('--reading', progress.toFixed(4));
  };
  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
};

const run = (): void => {
  initPreviewBadge();
  initHeader();
  initConsent();
  initReveals();
  initThread();
  initLaurels();
  initTransitions();
  initEffectsToggle();
  initGallery();
  initZeroG();
  initCursor();
  initChat();
  initEnquiryForm();
  initStickyCta();
  initReadingProgress();
  initWebGL();

  // The Action Spiral pulls GSAP only on pages that contain one.
  if (document.querySelector('section[data-spiral]')) {
    void import('./spiral').then((m) => m.initSpiral());
  }

  document.documentElement.dataset.ready = 'true';
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', run, { once: true });
} else {
  run();
}
