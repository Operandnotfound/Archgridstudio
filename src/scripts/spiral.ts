/**
 * Action Spiral — the Home signature scroll sequence.
 *
 * Ten service stations are positioned along a logarithmic spiral in 3D. Scroll
 * progress drives the whole stage (GSAP ScrollTrigger, pinned), while keyboard
 * arrows, Home/End and the on-screen buttons move between stations. Without
 * GSAP, reduced motion or WebGL the vertical list fallback is what renders.
 */

const TAU = Math.PI * 2;

/** Logarithmic ("golden") spiral position for station i of n. */
function spiralPoint(i: number, n: number): { x: number; y: number; z: number; rot: number; scale: number } {
  const t = i / Math.max(1, n - 1);
  const theta = t * TAU * 1.35;
  const radius = 460 * Math.pow(0.86, t * 9);
  return {
    x: Math.cos(theta) * radius,
    y: Math.sin(theta) * radius * 0.34,
    z: -t * 1600,
    rot: (theta * 180) / Math.PI * 0.35,
    scale: 1 - t * 0.34,
  };
}

export async function initSpiral(): Promise<void> {
  const root = document.querySelector<HTMLElement>('section[data-spiral]');
  if (!root) return;
  const goStatic = (): void => {
    // The section and its list are swapped by CSS, so the decision has to reach
    // the document root: `data-static` on the section could not reveal a sibling.
    document.documentElement.dataset.spiral = 'static';
    root.dataset.static = 'true';
  };

  if (document.documentElement.dataset.motion === 'reduced') return;
  if (document.documentElement.dataset.tier === '0') return;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 720px)').matches) {
    // Small screens keep the static list: pinning ten panels on a phone hurts
    // more than it impresses. The list is fully navigable.
    goStatic();
    return;
  }

  const stations = [...root.querySelectorAll<HTMLElement>('[data-station]')];
  if (stations.length === 0) return;

  let gsap: typeof import('gsap').gsap;
  let ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger;
  try {
    ({ gsap } = await import('gsap'));
    ({ ScrollTrigger } = await import('gsap/ScrollTrigger'));
  } catch {
    goStatic();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  const stage = root.querySelector<HTMLElement>('[data-spiral-stage]');
  const progressBar = root.querySelector<HTMLElement>('[data-spiral-progress]');
  const counter = root.querySelector<HTMLElement>('[data-spiral-counter]');
  const ring = root.querySelector<HTMLElement>('[data-spiral-ring]');
  const prevBtn = root.querySelector<HTMLButtonElement>('[data-spiral-prev]');
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-spiral-next]');
  const total = stations.length;
  let index = 0;
  let scrollProxy = { p: 0 };

  const paint = (active: number, settle = false): void => {
    stations.forEach((station, i) => {
      const delta = i - active;
      let state: 'active' | 'prev' | 'next' | 'far';
      if (delta === 0) state = 'active';
      else if (delta === -1) state = 'prev';
      else if (delta === 1) state = 'next';
      else state = 'far';
      station.dataset.state = state;
      station.setAttribute('aria-hidden', String(state !== 'active'));

      if (settle) {
        const p = spiralPoint(i, total);
        station.style.setProperty('--sx', `${p.x.toFixed(1)}px`);
        station.style.setProperty('--sy', `${p.y.toFixed(1)}px`);
      }
    });
    const fraction = (active + 1) / total;
    if (progressBar) {
      progressBar.style.setProperty('--p', fraction.toFixed(4));
      progressBar.setAttribute('aria-valuenow', String(active + 1));
      progressBar.setAttribute('aria-valuetext', `Station ${active + 1} of ${total}`);
    }
    if (ring) ring.style.setProperty('--ring', String(fraction));
    if (counter) counter.textContent = `Station ${active + 1} of ${total}`;
    root.dataset.index = String(active);
  };

  const goTo = (next: number): void => {
    index = Math.max(0, Math.min(total - 1, next));
    paint(index);
    const trigger = ScrollTrigger.getAll().find((t) => (t.vars as { id?: string }).id === 'spiral');
    if (trigger) {
      const target = trigger.start + ((trigger.end - trigger.start) * index) / Math.max(1, total - 1);
      window.scrollTo({ top: target, behavior: 'smooth' });
    }
  };

  paint(0, true);

  const scrub = gsap.timeline({
    scrollTrigger: {
      id: 'spiral',
      trigger: root,
      start: 'top top',
      end: () => `+=${window.innerHeight * (total - 1) * 0.9}`,
      scrub: 0.6,
      // Pin the SECTION. The stage lives inside `.spiral__pin`, which is
      // `height: 100svh; overflow: clip` — a pin-spacer created in there is
      // clipped away, so the section had no extra scroll length, the pin ended
      // immediately and the page scrolled straight past it. Pinning the section
      // puts the spacer in normal flow, where it belongs.
      pin: root,
      pinSpacing: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        scrollProxy.p = self.progress;
        const next = Math.min(total - 1, Math.round(self.progress * (total - 1)));
        if (next !== index) {
          index = next;
          paint(index);
        }
        if (progressBar) {
          const pct = ((self.progress * (total - 1) + 1) / total) * 100;
          progressBar.style.setProperty('--p', Math.min(1, pct / 100).toFixed(4));
        }
      },
    },
  });

  // Camera-like drift of the whole stage along the spiral.
  scrub.to(stage, {
    rotateY: 26,
    rotateX: -8,
    z: 120,
    ease: 'none',
  });

  // The stations' transform and opacity belong to CSS (`[data-state]`), which
  // paints exactly one active card, one neighbour on each side and hides the
  // rest. GSAP used to write inline transforms onto the same elements at the
  // same time, so the two fought every frame: cards ghosted and stacked.
  // The camera (stage rotate/z) is the only thing the timeline animates here.

  // T-01: the pin length is measured in pixels. A rotation, a resize or a font
  // swap changes both the viewport and the layout, so re-measure instead of
  // trusting the values captured on first paint.
  let refreshFrame = 0;
  const refresh = (): void => {
    if (refreshFrame) return;
    refreshFrame = window.requestAnimationFrame(() => {
      refreshFrame = 0;
      ScrollTrigger.refresh();
      paint(index, true);
    });
  };
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('orientationchange', refresh, { passive: true });
  window.addEventListener('load', refresh, { once: true });
  if (document.fonts && 'ready' in document.fonts) {
    void document.fonts.ready.then(refresh).catch(() => undefined);
  }

  // Pinning can be declined (an odd ancestor, a browser quirk, a failed
  // refresh). If the trigger has no pinned element, the section would scroll
  // past as ten stacked cards — the exact bug this rewrite fixes. Detect it and
  // hand over to the list rather than shipping a dead section.
  window.requestAnimationFrame(() => {
    const created = ScrollTrigger.getAll().find((t) => (t.vars as { id?: string }).id === 'spiral');
    const pinned = (created as unknown as { pin?: Element } | undefined)?.pin;
    if (!pinned) {
      goStatic();
      return;
    }
    document.documentElement.dataset.spiral = 'live';
  });

  prevBtn?.addEventListener('click', () => goTo(index - 1));
  nextBtn?.addEventListener('click', () => goTo(index + 1));

  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      goTo(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      goTo(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(total - 1);
    }
  });

  // Clean up GSAP on navigation away so the next page starts fresh.
  document.addEventListener(
    'astro:before-preparation',
    () => {
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      if (refreshFrame) window.cancelAnimationFrame(refreshFrame);
      ScrollTrigger.getAll().forEach((t) => t.kill());
      gsap.globalTimeline.clear();
    },
    { once: true },
  );
}
