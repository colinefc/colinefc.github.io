/**
 * Vie organique des formes (lettres comprises).
 *
 * Chaque contour est échantillonné en points (les coins sont conservés) déformés
 * à chaque image selon l'ÉNERGIE de la forme (life.js) :
 *   - au repos : la lettre est nette, avec une respiration à peine visible ;
 *   - énergie qui monte : les angles s'arrondissent (la lettre tend vers un galet),
 *     le contour ondule, la forme grossit ;
 *   - survol / saisie : la matière est attirée vers le curseur (creux, bosse) ;
 *   - mouvement : la forme s'étire dans le sens où elle file, et ses contours
 *     « en écho » restent derrière elle en traînées parallèles (le faisceau) ;
 *   - son dégradé de couleur tourne et dérive.
 * La déformation est purement visuelle : la physique garde une boîte simple.
 */
import { onFrame } from "./loop.js";
import { outlineContours } from "./geometry.js";

const TAU2 = Math.PI * 2;
const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- Préparation des contours ----------

const polyArea = (p) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; }
  return a / 2;
};

function polyCentroid(p) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    const c = p[i].x * q.y - q.x * p[i].y;
    a += c; cx += (p[i].x + q.x) * c; cy += (p[i].y + q.y) * c;
  }
  a *= 3;
  return a ? { x: cx / a, y: cy / a } : { x: 0, y: 0 };
}

const perimeter = (p) => p.reduce((s, a, i) => s + Math.hypot(p[(i + 1) % p.length].x - a.x, p[(i + 1) % p.length].y - a.y), 0);

