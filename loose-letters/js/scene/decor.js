/**
 * Décor en canvas, derrière les formes :
 *  - une grille de points qui ondule (réf. « Waves ») : au repos, de lentes vagues
 *    à peine visibles ; chaque forme énergique y émet des ondes concentriques,
 *    et les points se déplacent et changent de couleur (violet → rose → orange → blanc)
 *    selon la hauteur de l'onde. Le tempo de la scène accélère les ondes.
 *  - des particules de projection (points et petits carrés) lancées par les formes.
 */
import { onFrame } from "./loop.js";

const TAU = Math.PI * 2;

// Dégradé de hauteur → couleur
const STOPS = [
  [0.0, [42, 43, 255]],
  [0.25, [122, 60, 255]],
  [0.5, [255, 62, 138]],
  [0.75, [255, 106, 26]],
  [0.9, [255, 216, 74]],
  [1.0, [255, 255, 255]],
];
/** Table de 64 couleurs, interpolées entre les étapes (calculée une fois : rapide à chaque image). */
const tableDe = (stops) => Array.from({ length: 64 }, (_, i) => {
  const t = i / 63;
  let a = stops[0], b = stops[stops.length - 1];
  for (let k = 0; k < stops.length - 1; k++) if (t >= stops[k][0] && t <= stops[k + 1][0]) { a = stops[k]; b = stops[k + 1]; break; }
  const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
  const c = a[1].map((v, j) => Math.round(v + (b[1][j] - v) * u));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
});

/**
 * Dégradé tiré d'une palette (#rrggbb) : couleurs rangées de la plus sombre à la plus claire,
 * réparties de 0 à 0,9, puis du blanc au sommet des vagues (comme le dégradé d'origine).
 */
function stopsDePalette(couleurs) {
  const rgb = couleurs.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  rgb.sort((a, b) => lum(a) - lum(b));
  return [...rgb.map((c, i) => [(i / (rgb.length - 1)) * 0.9, c]), [1, [255, 255, 255]]];
}

const MAX_PARTICLES = 360;

/** palette (facultative) : les points du fond prennent ces couleurs au lieu du dégradé d'origine. */
export function createDecor(canvas, scene, physics, life, { palette } = {}) {
  const ctx = canvas.getContext("2d");
  const LUT = tableDe(palette ? stopsDePalette(palette) : STOPS);
  let W = 0, H = 0, dpr = 1;
  let bx = new Float32Array(0), by = new Float32Array(0);
  let spacing = 30;
  const particles = [];
  const layers = [];

  scene.onLayout(({ W: w, H: h }) => {
    W = w; H = h;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    spacing = Math.max(24, Math.min(40, Math.min(W, H) / 22));
    const cols = Math.ceil(W / spacing) + 2;
    const rows = Math.ceil(H / spacing) + 2;
    bx = new Float32Array(cols * rows);
    by = new Float32Array(cols * rows);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, i++) {
        bx[i] = (c - 0.5) * spacing + (r % 2) * spacing * 0.5; // quinconce léger
        by[i] = (r - 0.5) * spacing;
      }
    }
  });

  /**
   * Lance des particules depuis (x, y).
   * opts : count, speed, angle (direction centrale), spread (ouverture), colors, squares (part de carrés), size, life
   */
  function emit(x, y, opts = {}) {
    if (life.reduced) return;
    const { count = 20, speed = 6, angle = 0, spread = TAU, colors = ["#ff3e8a", "#ffd84a", "#8fd3ff"], squares = 0.3, size = 3.4, life: lf = 1.5 } = opts;
    for (let i = 0; i < count && particles.length < MAX_PARTICLES; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const sp = speed * (0.35 + Math.random() * 0.9);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        age: 0, max: lf * (0.6 + Math.random() * 0.8),
        size: size * (0.4 + Math.random() * 0.9),
        color: colors[(Math.random() * colors.length) | 0],
        sq: Math.random() < squares, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.2,
      });
    }
  }

  onFrame((dt) => {
    if (!W) return;
    const s = dt / 1000;
    const tau = life.tau;

    // Sources d'ondes : formes principales énergiques + le pointeur quand il bouge vite
    const src = [];
    for (const id of life.mains) {
      const e = life.energy(id);
      const p = physics.positionOf(id);
      if (e > 0.03 && p) src.push({ x: p.x, y: p.y, s: e });
    }
    const ptr = life.pointer;
    if (ptr.speed > 0.25) src.push({ x: ptr.x, y: ptr.y, s: Math.min(0.45, ptr.speed * 0.25) });

    const K = TAU / (spacing * 4.5);
    const OM = 3.4;
    const REACH = 0.55 * Math.max(W, H);
    const AMP = spacing * 0.42;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";

    // --- Grille de points ---
    for (let i = 0; i < bx.length; i++) {
      const x = bx[i], y = by[i];
      // Vagues ambiantes très lentes
      let h = 0.34 * Math.sin(x * 0.006 + tau * 0.55) * Math.cos(y * 0.007 - tau * 0.45) + 0.12 * Math.sin((x + y) * 0.004 + tau * 0.3);
      let dx = 0, dy = 0;
      for (let k = 0; k < src.length; k++) {
        const o = src[k];
        const ox = x - o.x, oy = y - o.y;
        const d = Math.hypot(ox, oy);
        if (d > REACH) continue;
        const wv = Math.cos(d * K - tau * OM) * o.s * Math.exp(-d / (REACH * 0.5));
        h += wv;
        const f = (wv * AMP) / (d + 8);
        dx += ox * f; dy += oy * f;
      }
      h = Math.max(-1, Math.min(1, h));
      const a = Math.abs(h);
      const alpha = 0.09 + 0.86 * Math.pow(a, 1.05);
      const r = 1.2 + 3.4 * Math.pow(a, 0.85);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = LUT[((h + 1) * 31.5) | 0];
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, TAU);
      ctx.fill();
    }

    // --- Couches additionnelles (faisceaux des lettres) ---
    for (const draw of layers) draw(ctx, dt, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // --- Particules de projection ---
    ctx.globalCompositeOperation = "lighter";
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += s;
      if (p.age >= p.max) { particles.splice(i, 1); continue; }
      const drag = Math.pow(0.965, dt / 16.7);
      p.vx *= drag; p.vy *= drag;
      p.x += p.vx * (dt / 16.7); p.y += p.vy * (dt / 16.7);
      p.rot += p.vr;
      const t = p.age / p.max;
      ctx.globalAlpha = Math.max(0, 0.95 * (1 - t) * (1 - t));
      ctx.fillStyle = p.color;
      const sz = p.size * (1 - 0.5 * t);
      if (p.sq) {
        const c = Math.cos(p.rot), sn = Math.sin(p.rot);
        ctx.setTransform(dpr * c, dpr * sn, -dpr * sn, dpr * c, p.x * dpr, p.y * dpr);
        ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  });

  /** Ajoute une couche dessinée à chaque image, après la grille et avant les particules : draw(ctx, dt, W, H). */
  function addLayer(draw) { layers.push(draw); }

  return { emit, addLayer };
}
