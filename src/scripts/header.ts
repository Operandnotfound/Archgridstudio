/** Header behaviour: sticky state, hide-on-scroll-down, services menu, mobile drawer. */

export function initHeader(): void {
  const header = document.querySelector<HTMLElement>('[data-header]');
  if (!header) return;

  let lastY = window.scrollY;
  let ticking = false;

  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 24);
      const goingDown = y > lastY && y > 240;
      const menuOpen = document.querySelector('[data-mobile-nav][data-open="true"]');
      header.classList.toggle('is-hidden', Boolean(goingDown) && !menuOpen);
      lastY = y;
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Services dropdown: hover on fine pointers, click/Enter always.
  document.querySelectorAll<HTMLElement>('[data-menu-root]').forEach((root) => {
    const trigger = root.querySelector<HTMLElement>('[data-menu-trigger]');
    const panel = root.querySelector<HTMLElement>('[data-menu-panel]');
    if (!trigger || !panel) return;

    const open = (state: boolean): void => {
      panel.dataset.open = String(state);
      trigger.setAttribute('aria-expanded', String(state));
    };

    let hoverTimer = 0;
    root.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      window.clearTimeout(hoverTimer);
      open(true);
    });
    root.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      hoverTimer = window.setTimeout(() => open(false), 160);
    });
    trigger.addEventListener('click', (event) => {
      // First click opens the menu; a second click (or Enter on a link target) follows.
      if (panel.dataset.open !== 'true') {
        event.preventDefault();
        open(true);
      }
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        open(false);
        trigger.focus();
      }
    });
    document.addEventListener('click', (event) => {
      if (!root.contains(event.target as Node)) open(false);
    });
  });

  // Mobile drawer
  const toggle = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const drawer = document.querySelector<HTMLElement>('[data-mobile-nav]');
  const closeBtn = document.querySelector<HTMLButtonElement>('[data-nav-close]');

  if (toggle && drawer) {
    const setOpen = (state: boolean): void => {
      drawer.dataset.open = String(state);
      toggle.setAttribute('aria-expanded', String(state));
      document.body.style.overflow = state ? 'hidden' : '';
      if (state) {
        const first = drawer.querySelector<HTMLElement>('a, button');
        first?.focus();
      } else {
        toggle.focus();
      }
    };

    toggle.addEventListener('click', () => setOpen(drawer.dataset.open !== 'true'));
    closeBtn?.addEventListener('click', () => setOpen(false));
    drawer.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && drawer.dataset.open === 'true') setOpen(false);
      if (event.key === 'Tab' && drawer.dataset.open === 'true') {
        const focusables = [...drawer.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
        if (focusables.length === 0) return;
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
    });
  }
}
