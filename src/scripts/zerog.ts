/**
 * Zero-G Studio — a small hand-rolled physics sandbox.
 *
 * Service chips, material swatches and botanical leaves drift, bounce softly off
 * the container walls and each other, are repelled by the pointer, can be thrown,
 * and drift back toward centre after six seconds of inactivity. Clicking an
 * object reveals a deck-derived fact. Reduced motion renders a static composition.
 */

interface Body {
  el: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  r: number;
  baseX: number;
  baseY: number;
}

export function initZeroG(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-zerog]');
  if (roots.length === 0) return;

  const reduced = document.documentElement.dataset.motion === 'reduced';

  roots.forEach((root) => {
    const objects = [...root.querySelectorAll<HTMLElement>('[data-zerog-object]')];
    if (objects.length === 0) return;

    const factBox = root.querySelector<HTMLElement>('[data-zerog-fact]');
    const showFact = (el: HTMLElement): void => {
      if (!factBox) return;
      factBox.textContent = el.dataset.fact ?? '';
      factBox.dataset.show = 'true';
      window.clearTimeout(Number(factBox.dataset.timer));
      factBox.dataset.timer = String(
        window.setTimeout(() => {
          factBox.dataset.show = 'false';
        }, 8000),
      );
    };

    objects.forEach((el) =>
      el.addEventListener('click', () => {
        if (el.dataset.dragged === 'true') {
          el.dataset.dragged = 'false';
          return;
        }
        showFact(el);
      }),
    );

    if (reduced) return;

    const rect = root.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const bodies: Body[] = objects.map((el) => {
      const w = el.offsetWidth || 96;
      const h = el.offsetHeight || 40;
      const x = width / 2 + (Math.random() - 0.5) * width * 0.45;
      const y = height / 2 + (Math.random() - 0.5) * height * 0.4;
      return {
        el,
        x,
        y,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        w,
        h,
        r: Math.max(w, h) / 2,
        baseX: x,
        baseY: y,
      };
    });

    let pointerX = -9999;
    let pointerY = -9999;
    let lastInteraction = performance.now();
    let dragging: Body | null = null;
    let lastPointer = { x: 0, y: 0, t: 0 };
    let raf = 0;
    let visible = true;

    const localPoint = (event: PointerEvent): { x: number; y: number } => {
      const box = root.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    root.addEventListener('pointermove', (event) => {
      const p = localPoint(event);
      pointerX = p.x;
      pointerY = p.y;
      lastInteraction = performance.now();
      if (dragging) {
        dragging.x = p.x;
        dragging.y = p.y;
        const now = performance.now();
        const dt = Math.max(1, now - lastPointer.t);
        dragging.vx = ((p.x - lastPointer.x) / dt) * 14;
        dragging.vy = ((p.y - lastPointer.y) / dt) * 14;
        lastPointer = { x: p.x, y: p.y, t: now };
      }
    });

    root.addEventListener('pointerleave', () => {
      pointerX = -9999;
      pointerY = -9999;
    });

    bodies.forEach((body) => {
      body.el.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        dragging = body;
        body.el.classList.add('is-lifted');
        body.el.setPointerCapture(event.pointerId);
        const p = localPoint(event);
        lastPointer = { x: p.x, y: p.y, t: performance.now() };
        lastInteraction = performance.now();
      });
      body.el.addEventListener('pointerup', () => {
        if (dragging === body) {
          dragging = null;
          body.el.classList.remove('is-lifted');
          body.el.dataset.dragged = 'true';
        }
      });
    });

    const step = (): void => {
      if (!visible) {
        raf = 0;
        return;
      }
      const idle = performance.now() - lastInteraction > 6000;

      for (const body of bodies) {
        if (body !== dragging) {
          // Gentle drift + return-to-centre when idle.
          if (idle) {
            body.vx += (width / 2 - body.x) * 0.00035;
            body.vy += (height / 2 - body.y) * 0.00035;
          }
          // Pointer repulsion (open-palm "push").
          const dx = body.x - pointerX;
          const dy = body.y - pointerY;
          const dist2 = dx * dx + dy * dy;
          const radius = 130;
          if (dist2 < radius * radius && dist2 > 1) {
            const dist = Math.sqrt(dist2);
            const force = (1 - dist / radius) * 0.9;
            body.vx += (dx / dist) * force;
            body.vy += (dy / dist) * force;
          }
          body.vx *= 0.985;
          body.vy *= 0.985;
          body.x += body.vx;
          body.y += body.vy;

          // Walls with slight bounce.
          const halfW = body.w / 2;
          const halfH = body.h / 2;
          if (body.x < halfW) {
            body.x = halfW;
            body.vx = Math.abs(body.vx) * 0.6;
          } else if (body.x > width - halfW) {
            body.x = width - halfW;
            body.vx = -Math.abs(body.vx) * 0.6;
          }
          if (body.y < halfH + 48) {
            body.y = halfH + 48;
            body.vy = Math.abs(body.vy) * 0.6;
          } else if (body.y > height - halfH - 48) {
            body.y = height - halfH - 48;
            body.vy = -Math.abs(body.vy) * 0.6;
          }
        }
        body.el.style.transform = `translate3d(${(body.x - body.w / 2).toFixed(1)}px, ${(body.y - body.h / 2).toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(body.vx * 1.6).toFixed(2)}deg)`;
      }

      // Soft collisions: separate overlapping pairs and exchange a little momentum.
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i]!;
          const b = bodies[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > 0 && dist2 < minDist * minDist) {
            const dist = Math.sqrt(dist2);
            const overlap = (minDist - dist) / 2;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;
            const p = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
            if (p > 0) {
              a.vx -= p * nx * 0.4;
              a.vy -= p * ny * 0.4;
              b.vx += p * nx * 0.4;
              b.vy += p * ny * 0.4;
            }
          }
        }
      }

      raf = requestAnimationFrame(step);
    };

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(step);
    });
    io.observe(root);
    raf = requestAnimationFrame(step);
  });
}
