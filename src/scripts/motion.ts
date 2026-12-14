/** Scroll reveals, Ariadne thread, laurel growth, gold wipe transitions,
 *  and the persistent "Reduce effects" toggle. */

function reduced(): boolean {
  return document.documentElement.dataset.motion === 'reduced';
}

export function initReveals(): void {
  const items = document.querySelectorAll<HTMLElement>('.reveal');
  if (items.length === 0) return;

  if (reduced() || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
  );
  items.forEach((el) => io.observe(el));
}

export function initThread(): void {
  const timeline = document.querySelector<HTMLElement>('[data-thread]');
  if (!timeline) return;

  const step = (): void => {
    const rect = timeline.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.min(1, Math.max(0, (vh * 0.72 - rect.top) / rect.height));
    timeline.style.setProperty('--thread-progress', progress.toFixed(3));
  };

  let ticking = false;
  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      step();
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  step();
}

export function initLaurels(): void {
  const laurels = document.querySelectorAll<HTMLElement>('.laurel');
  if (laurels.length === 0) return;

  if (!('IntersectionObserver' in window) || reduced()) {
    laurels.forEach((l) => l.classList.add('is-grown'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-grown');
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.4 },
  );
  laurels.forEach((l) => {
    const paths = l.querySelectorAll<SVGPathElement>('path');
    paths.forEach((p) => {
      const len = Math.ceil(p.getTotalLength?.() ?? 300);
      p.style.setProperty('--len', String(len));
    });
    io.observe(l);
  });
}

/** Gold-leaf wipe for browsers without the View Transitions API. */
export function initTransitions(): void {
  if (reduced()) return;
  const doc = document as Document & { startViewTransition?: unknown };
  if (typeof doc.startViewTransition === 'function') return; // native handles it

  doc.documentElement.dataset.transition = 'ready';
  doc.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!link) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    if (url.pathname === location.pathname) return;

    event.preventDefault();
    document.documentElement.dataset.transition = 'wipe';
    window.setTimeout(() => {
      location.href = url.href;
    }, 380);
  });
}

export function initEffectsToggle(): void {
  // Qualify by element: boot.js writes data-reduce-effects on <html>, so a bare
  // attribute selector would also match the document root and toggle on any click.
  const buttons = document.querySelectorAll<HTMLButtonElement>('button[data-reduce-effects]');
  if (buttons.length === 0) return;

  const apply = (reducedNow: boolean): void => {
    document.documentElement.dataset.reduceEffects = reducedNow ? 'true' : 'false';
    if (reducedNow) {
      document.documentElement.dataset.tier = '0';
      document.documentElement.dataset.motion = 'reduced';
    } else {
      document.documentElement.dataset.tier = document.documentElement.dataset.webgl === '2' ? '2' : '1';
      document.documentElement.dataset.motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'reduced'
        : 'full';
    }
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(reducedNow)));
    window.dispatchEvent(new CustomEvent('archgrid:effects', { detail: { reduced: reducedNow } }));
  };

  const stored = localStorage.getItem('archgrid:reduce-effects');
  if (stored !== null) apply(stored === 'true');
  else buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.reduceEffects !== 'true';
      localStorage.setItem('archgrid:reduce-effects', String(next));
      apply(next);
    });
  });
}
