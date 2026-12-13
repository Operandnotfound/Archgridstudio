/**
 * Persistent WebGL atelier.
 *
 * One renderer, one rAF loop, shared across every page:
 *  - a gold dust field that assembles into a wireframe house (Dust Hologram)
 *  - floating drafting planes with engraved hairlines
 *  - botanical billboards drawn as line art on canvas textures
 *  - pointer + scroll parallax
 *
 * Quality is adaptive: if the rolling frame time exceeds 20ms the particle
 * budget is halved and bloom-ish overlays are dropped. Rendering pauses when
 * the tab is hidden. All GPU resources are disposed on route change.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  WebGLRenderer,
} from 'three';

export interface SceneHandle {
  dispose: () => void;
  setScroll: (value: number) => void;
}

interface SceneOptions {
  canvas: HTMLCanvasElement;
  isMobile: boolean;
}

/* -------------------------------------------------------------------------- */
/* Hologram house geometry                                                     */
/* -------------------------------------------------------------------------- */

function housePoints(count: number): Float32Array {
  // A simple two-storey mass with a pitched roof and an opening, sampled on edges.
  const segments: Array<[number, number, number, number, number, number]> = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number): void => {
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const y0 = y;
    const y1 = y + h;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    const edges: Array<[number, number, number, number, number, number]> = [
      [x0, y0, z0, x1, y0, z0], [x1, y0, z0, x1, y0, z1], [x1, y0, z1, x0, y0, z1], [x0, y0, z1, x0, y0, z0],
      [x0, y1, z0, x1, y1, z0], [x1, y1, z0, x1, y1, z1], [x1, y1, z1, x0, y1, z1], [x0, y1, z1, x0, y1, z0],
      [x0, y0, z0, x0, y1, z0], [x1, y0, z0, x1, y1, z0], [x1, y0, z1, x1, y1, z1], [x0, y0, z1, x0, y1, z1],
    ];
    segments.push(...edges);
  };

  box(0, -1.4, 0, 4.4, 1.5, 3.2); // ground floor
  box(0, 0.1, 0, 3.6, 1.4, 2.6); // upper floor
  // pitched roof
  segments.push(
    [-1.9, 1.5, -1.4, 0, 2.4, -1.4],
    [1.9, 1.5, -1.4, 0, 2.4, -1.4],
    [-1.9, 1.5, 1.4, 0, 2.4, 1.4],
    [1.9, 1.5, 1.4, 0, 2.4, 1.4],
    [0, 2.4, -1.4, 0, 2.4, 1.4],
  );
  // porch
  box(0, -1.4, 1.9, 1.6, 1.2, 0.6);

  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const seg = segments[i % segments.length]!;
    const t = Math.random();
    positions[i * 3] = seg[0] + (seg[3] - seg[0]) * t;
    positions[i * 3 + 1] = seg[1] + (seg[4] - seg[1]) * t;
    positions[i * 3 + 2] = seg[2] + (seg[5] - seg[2]) * t;
  }
  return positions;
}

