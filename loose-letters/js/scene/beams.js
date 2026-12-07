/**
 * Faisceaux : comme dans l'intro (le point qui rayonne), une lettre qu'on survole,
 * qu'on saisit ou qu'on maintient projette des traits fins dans toutes les directions.
 *
 *  - plus la lettre est énergique (appui long, glisser, voisines agitées), plus les traits
 *    sont nombreux et longs ;
 *  - les premiers sont les plus marqués, les suivants de plus en plus fins et transparents ;
 *    certains sont en pointillés, certains finissent par un petit point ;
 *  - ils partent du point touché (le curseur) et se courbent légèrement, comme vivants ;
 *  - un trait principal traverse l'écran quand l'énergie est forte ;
 *  - quand l'énergie retombe, tout se rétracte lentement vers la lettre.
 * Dessiné sur le canvas du décor (derrière les lettres) : les traits sortent de leur contour.
 */
import { shapes } from "./shapes.js";
import { rayExit } from "../intro/geometry.js";

const N_RAYS = 18;
const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function makeRays() {
  const slots = [];
  for (let i = 0; i < N_RAYS; i++) slots.push(((i + (Math.random() - 0.5) * 0.7) / N_RAYS) * Math.PI * 2);
  slots.sort(() => Math.random() - 0.5);
  return slots.map((angle, rank) => {
    const t = rank / (slots.length - 1);
    return {
      angle,
      spin: (Math.random() - 0.5) * 0.12,
      width: lerp(1.9, 0.4, t),
      opacity: lerp(0.9, 0.16, t),
      start: lerp(0.06, 0.5, t),             // les plus fins arrivent plus tard
      frac: t < 0.2 ? 1 : 0.3 + Math.random() * 0.6,
      dashed: rank % 4 === 3,
      tip: rank % 3 === 0 ? 1.4 + Math.random() * 1.6 : 0,
      curve: (Math.random() - 0.5) * 0.16,
      ph: Math.random() * 6.28,
      tinted: rank < 4,                       // les premiers prennent la couleur de la lettre
    };
  });
}

export function createBeams({ scene, decor, physics, life }) {
  const state = new Map();
  for (const sh of shapes.filter((s) => !s.decor)) {
    state.set(sh.id, { rays: makeRays(), rgb: hex(sh.color), origin: null, mainAngle: (Math.random() - 0.5) * 1.2, ph: Math.random() * 6.28 });
  }

  decor.addLayer((ctx, dt, W, H) => {
    const tau = life.tau;
    const ptr = life.pointer;
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const [id, st] of state) {
      const p = smooth01(0.06, 0.95, life.energy(id));
      if (p < 0.02) { st.origin = null; continue; }

      // Origine : le point touché si la lettre est survolée ou saisie, sinon son centre
      const pos = physics.positionOf(id);
      if (!pos) continue;
      const touched = life.grabbed === id || scene.nodes.get(id)?.classList.contains("is-hover");
      let tx = pos.x, ty = pos.y;
      if (touched && ptr.x >= 0) {
        const R = physics.radiusOf(id) * 0.9;
        const dx = ptr.x - pos.x, dy = ptr.y - pos.y, d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, R / d);
        tx = pos.x + dx * k; ty = pos.y + dy * k;
      }
      if (!st.origin) st.origin = { x: tx, y: ty };
      st.origin.x += (tx - st.origin.x) * 0.2;
      st.origin.y += (ty - st.origin.y) * 0.2;
      const O = st.origin;
      const [r, g, b] = st.rgb;

      // Trait principal : traverse l'écran quand l'énergie est forte
      const mp = easeOut(smooth01(0.3, 1, p));
      if (mp > 0.01) {
        const a = st.mainAngle + tau * 0.04;
        const dx = Math.cos(a), dy = Math.sin(a);
        const f = rayExit(O, { x: dx, y: dy }, W, H) * mp;
        const bk = rayExit(O, { x: -dx, y: -dy }, W, H) * mp;
        ctx.strokeStyle = `rgba(${r},${g},${b},${(0.55 * p).toFixed(3)})`;
        ctx.lineWidth = 1 + 1.6 * p;
        ctx.beginPath();
        ctx.moveTo(O.x - dx * bk, O.y - dy * bk);
        ctx.lineTo(O.x + dx * f, O.y + dy * f);
        ctx.stroke();
      }

      // Rayons
      for (const ray of st.rays) {
        const q = Math.min(1, Math.max(0, (p - ray.start) / (1 - ray.start)));
        if (q <= 0) continue;
        const a = ray.angle + tau * ray.spin;
        const dx = Math.cos(a), dy = Math.sin(a);
        const len = rayExit(O, { x: dx, y: dy }, W, H) * ray.frac * easeOut(q);
        const ex = O.x + dx * len, ey = O.y + dy * len;
        // courbure douce, comme vivante
        const bow = len * (ray.curve + 0.05 * Math.sin(tau * 0.6 + ray.ph));
        const cx = O.x + dx * len * 0.5 - dy * bow, cy = O.y + dy * len * 0.5 + dx * bow;

        const al = Math.min(1, ray.opacity * 1.15 * Math.min(1, q * 3) * (0.6 + 0.4 * p));
        const col = ray.tinted ? `${r},${g},${b}` : "239,235,225";
        ctx.strokeStyle = `rgba(${col},${al.toFixed(3)})`;
        ctx.lineWidth = ray.width;
        ctx.setLineDash(ray.dashed ? [3, 6] : []);
        ctx.beginPath();
        ctx.moveTo(O.x, O.y);
        ctx.quadraticCurveTo(cx, cy, ex, ey);
        ctx.stroke();

        if (ray.tip) {
          ctx.fillStyle = `rgba(${col},${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, ray.tip, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.setLineDash([]);
    }
  });
}
