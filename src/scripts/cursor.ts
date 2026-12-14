/**
 * Dynamic hand cursor — an original engraved-style hand drawn as SVG.
 * Enabled only for (hover: hover) and (pointer: fine) and never for reduced
 * motion. The native cursor is always kept (we draw beside it, not instead of
 * it), so keyboard and assistive users are unaffected.
 */

const HAND_SVG = `
<svg viewBox="0 0 48 56" aria-hidden="true">
  <g class="hand-shape">
    <path class="hand-fill" d="M18 27V9.5a3.2 3.2 0 0 1 6.4 0V24l1.9-1.4V6.8a3.1 3.1 0 0 1 6.2 0V23l1.9-1.2V9.4a3 3 0 0 1 6 0V27l1.6-1V17a2.8 2.8 0 0 1 5.6 0v18.4c0 9.2-6.3 15.6-15.2 15.6h-3.6c-5.6 0-9.6-2.6-12.6-7.4L5.6 28.8a3.4 3.4 0 0 1 5.2-4.3L18 30Z"/>
    <path class="hand-line" d="M21.2 26.5v-9M27.5 23.5v-9M33.6 24v-8M39.4 26v-7"/>
    <path class="hand-line" d="M18 30.5c-1.4 3-1 6.2 1.6 8.4M25 32.6c-.8 2.2-.4 4.4 1.2 5.8M32 32.4c-.6 1.6-.3 3.2.9 4.2"/>
    <path class="hand-line" d="M10.4 27.6c1.6 2.4 3.4 4.6 5.4 6.6" opacity="0.7"/>
    <path class="hand-line" d="M15 12.2c1.4.8 2.6 1.8 3.4 3" opacity="0.55"/>
  </g>
  <g class="hand-quill" aria-hidden="true">
    <path class="quill-nib" d="M17.5 29.5 9.2 47.8"/>
    <path class="quill-barb" d="M17.5 29.5c-2.6 4.9-5.2 9.1-8.3 12.4 3.6-.7 6.4-2.6 8.3-5.4"/>
    <path class="quill-ink" d="M4.6 51.2c4.4-2.4 8.2-2.2 11.6.4-3.6 2.2-7.6 1.9-11.6-.4Z"/>
  </g>
  <g class="hand-wave" aria-hidden="true">
    <path class="wave-arc wave-arc--1" d="M41 14.5c3.2-2.4 6.6-3.2 10.2-2.4"/>
    <path class="wave-arc wave-arc--2" d="M42.5 21c3.4-1 6.6-.7 9.6 1"/>
  </g>
</svg>`;

type CursorState = 'default' | 'point' | 'grab' | 'grabbing' | 'push' | 'write' | 'wave';

export function initCursor(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const el = document.createElement('div');
  el.className = 'hand-cursor';
  el.dataset.state = 'default';
  el.dataset.visible = 'false';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `${HAND_SVG}<span class="hand-cursor__label"></span>`;
  document.body.appendChild(el);

  const label = el.querySelector<HTMLElement>('.hand-cursor__label')!;

  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let x = targetX;
  let y = targetY;
  let raf = 0;
  let visible = false;

  const setState = (next: CursorState, text = ''): void => {
    if (el.dataset.state === next) return;
    el.dataset.state = next;
    label.textContent = text;
  };

  const tick = (): void => {
    // Lag-follow: transform only, no layout reads.
    x += (targetX - x) * 0.22;
    y += (targetY - y) * 0.22;
    const tilt = (targetX - x) * 0.35;
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${Math.max(-8, Math.min(8, tilt)).toFixed(2)}deg)`;
    raf = requestAnimationFrame(tick);
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        visible = true;
        el.dataset.visible = 'true';
        if (!raf) raf = requestAnimationFrame(tick);
      }

      const node = event.target as HTMLElement;
      if (node.closest('input, textarea, select, [contenteditable="true"]')) {
        setState('write');
        return;
      }
      // Only the static strip is draggable: in motion mode the row moves itself
      // and a grab cursor would promise something the page does not do.
      const strip = node.closest('[data-cursor="grab"], .gal-strip__viewport[data-mode="static"]');
      if (strip) {
        setState('grab', 'drag');
        return;
      }
      const zeroG = node.closest<HTMLElement>('[data-cursor="push"], .zerog');
      if (zeroG) {
        setState('push', 'disturb');
        return;
      }
      if (node.closest('[data-cursor="wave"], .chat-launcher')) {
        setState('wave');
        return;
      }
      if (node.closest('a, button, summary, [role="button"], label.chip')) {
        setState('point');
        return;
      }
      setState('default');
    },
    { passive: true },
  );

  document.addEventListener('pointerdown', () => {
    if (el.dataset.state === 'grab') setState('grabbing', 'drag');
  });
  document.addEventListener('pointerup', () => {
    if (el.dataset.state === 'grabbing') setState('grab', 'drag');
  });
  document.addEventListener('pointerleave', () => {
    el.dataset.visible = 'false';
  });
  window.addEventListener('blur', () => {
    el.dataset.visible = 'false';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    visible = false;
  });
}
