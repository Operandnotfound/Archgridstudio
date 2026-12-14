/**
 * The Design Gallery: one lightbox, one looping strip, one reveal observer.
 *
 * There is no hand-written drag physics here any more. The old carousel moved a
 * track with pointer maths, inertia and wheel handling; in the reduced tier it
 * fell back to CSS and in between it could leave a tall empty box and a strip
 * that would not move. The replacement splits the job by who is good at it:
 *
 *   - the infinite strip is a CSS animation over a row this module duplicates
 *     exactly once, so the loop is seamless and the browser owns the clock;
 *   - with reduced motion, or on the no-WebGL tier, the very same row is a
 *     native horizontal scroller — no JavaScript between the reader and the
 *     scroll;
 *   - the drop, the curtain and the blades are CSS transitions gated on
 *     `html.js`, `data-motion='full'` and a single `.is-in` class this module
 *     adds when the block arrives. Without any of that they are already shown.
 *
 * The lightbox is unchanged: it was proven, it is covered by an e2e test, and it
 * is the one place a concept visual is shown at size.
 */

import { lapDuration } from '../lib/marquee';

interface GalleryItem {
  /** Largest JPEG variant — the fallback for a browser without srcset support. */
  src: string;
  /** Complete srcsets built from src/data/images.json, not from filename math. */
  avif: string;
  webp: string;
  jpg: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  service: string;
  serviceHref: string;
}

