/**
 * Infinite Gallery — seamless wrap, drag, wheel, keyboard and inertia.
 * Falls back to a CSS scroll-snap strip when JS/WebGL tiers are unavailable.
 * Every item opens an accessible lightbox with the mandatory concept label.
 */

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

export function initGallery(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-gallery]');
  if (roots.length === 0) return;

  const reduced = document.documentElement.dataset.motion === 'reduced';
  const tier0 = document.documentElement.dataset.tier === '0';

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
      stage.addEventListener('wheel', (event) => {
        event.preventDefault();
        setZoom(scale + (event.deltaY < 0 ? 0.25 : -0.25));
      }, { passive: false });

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

  roots.forEach((root) => {
    const viewport = root.querySelector<HTMLElement>('.gallery__viewport');
    const track = root.querySelector<HTMLElement>('.gallery__track');
    if (!viewport || !track) return;

    const items: GalleryItem[] = JSON.parse(root.dataset.items ?? '[]') as GalleryItem[];
    const buttons = [...track.querySelectorAll<HTMLButtonElement>('button[data-gallery-open]')];

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        openAt(items, Number(btn.dataset.galleryOpen), btn);
      });
    });

    if (tier0 || reduced) {
      // CSS fallback: native horizontal scrolling, no JS transforms.
      return;
    }

    // Duplicate the set once so the loop has no visible seam.
    const originals = [...track.children];
    for (const node of originals) {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.setAttribute('aria-hidden', 'true');
      clone.querySelectorAll('button').forEach((b) => {
        b.tabIndex = -1;
        b.addEventListener('click', () => {
          openAt(items, Number(b.dataset.galleryOpen), b);
        });
      });
      track.appendChild(clone);
    }

    let offset = 0;
    let velocity = 0;
    let dragging = false;
    let startX = 0;
    let startOffset = 0;
    let lastX = 0;
    let raf = 0;
    const dots = [...root.querySelectorAll<HTMLButtonElement>('.gallery__dot')];

    const setWidth = (): number => track.scrollWidth / 2;

    const apply = (): void => {
      const half = setWidth();
      if (half > 0) {
        if (offset <= -half) offset += half;
        if (offset > 0) offset -= half;
      }
      track.style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0)`;
      if (dots.length) {
        const perItem = half / Math.max(1, dots.length);
        const activeCount = perItem > 0 ? Math.floor((-offset + viewport.clientWidth / 2) / perItem) % dots.length : 0;
        dots.forEach((d, i) => d.setAttribute('aria-current', String(i === activeCount)));
      }
    };

    const tick = (): void => {
      if (!dragging) {
        offset += velocity;
        velocity *= 0.94;
        if (Math.abs(velocity) < 0.08) velocity = 0;
        apply();
      }
      raf = velocity !== 0 || dragging ? requestAnimationFrame(tick) : 0;
      // The track stops being a compositor layer the moment it stops moving.
      if (!raf) track.style.willChange = '';
    };

    const kick = (): void => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      dragging = true;
      viewport.dataset.dragging = 'true';
      track.style.willChange = 'transform';
      startX = lastX = event.clientX;
      startOffset = offset;
      velocity = 0;
      viewport.setPointerCapture(event.pointerId);
      kick();
    });

    viewport.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const dx = event.clientX - startX;
      offset = startOffset + dx;
      velocity = event.clientX - lastX;
      lastX = event.clientX;
      apply();
    });

    const endDrag = (): void => {
      if (!dragging) return;
      dragging = false;
      delete viewport.dataset.dragging;
      // Inertia: convert the last movement into a decaying glide.
      velocity = Math.max(-32, Math.min(32, velocity * 1.6));
      kick();
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('pointerleave', endDrag);

    viewport.addEventListener(
      'wheel',
      (event) => {
        if (Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
        event.preventDefault();
        velocity += event.deltaX * 0.06;
        kick();
      },
      { passive: false },
    );

    viewport.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        velocity = -18;
        kick();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        velocity = 18;
        kick();
      }
    });

    dots.forEach((dot, i) => {
      dot.addEventListener('click', () => {
        const half = setWidth();
        const perItem = half / Math.max(1, dots.length);
        offset = -i * perItem;
        apply();
      });
    });

    window.addEventListener('resize', apply);
    apply();
    kick();
  });
}