function pointInPoly(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Sommets où le contour tourne franchement (coins) : ils seront gardés tels quels. */
function detectCorners(poly) {
  const m = poly.length;
  const flags = new Uint8Array(m);
  for (let i = 0; i < m; i++) {
    const a = poly[(i - 1 + m) % m], b = poly[i], c = poly[(i + 1) % m];
    const x1 = b.x - a.x, y1 = b.y - a.y, x2 = c.x - b.x, y2 = c.y - b.y;
    const l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    if ((x1 * x2 + y1 * y2) / (l1 * l2) < 0.85) flags[i] = 1;
  }
  return flags;
}

function sampleAlong(pl, dist) {
  let acc = 0;
  for (let i = 0; i < pl.length - 1; i++) {
    const a = pl[i], b = pl[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + len >= dist || i === pl.length - 2) {
      const t = len ? Math.min(1, (dist - acc) / len) : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    acc += len;
  }
  return pl[0];
}

/** Rééchantillonne un contour tous les ~`spacing` px en gardant les coins. Renvoie { pts, corner }. */
function resample(poly, spacing) {
  const m = poly.length;
  const flags = detectCorners(poly);
  const idx = [];
  flags.forEach((f, i) => f && idx.push(i));
  const pts = [], corner = [];

  const runs = idx.length
    ? idx.map((s, k) => ({ s, e: idx[(k + 1) % idx.length] <= s ? idx[(k + 1) % idx.length] + m : idx[(k + 1) % idx.length], corner: true }))
    : [{ s: 0, e: m, corner: false }];

  for (const r of runs) {
    const pl = [];
    for (let i = r.s; i <= r.e; i++) pl.push(poly[i % m]);
    let L = 0;
    for (let i = 0; i < pl.length - 1; i++) L += Math.hypot(pl[i + 1].x - pl[i].x, pl[i + 1].y - pl[i].y);
    const cnt = Math.max(1, Math.round(L / spacing));
    for (let j = 0; j < cnt; j++) {
      pts.push(sampleAlong(pl, (L * j) / cnt));
      corner.push(r.corner && j === 0 ? 1 : 0);
    }
  }
  return { pts, corner };
}

function smoothPts(p, passes) {
  let cur = p;
  for (let k = 0; k < passes; k++) {
    cur = cur.map((q, i) => {
      const a = cur[(i - 1 + cur.length) % cur.length], b = cur[(i + 1) % cur.length];
      return { x: 0.25 * a.x + 0.5 * q.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * q.y + 0.25 * b.y };
    });
  }
  return cur;
}

function prepare(item) {
  const polys = outlineContours(item.outline);
  const decor = !!item.shape.decor;
  const spacing = decor ? 12 : 8;

  // Boîte englobante → rayon caractéristique R
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const q of p) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const R = Math.sqrt((x1 - x0) * (y1 - y0)) / 2;

  // Contour principal = le plus grand : sert de centre de grossissement
  const main = polys.reduce((a, b) => (Math.abs(polyArea(b)) > Math.abs(polyArea(a)) ? b : a));
  const C = polyCentroid(main);

  const contours = polys.map((poly, k) => {
    // Trou ? (contenu dans un nombre impair d'autres contours)
    const depth = polys.reduce((n, other, j) => n + (j !== k && pointInPoly(poly[0], other) ? 1 : 0), 0);
    const isHole = depth % 2 === 1;

    const { pts: B, corner } = resample(poly, spacing);
    const n = B.length;
    const areaB = Math.abs(polyArea(B));
    const cB = polyCentroid(B);

    // Cible « galet » : même contour très lissé, à aire égale
    let Z = smoothPts(B, 16);
    const cz = polyCentroid(Z);
    const kz = Math.sqrt(areaB / Math.max(1, Math.abs(polyArea(Z))));
    Z = Z.map((q) => ({ x: cB.x + (q.x - cz.x) * kz, y: cB.y + (q.y - cz.y) * kz }));

    // Normales « loin de la matière » (vers l'extérieur d'une lettre, vers le centre d'un trou)
    const S = smoothPts(B, 2);
    const nx = new Float32Array(n), ny = new Float32Array(n);
    let outward = 0;
    for (let i = 0; i < n; i++) {
      const a = S[(i - 1 + n) % n], b = S[(i + 1) % n];
      const tx = b.x - a.x, ty = b.y - a.y;
      const l = Math.hypot(tx, ty) || 1;
      nx[i] = ty / l; ny[i] = -tx / l;
      outward += nx[i] * (S[i].x - cB.x) + ny[i] * (S[i].y - cB.y);
    }
    if (isHole ? outward > 0 : outward < 0) for (let i = 0; i < n; i++) { nx[i] = -nx[i]; ny[i] = -ny[i]; }

    const Bx = new Float32Array(n), By = new Float32Array(n), Zx = new Float32Array(n), Zy = new Float32Array(n);
    B.forEach((q, i) => { Bx[i] = q.x; By[i] = q.y; Zx[i] = Z[i].x; Zy[i] = Z[i].y; });
    return { n, Bx, By, Zx, Zy, nx, ny, corner: Uint8Array.from(corner), ph: Math.random() * TAU2 };
  });

  const total = contours.reduce((s, c) => s + c.n, 0);
  const node = item.node;
  const grad = document.getElementById(`hg-${item.id}`);
  return {
    id: item.id, decor, node, contours, total, R, cx: C.x, cy: C.y,
    ph: [Math.random() * TAU2, Math.random() * TAU2, Math.random() * TAU2, Math.random() * TAU2],
    base: node.querySelector(".base"),
    tex: node.querySelector(".tex"),
    grain: node.querySelector(".grain"),
    echoes: [...node.querySelectorAll(".echo")],
    grad, stops: [...grad.children],
    texO: 0, hoverAmt: 0, stretch: 0, dirX: 1, dirY: 0,
    buf: new Float32Array(total * 2),
  };
}

// ---------- Déformation ----------

/**
 * Écrit dans `out` les points de la forme pour l'énergie e, au temps tau,
 * décalés de `off` px le long des normales et de (shx, shy) en bloc.
 * ex = { pull, px, py, stretch, sx, sy } : creux vers le curseur et étirement.
 */
function shapeAt(d, e, tau, off, out, ex, shx, shy) {
  const round = smooth01(0.12, 0.85, e) * 0.9;           // 0 = contour d'origine, 1 = galet
  const amp = d.R * (0.012 + 0.36 * e);                    // amplitude de l'ondulation (quasi nulle au repos)
  const grow = 1 + 0.3 * e + 0.012 * Math.sin(tau * 0.9 + d.ph[0]);
  const w1 = tau * 0.8, w2 = tau * 1.1, w3 = tau * 1.7;
  const sig2 = Math.pow(0.55 * d.R * (1 + 0.5 * e), 2);
  const { cx, cy } = d;
  let o = 0;
  for (const c of d.contours) {
    const { n, Bx, By, Zx, Zy, nx, ny } = c;
    for (let i = 0; i < n; i++) {
      const u = (i / n) * TAU2 + c.ph;
      const wave = Math.sin(2 * u + w1 + d.ph[1]) * 0.55 + Math.sin(3 * u - w2 + d.ph[2]) * 0.35 + Math.sin(5 * u + w3 + d.ph[3]) * 0.2;
      const disp = amp * wave + off;
      let x = Bx[i] + (Zx[i] - Bx[i]) * round + nx[i] * disp;
      let y = By[i] + (Zy[i] - By[i]) * round + ny[i] * disp;

      // La matière est attirée vers le curseur
      if (ex.pull > 0.002) {
        const dx = ex.px - x, dy = ex.py - y;
        const k = ex.pull * 0.55 * Math.exp(-(dx * dx + dy * dy) / sig2);
        x += dx * k; y += dy * k;
      }

      x = cx + (x - cx) * grow;
      y = cy + (y - cy) * grow;

      // Étirement dans le sens du mouvement
      if (ex.stretch > 0.01) {
        const pr = (x - cx) * ex.sx + (y - cy) * ex.sy;
        x += ex.sx * pr * ex.stretch;
        y += ex.sy * pr * ex.stretch;
      }

      out[o++] = x + shx;
      out[o++] = y + shy;
    }
  }
}

/** Courbes fermées lisses (Catmull-Rom → Bézier), coins nets tant que la forme n'est pas arrondie. */
function toPath(p, d, cs) {
  const f = (v) => v.toFixed(1);
  let s = "";
  let base = 0;
  for (const c of d.contours) {
    const n = c.n;
    s += `M${f(p[base * 2])} ${f(p[base * 2 + 1])}`;
    for (let i = 0; i < n; i++) {
      const i0 = (base + ((i - 1 + n) % n)) * 2, i1 = (base + i) * 2, i2 = (base + ((i + 1) % n)) * 2, i3 = (base + ((i + 2) % n)) * 2;
      let tox = (p[i2] - p[i0]) / 2, toy = (p[i2 + 1] - p[i0 + 1]) / 2;
      let tix = (p[i3] - p[i1]) / 2, tiy = (p[i3 + 1] - p[i1 + 1]) / 2;
      const sx = p[i2] - p[i1], sy = p[i2 + 1] - p[i1 + 1];
      if (c.corner[i]) { tox = cs * sx + (1 - cs) * tox; toy = cs * sy + (1 - cs) * toy; }
      if (c.corner[(i + 1) % n]) { tix = cs * sx + (1 - cs) * tix; tiy = cs * sy + (1 - cs) * tiy; }
      s += `C${f(p[i1] + tox / 3)} ${f(p[i1 + 1] + toy / 3)} ${f(p[i2] - tix / 3)} ${f(p[i2 + 1] - tiy / 3)} ${f(p[i2])} ${f(p[i2 + 1])}`;
    }
    s += "Z";
    base += n;
  }
  return s;
}

export function createMorph(scene, physics, life) {
  let data = [];
  const ex = { pull: 0, px: 0, py: 0, stretch: 0, sx: 1, sy: 0 };

  scene.onLayout(({ items }) => { data = items.map(prepare); });

  onFrame(() => {
    const tau = life.tau;
    const ptr = life.pointer;
    const reveal = smooth01(0.1, 0.6, life.phase);   // le décor n'apparaît qu'une fois les lettres dispersées

    for (const d of data) {
      const e = life.reduced ? life.energy(d.id) * 0.3 : life.energy(d.id);
      const fr = physics.frameOf(d.id);

      // ---- Repère local : curseur et vitesse de la forme ----
      let speed = 0;
      ex.pull = 0;
      if (fr) {
        const a = fr.body.angle, cos = Math.cos(a), sin = Math.sin(a), k = 1 / fr.vscale;
        const v = fr.body.velocity;
        speed = Math.hypot(v.x, v.y);
        if (speed > 0.6) {
          const lx = (v.x * cos + v.y * sin) * k, ly = (-v.x * sin + v.y * cos) * k;
          const l = Math.hypot(lx, ly) || 1;
          d.dirX += (lx / l - d.dirX) * 0.25; d.dirY += (ly / l - d.dirY) * 0.25;
          const dl = Math.hypot(d.dirX, d.dirY) || 1; d.dirX /= dl; d.dirY /= dl;
        }
        const hovered = d.node.classList.contains("is-hover") && !d.decor;
        d.hoverAmt += ((life.grabbed === d.id ? 1 : hovered ? 0.35 : 0) - d.hoverAmt) * 0.14;
        if (d.hoverAmt > 0.01 && ptr.x >= 0) {
          const dx = ptr.x - fr.body.position.x, dy = ptr.y - fr.body.position.y;
          ex.px = (dx * cos + dy * sin) * k - fr.ox;
          ex.py = (-dx * sin + dy * cos) * k - fr.oy;
          ex.pull = d.hoverAmt;
        }
      }
      d.stretch += (Math.min(0.75, speed / 14) - d.stretch) * 0.2;
      ex.stretch = d.stretch; ex.sx = d.dirX; ex.sy = d.dirY;
      const streak = Math.min(1, speed / 7);

      // ---- Contour principal ----
      const cs = 1 - smooth01(0.12, 0.85, e) * 0.9;   // netteté des coins
      shapeAt(d, e, tau, 0, d.buf, ex, 0, 0);
      const path = toPath(d.buf, d, cs);
      d.base.setAttribute("d", path);
      d.tex.setAttribute("d", path);
      d.grain.setAttribute("d", path);

      // ---- Contours en écho : écartés, retardés, et traînant derrière la forme quand elle file ----
      const act = Math.max(e, streak, 0.5 * (d.decor ? 0 : life.phaseOf(d.id)));
      const mult = 0.04 + 0.96 * act;
      const trail = Math.min(150, speed * 3.2);
      d.echoes.forEach((el, k) => {
        const op = (0.36 - 0.06 * k) * mult;
        if (op < 0.015) { el.style.opacity = "0"; return; }
        const off = d.R * (0.05 + 0.07 * (k + 1)) * (1 + 1.6 * e);
        shapeAt(d, e, tau - 0.35 * (k + 1), off, d.buf, ex, -d.dirX * trail * (k + 1) * 0.5, -d.dirY * trail * (k + 1) * 0.5);
        el.setAttribute("d", toPath(d.buf, d, cs));
        el.style.opacity = op.toFixed(3);
      });

      // ---- Couleur ----
      const hover = d.node.classList.contains("is-hover");
      const linked = d.node.classList.contains("is-linked");
      const t = Math.max(hover ? 0.5 : 0, linked ? 0.38 : 0, smooth01(0.08, 0.55, e));
      d.texO += (t - d.texO) * 0.12;
      d.tex.style.opacity = d.texO.toFixed(3);
      d.grain.style.opacity = (0.1 + 0.45 * d.texO).toFixed(3);

      const spin = tau * (14 + 50 * e) + (d.ph[0] * 180) / Math.PI;
      d.grad.setAttribute("gradientTransform", `rotate(${spin.toFixed(1)} 0.5 0.5)`);
      const m = d.stops.length;
      d.stops.forEach((st, i) => {
        const drift = 0.16 * (0.3 + e) * Math.sin(tau * 0.7 + i * 1.9 + d.ph[2]);
        const off = Math.min(1, Math.max(0, i / (m - 1) + (i === 0 || i === m - 1 ? 0 : drift)));
        st.setAttribute("offset", off.toFixed(3));
      });

      // Le décor apparaît avec la dispersion
      if (d.decor) d.node.style.opacity = reveal.toFixed(3);
    }
  });
}
