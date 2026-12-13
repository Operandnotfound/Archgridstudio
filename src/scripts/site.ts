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

const run = (): void => {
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
  initWebGL();

  // The Action Spiral pulls GSAP only on pages that contain one.
  if (document.querySelector('[data-spiral]')) {
    void import('./spiral').then((m) => m.initSpiral());
  }

  document.documentElement.dataset.ready = 'true';
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', run, { once: true });
} else {
  run();
}