function buildLightbox(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'lightbox';
  el.dataset.open = 'false';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Concept visual viewer');
  el.hidden = true;
  el.innerHTML = `
    <button type="button" class="lightbox__close" data-lightbox-close aria-label="Close viewer">✕</button>
    <div class="lightbox__inner">
      <div class="lightbox__stage" data-lightbox-stage>
        <img data-lightbox-img alt="" width="768" height="503" draggable="false" />
      </div>
      <button type="button" class="lightbox__nav lightbox__nav--prev" data-lightbox-prev aria-label="Previous concept visual">‹</button>
      <button type="button" class="lightbox__nav lightbox__nav--next" data-lightbox-next aria-label="Next concept visual">›</button>
      <div class="lightbox__bar">
        <div>
          <p class="vintage-label" style="margin:0">Illustrative concept visual</p>
          <p data-lightbox-caption style="margin:2px 0 0; color:var(--c-text-muted); font-size:var(--f-0)"></p>
        </div>
        <div class="lightbox__tools">
          <button type="button" class="lightbox__tool" data-lightbox-zoom-out aria-label="Zoom out">−</button>
          <span class="lightbox__count" data-lightbox-count aria-live="polite"></span>
          <button type="button" class="lightbox__tool" data-lightbox-zoom-in aria-label="Zoom in">+</button>
          <a class="btn btn--ghost btn--sm" data-lightbox-link href="#">View related service</a>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);
  return el;
}

/**
 * The strip. Each row is duplicated once so `translateX(-50%)` lands on an
 * identical frame — and the row is only told to animate after the clone exists,
 * because an un-cloned row looping would show a hole at the seam.
 */
function initMarquee(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-marquee]');
  if (roots.length === 0) return;

  const reduced = document.documentElement.dataset.motion === 'reduced';
  const tier0 = document.documentElement.dataset.tier === '0';

  roots.forEach((viewport) => {
    const rows = [...viewport.querySelectorAll<HTMLElement>('[data-marquee-row]')];
    if (rows.length === 0) return;

    // Static mode is CSS's job: the viewport becomes a native scroller and the
    // rows are left exactly as the HTML wrote them.
    if (reduced || tier0) {
      viewport.dataset.mode = 'static';
      return;
    }

    for (const row of rows) {
      for (const node of [...row.children]) {
        const clone = node.cloneNode(true) as HTMLElement;
        clone.setAttribute('aria-hidden', 'true');
        row.appendChild(clone);
      }
    }

    const pace = (): void => {
      for (const row of rows) {
        // `scrollWidth` includes the clone, so half of it is one lap's travel.
        const half = row.scrollWidth / 2;
        if (!half) continue;
        row.style.setProperty('--gal-dur', lapDuration(half));
        row.dataset.loop = 'true';
      }
    };

    pace();
    window.addEventListener('resize', pace, { passive: true });
    if (document.fonts && 'ready' in document.fonts) {
      void document.fonts.ready.then(pace).catch(() => undefined);
    }
    // Late-loading images can change the row width after first measure.
    window.addEventListener('load', pace, { once: true });
  });
}

/**
 * One observer for every movement. `.is-in` is the only state CSS needs; which
 * transform it drives is the stylesheet's business.
 */
function initGalleryReveals(): void {
  const items = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (items.length === 0) return;

  const show = (el: Element): void => el.classList.add('is-in');

  if (!('IntersectionObserver' in window)) {
    items.forEach(show);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          show(entry.target);
          io.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
  );

  items.forEach((el) => io.observe(el));

  // Belt and braces: a picture that never arrives is worse than a picture that
  // arrives without its transition. This sweep only reveals what is already on
  // screen — revealing the whole page on a timer would open every curtain long
  // before the reader walked through it.
  const sweep = (): void => {
    for (const el of items) {
      if (el.classList.contains('is-in')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) show(el);
    }
  };
  window.setInterval(sweep, 1500);
}

export function initGallery(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-gallery]');

  if (roots.length > 0) {
    let lightbox: HTMLElement | null = null;
    let lastFocus: HTMLElement | null = null;
    let activeItems: GalleryItem[] = [];
    let current = 0;
    let bound = false;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let maxScale = 3;

    const stageOf = (): HTMLElement | null => lightbox?.querySelector<HTMLElement>('[data-lightbox-stage]') ?? null;
    const imgOf = (): HTMLImageElement | null => lightbox?.querySelector<HTMLImageElement>('[data-lightbox-img]') ?? null;

    /** Zoom is capped by real pixels: never magnify past 1:1 by more than the cap. */
    const computeMaxScale = (): number => {
      const img = imgOf();
      if (!img || !img.naturalWidth || !img.clientWidth) return 3;
      return Math.max(1, Math.min(3, img.naturalWidth / img.clientWidth));
    };

    const applyZoom = (): void => {
      const img = imgOf();
      const stage = stageOf();
      if (!img || !stage) return;
      const limitX = (stage.clientWidth * (scale - 1)) / 2;
      const limitY = (stage.clientHeight * (scale - 1)) / 2;
      offsetX = Math.max(-limitX, Math.min(limitX, offsetX));
      offsetY = Math.max(-limitY, Math.min(limitY, offsetY));
      img.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
      img.dataset.zoomed = scale > 1.01 ? 'true' : 'false';
      const count = lightbox?.querySelector<HTMLElement>('[data-lightbox-count]');
      if (count) count.textContent = `Image ${current + 1} of ${activeItems.length} · ${scale.toFixed(1)}×`;
    };

    const setZoom = (next: number): void => {
      maxScale = computeMaxScale();
      scale = Math.max(1, Math.min(maxScale, Number(next.toFixed(2))));
      if (scale === 1) {
        offsetX = 0;
        offsetY = 0;
      }
      applyZoom();
    };

    const render = (): void => {
      const item = activeItems[current];
      const img = imgOf();
      if (!item || !img) return;
      // Every width listed in the manifest, straight from the build — the old
      // version derived the 480w file by string-replacing `-768.jpg` and would
      // have silently 404ed the day a filename changed.
      img.src = item.src;
      img.srcset = item.jpg;
      img.sizes = '(max-width: 900px) 94vw, 900px';
      img.alt = item.alt;
      img.width = item.width;
      img.height = item.height;
      scale = 1;
      offsetX = 0;
      offsetY = 0;
      applyZoom();
      const caption = lightbox?.querySelector<HTMLElement>('[data-lightbox-caption]');
      if (caption) caption.textContent = item.caption;
      const link = lightbox?.querySelector<HTMLAnchorElement>('[data-lightbox-link]');
      if (link) {
        link.href = item.serviceHref;
        link.textContent = `View ${item.service}`;
      }
      const count = lightbox?.querySelector<HTMLElement>('[data-lightbox-count]');
      if (count) count.textContent = `Image ${current + 1} of ${activeItems.length}`;
    };

    const closeViewer = (): void => {
      if (!lightbox || lightbox.hidden) return;
      lightbox.dataset.open = 'false';
      document.body.style.overflow = '';
      window.setTimeout(() => {
        if (lightbox) lightbox.hidden = true;
      }, 260);
      lastFocus?.focus();
    };

    const go = (delta: number): void => {
      if (activeItems.length === 0) return;
      current = (current + delta + activeItems.length) % activeItems.length;
      render();
    };

    const bindViewer = (el: HTMLElement): void => {
      bound = true;
      el.querySelector('[data-lightbox-close]')?.addEventListener('click', closeViewer);
      el.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => go(-1));
      el.querySelector('[data-lightbox-next]')?.addEventListener('click', () => go(1));
      el.querySelector('[data-lightbox-zoom-in]')?.addEventListener('click', () => setZoom(scale + 0.5));
      el.querySelector('[data-lightbox-zoom-out]')?.addEventListener('click', () => setZoom(scale - 0.5));
      el.addEventListener('click', (event) => {
        if (event.target === el) closeViewer();
      });

      const stage = stageOf();
      if (stage) {
        stage.addEventListener('dblclick', () => setZoom(scale > 1 ? 1 : 2));
        stage.addEventListener(
          'wheel',
          (event) => {
            event.preventDefault();
            setZoom(scale + (event.deltaY < 0 ? 0.25 : -0.25));
          },
          { passive: false },
        );

        let dragging = false;
        let startX = 0;
        let startY = 0;
        let baseX = 0;
        let baseY = 0;
        stage.addEventListener('pointerdown', (event) => {
          if (scale <= 1) return;
          dragging = true;
          startX = event.clientX;
          startY = event.clientY;
          baseX = offsetX;
          baseY = offsetY;
          stage.setPointerCapture(event.pointerId);
        });
        stage.addEventListener('pointermove', (event) => {
          if (!dragging) return;
          offsetX = baseX + (event.clientX - startX);
          offsetY = baseY + (event.clientY - startY);
          applyZoom();
        });
        const endDrag = (): void => {
          dragging = false;
        };
        stage.addEventListener('pointerup', endDrag);
        stage.addEventListener('pointercancel', endDrag);
      }

      document.addEventListener('keydown', (event) => {
        if (!lightbox || lightbox.hidden) return;
        switch (event.key) {
          case 'Escape':
            closeViewer();
            break;
          case 'ArrowRight':
            event.preventDefault();
            go(1);
            break;
          case 'ArrowLeft':
            event.preventDefault();
            go(-1);
            break;
          case '+':
          case '=':
            event.preventDefault();
            setZoom(scale + 0.5);
            break;
          case '-':
            event.preventDefault();
            setZoom(scale - 0.5);
            break;
          case '0':
            event.preventDefault();
            setZoom(1);
            break;
          case 'Tab': {
            const focusables = [...el.querySelectorAll<HTMLElement>('button, a[href]')];
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (!first || !last) break;
            if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            } else if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            }
            break;
          }
          default:
            break;
        }
      });
    };

    const openAt = (list: GalleryItem[], index: number, trigger: HTMLElement | null): void => {
      activeItems = list;
      current = index;
      lightbox ??= buildLightbox();
      if (!bound) bindViewer(lightbox);
      if (trigger) lastFocus = trigger;
      render();
      lightbox.hidden = false;
      requestAnimationFrame(() => {
        if (lightbox) lightbox.dataset.open = 'true';
      });
      document.body.style.overflow = 'hidden';
      lightbox.querySelector<HTMLButtonElement>('[data-lightbox-close]')?.focus();
    };

    // One JSON payload per gallery root, and every opener inside it — drop
    // plate, wall card or detail study — opens the same nine-item viewer.
    roots.forEach((root) => {
      const items = JSON.parse(root.dataset.items ?? '[]') as GalleryItem[];
      if (items.length === 0) return;

      // Reduced motion pauses the choreography, never the viewer: opening a
      // concept visual is navigation, not decoration.
      root.querySelectorAll<HTMLElement>('[data-gallery-open]').forEach((opener) => {
        opener.addEventListener('click', () => {
          openAt(items, Number(opener.dataset.galleryOpen), opener);
        });
      });
    });
  }

  initMarquee();
  initGalleryReveals();
}
