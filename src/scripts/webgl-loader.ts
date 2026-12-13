/**
 * Lazy WebGL bootstrap.
 *
 * The Three.js chunk is requested only after first paint, only on idle, and only
 * when the capability probe allows it: WebGL2 available, no Save-Data, memory
 * hint >= 4GB, not reduced motion, tier 2. Every case degrades to the CSS site.
 */

type SceneModule = typeof import('../webgl/scene');

export function initWebGL(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#webgl-stage');
  if (!canvas) return;

  const html = document.documentElement;
  const canRender = (): boolean =>
    html.dataset.tier === '2' &&
    html.dataset.webgl === '2' &&
    html.dataset.reduceEffects !== 'true' &&
    html.dataset.motion !== 'reduced';

  if (!canRender()) return;

  let handle: { dispose: () => void; setScroll: (v: number) => void } | null = null;
  let disposed = false;

  const boot = async (): Promise<void> => {
    if (handle || disposed || !canRender()) return;
    try {
      const module: SceneModule = await import('../webgl/scene');
      if (!canRender()) return;
      handle = module.createScene({
        canvas,
        isMobile: window.matchMedia('(max-width: 768px)').matches,
      });

      const onScroll = (): void => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        handle?.setScroll(max > 0 ? window.scrollY / max : 0);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();

      window.addEventListener(
        'archgrid:effects',
        (event) => {
          const reduced = (event as CustomEvent<{ reduced: boolean }>).detail.reduced;
          if (reduced) {
            handle?.dispose();
            handle = null;
            canvas.dataset.active = 'false';
          }
        },
        { once: true },
      );
    } catch {
      // If WebGL fails at runtime, the CSS site remains complete.
      canvas.dataset.active = 'false';
    }
  };

  const schedule = (): void => {
    const idle = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
    };
    if (idle.requestIdleCallback) idle.requestIdleCallback(() => void boot(), { timeout: 2500 });
    else window.setTimeout(() => void boot(), 1200);
  };

  // After first paint, on idle — never render-blocking.
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });

  // Dispose on navigation (MPA). The next page boots its own context.
  window.addEventListener('pagehide', () => {
    disposed = true;
    handle?.dispose();
    handle = null;
  });
}
