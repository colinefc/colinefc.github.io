/**
 * Géométrie pure de l'intro (aucun accès au DOM).
 * Points et vecteurs = objets { x, y }.
 */

/** Distance t ≥ 0 à partir de P, dans la direction d, jusqu'à sortir du rectangle [0,W]×[0,H]. */
export function rayExit(P, d, W, H) {
  let t = Infinity;
  if (d.x > 1e-9) t = Math.min(t, (W - P.x) / d.x);
  else if (d.x < -1e-9) t = Math.min(t, (0 - P.x) / d.x);
  if (d.y > 1e-9) t = Math.min(t, (H - P.y) / d.y);
  else if (d.y < -1e-9) t = Math.min(t, (0 - P.y) / d.y);
  return t;
}

/**
 * Découpe un polygone par la droite passant par P (normale n) et garde
 * le côté `side` (+1 ou −1). Algorithme de Sutherland–Hodgman.
 */
export function clipHalfPlane(poly, P, n, side) {
  const s = (q) => side * ((q.x - P.x) * n.x + (q.y - P.y) * n.y);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const next = poly[(i + 1) % poly.length];
    const sc = s(cur);
    const sn = s(next);
    if (sc >= 0) out.push(cur);
    if (sc >= 0 !== sn >= 0) {
      const k = sc / (sc - sn);
      out.push({ x: cur.x + (next.x - cur.x) * k, y: cur.y + (next.y - cur.y) * k });
    }
  }
  return out;
}

export const toPoints = (poly) => poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
