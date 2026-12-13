/**
 * Infinite Gallery — seamless wrap, drag, wheel, keyboard and inertia.
 * Falls back to a CSS scroll-snap strip when JS/WebGL tiers are unavailable.
 * Every item opens an accessible lightbox with the mandatory concept label.
 */

interface GalleryItem {
  src: string;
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
      <img data-lightbox-img alt="" width="1920" height="1280" />
      <div class="lightbox__bar">
        <div>
          <p class="vintage-label" style="margin:0">Illustrative concept visual</p>
          <p data-lightbox-caption style="margin:2px 0 0; color:var(--c-text-muted); font-size:var(--f-0)"></p>
        </div>
        <a class="btn btn--ghost btn--sm" data-lightbox-link href="#">View related service</a>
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

  const openLightbox = (item: GalleryItem, trigger: HTMLElement): void => {
    lightbox ??= buildLightbox();
    lastFocus = trigger;
    const img = lightbox.querySelector<HTMLImageElement>('[data-lightbox-img]')!;
    img.src = item.src;
    img.alt = item.alt;
    lightbox.querySelector('[data-lightbox-caption]')!.textContent = item.caption;
    const link = lightbox.querySelector<HTMLAnchorElement>('[data-lightbox-link]')!;
    link.href = item.serviceHref;
    link.textContent = `View ${item.service}`;

    lightbox.hidden = false;
    requestAnimationFrame(() => {
      lightbox!.dataset.open = 'true';
    });
    document.body.style.overflow = 'hidden';
    lightbox.querySelector<HTMLButtonElement>('[data-lightbox-close]')?.focus();

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') {
        const focusables = [...lightbox!.querySelectorAll<HTMLElement>('button, a[href]')];
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      }
    };
    const close = (): void => {
      if (!lightbox) return;
      lightbox.dataset.open = 'false';
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      window.setTimeout(() => {
        lightbox!.hidden = true;
      }, 260);
      lastFocus?.focus();
    };
    document.addEventListener('keydown', onKey);
    lightbox.querySelector('[data-lightbox-close]')?.addEventListener('click', close, { once: true });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) close();
    }, { once: true });
  };

  roots.forEach((root) => {
    const viewport = root.querySelector<HTMLElement>('.gallery__viewport');
    const track = root.querySelector<HTMLElement>('.gallery__track');
    if (!viewport || !track) return;

    const items: GalleryItem[] = JSON.parse(root.dataset.items ?? '[]') as GalleryItem[];
    const buttons = [...track.querySelectorAll<HTMLButtonElement>('button[data-gallery-open]')];

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.galleryOpen);
        const item = items[idx];
        if (item) openLightbox(item, btn);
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
          const idx = Number(b.dataset.galleryOpen);
          const item = items[idx];
          if (item) openLightbox(item, b);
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
    };

    const kick = (): void => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    viewport.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      dragging = true;
      viewport.dataset.dragging = 'true';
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