function botanicalTexture(kind: 'monstera' | 'olive' | 'fern'): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(189,178,160,0.9)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(size / 2, size - 24);
  ctx.quadraticCurveTo(size / 2 + 14, size / 2, size / 2, 26);
  ctx.stroke();

  if (kind === 'monstera' || kind === 'fern') {
    const leaves = kind === 'fern' ? 9 : 6;
    for (let i = 0; i < leaves; i++) {
      const t = 0.16 + (i / leaves) * 0.72;
      const y = size - 24 - t * (size - 56);
      const spread = (kind === 'fern' ? 34 : 62) * Math.sin(Math.PI * t);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(size / 2, y);
        ctx.quadraticCurveTo(size / 2 + dir * spread * 0.7, y - 16, size / 2 + dir * spread, y - 6);
        ctx.quadraticCurveTo(size / 2 + dir * spread * 0.6, y + 10, size / 2, y + 4);
        ctx.stroke();
        if (kind === 'monstera') {
          ctx.beginPath();
          ctx.moveTo(size / 2 + dir * spread * 0.45, y - 4);
          ctx.lineTo(size / 2 + dir * spread * 0.45, y + 8);
          ctx.stroke();
        }
      }
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const t = 0.12 + (i / 14) * 0.8;
      const y = size - 24 - t * (size - 56);
      const spread = 26 * Math.sin(Math.PI * t);
      ctx.beginPath();
      ctx.ellipse(size / 2 + spread, y, 7, 14, Math.PI / 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(size / 2 - spread, y, 7, 14, -Math.PI / 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/* -------------------------------------------------------------------------- */
/* Scene                                                                       */
/* -------------------------------------------------------------------------- */

export function createScene({ canvas, isMobile }: SceneOptions): SceneHandle {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));

  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const world = new Group();
  scene.add(world);

  /* --- Dust hologram ------------------------------------------------------ */
  const dustCount = isMobile ? 900 : 2200;
  const assembled = housePoints(dustCount);
  const scattered = new Float32Array(dustCount * 3);
  for (let i = 0; i < scattered.length; i++) {
    scattered[i] = (Math.random() - 0.5) * 26;
  }
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute('position', new BufferAttribute(scattered.slice(), 3));
  dustGeometry.setAttribute('aTarget', new BufferAttribute(assembled, 3));
  dustGeometry.setAttribute('aScale', new BufferAttribute(Float32Array.from({ length: dustCount }, () => 0.5 + Math.random() * 1.4), 1));

  const dustMaterial = new PointsMaterial({
    color: new Color('#d9b45f'),
    size: isMobile ? 0.035 : 0.028,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: AdditiveBlending,
    sizeAttenuation: true,
  });
  const dust = new Points(dustGeometry, dustMaterial);
  dust.position.set(2.2, -0.2, -3);
  dust.scale.setScalar(0.85);
  world.add(dust);

  // Wireframe edges in verdigris, very subtly visible.
  const wireGeometry = new BufferGeometry();
  const wirePositions = housePoints(2400);
  wireGeometry.setAttribute('position', new BufferAttribute(wirePositions, 3));
  const wire = new LineSegments(
    wireGeometry,
    new LineBasicMaterial({ color: new Color('#4f7f73'), transparent: true, opacity: 0.12, depthWrite: false }),
  );
  wire.position.copy(dust.position);
  wire.scale.copy(dust.scale);
  world.add(wire);

  /* --- Drafting planes ---------------------------------------------------- */
  const planes: Mesh[] = [];
  const planeGeometry = new PlaneGeometry(3.2, 2.1, 1, 1);
  for (let i = 0; i < 5; i++) {
    const material = new MeshBasicMaterial({
      color: new Color(i % 2 === 0 ? '#d9b45f' : '#bdb2a0'),
      transparent: true,
      opacity: 0.05 + i * 0.012,
      depthWrite: false,
      side: 2,
    });
    const plane = new Mesh(planeGeometry, material);
    plane.position.set(-4 + i * 2.1, 1.6 - i * 0.8, -2 - i * 1.4);
    plane.rotation.set(-0.2 + i * 0.06, 0.4 - i * 0.12, 0.05);
    planes.push(plane);
    world.add(plane);
  }

  /* --- Botanical billboards ----------------------------------------------- */
  const botanicals: Mesh[] = [];
  (['monstera', 'olive', 'fern'] as const).forEach((kind, i) => {
    const texture = botanicalTexture(kind);
    const material = new MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const mesh = new Mesh(new PlaneGeometry(1.5, 1.5), material);
    mesh.position.set(-3.2 + i * 3.4, -1.6 + (i % 2) * 0.8, -1.2 - i * 0.9);
    mesh.rotation.z = (i - 1) * 0.12;
    botanicals.push(mesh);
    world.add(mesh);
  });

  /* --- Gold leaf flecks --------------------------------------------------- */
  const fleckCount = isMobile ? 140 : 320;
  const fleckPositions = new Float32Array(fleckCount * 3);
  const fleckSpeeds = new Float32Array(fleckCount);
  for (let i = 0; i < fleckCount; i++) {
    fleckPositions[i * 3] = (Math.random() - 0.5) * 16;
    fleckPositions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    fleckPositions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
    fleckSpeeds[i] = 0.002 + Math.random() * 0.004;
  }
  const fleckGeometry = new BufferGeometry();
  fleckGeometry.setAttribute('position', new BufferAttribute(fleckPositions, 3));
  const flecks = new Points(
    fleckGeometry,
    new PointsMaterial({
      color: new Color('#f0dca0'),
      size: 0.045,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  world.add(flecks);

  /* --- Interaction and loop ------------------------------------------------ */
  let pointerX = 0;
  let pointerY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let scrollProgress = 0;
  let running = true;
  let raf = 0;
  let last = performance.now();
  let frameAccum = 0;
  let frameCount = 0;
  let quality = 1;

  const onPointer = (event: PointerEvent): void => {
    pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  const onVisibility = (): void => {
    running = !document.hidden;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    } else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  const io = new IntersectionObserver((entries) => {
    const visible = entries.some((e) => e.isIntersecting);
    if (!visible && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      running = false;
    } else if (visible && !raf) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });
  io.observe(document.body);

  const resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  };
  window.addEventListener('resize', resize);
  resize();

  const dustPositions = dustGeometry.getAttribute('position') as BufferAttribute;
  const dustTargets = dustGeometry.getAttribute('aTarget') as BufferAttribute;

  function loop(): void {
    if (!running) return;
    const now = performance.now();
    const delta = Math.min(50, now - last);
    last = now;

    // Adaptive quality: drop effects if we are consistently slow.
    frameAccum += delta;
    frameCount++;
    if (frameCount === 60) {
      const avg = frameAccum / frameCount;
      if (avg > 20 && quality > 0.4) {
        quality = Math.max(0.4, quality - 0.2);
        dustGeometry.setDrawRange(0, Math.floor(dustCount * quality));
        fleckGeometry.setDrawRange(0, Math.floor(fleckCount * quality));
      }
      frameAccum = 0;
      frameCount = 0;
    }

    smoothX += (pointerX - smoothX) * 0.045;
    smoothY += (pointerY - smoothY) * 0.045;

    // Assemble the house as the visitor scrolls; drift apart at the top.
    const assemble = Math.min(1, Math.max(0, scrollProgress * 1.6));
    const pos = dustPositions.array as Float32Array;
    const target = dustTargets.array as Float32Array;
    for (let i = 0; i < dustCount; i++) {
      const k = i * 3;
      pos[k] = pos[k]! + (target[k]! - pos[k]!) * 0.02 * (0.4 + assemble);
      pos[k + 1] = pos[k + 1]! + (target[k + 1]! - pos[k + 1]!) * 0.02 * (0.4 + assemble);
      pos[k + 2] = pos[k + 2]! + (target[k + 2]! - pos[k + 2]!) * 0.02 * (0.4 + assemble);
    }
    dustPositions.needsUpdate = true;
    dust.rotation.y = now * 0.00005 + smoothX * 0.25;
    dust.rotation.x = smoothY * 0.08;
    wire.rotation.copy(dust.rotation);
    wire.material.opacity = 0.06 + assemble * 0.09;

    camera.position.x = smoothX * 0.6;
    camera.position.y = -smoothY * 0.35 + scrollProgress * 0.4;
    camera.lookAt(0, scrollProgress * 0.2, 0);

    planes.forEach((plane, i) => {
      plane.position.y += Math.sin(now * 0.0004 + i) * 0.0006;
      plane.rotation.z = 0.05 + Math.sin(now * 0.0002 + i) * 0.02;
    });
    botanicals.forEach((mesh, i) => {
      mesh.rotation.y = Math.sin(now * 0.0003 + i) * 0.18;
      mesh.position.y += Math.sin(now * 0.0005 + i * 2) * 0.0004;
    });

    const fleckPos = fleckGeometry.getAttribute('position') as BufferAttribute;
    const fleckArr = fleckPos.array as Float32Array;
    for (let i = 0; i < fleckCount; i++) {
      fleckArr[i * 3 + 1] = fleckArr[i * 3 + 1]! + fleckSpeeds[i]! * delta;
      if (fleckArr[i * 3 + 1]! > 5) fleckArr[i * 3 + 1] = -5;
    }
    fleckPos.needsUpdate = true;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  raf = requestAnimationFrame(loop);

  const dispose = (): void => {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    io.disconnect();
    scene.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points || object instanceof LineSegments) {
        object.geometry.dispose();
        const material = object.material;
        const materials = Array.isArray(material) ? material : [material];
        for (const m of materials) {
          const map = (m as { map?: unknown }).map as { dispose?: () => void } | undefined;
          map?.dispose?.();
          m.dispose();
        }
      }
    });
    renderer.dispose();
  };

  canvas.dataset.active = 'true';

  return {
    dispose,
    setScroll: (value: number) => {
      scrollProgress = value;
    },
  };
}
