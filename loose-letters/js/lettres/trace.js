/**
 * Trace une lettre à partir d'une police, sans bibliothèque :
 *  1. on écrit la lettre en blanc dans un canvas caché (fillText) ;
 *  2. on lit ses pixels et on suit la frontière plein / vide (algorithme « marching squares ») ;
 *  3. on allège chaque contour (algorithme de Ramer-Douglas-Peucker).
 * Le résultat a le même format que les SVG de COLINE (js/scene/glyphs.js) :
 * { contours, w, h, dy }, centré sur sa boîte englobante, à l'échelle d'une capitale de 400 unités.
 * Les trous (O, A, 8…) sont des contours comme les autres : le rendu utilise la règle « evenodd ».
 */

/** Polices système proposées (présentes sur Mac et Windows ; sinon le navigateur prend la suivante). */
export const POLICES = {
  didone: { nom: "Didone", css: (px) => `700 ${px}px Didot, "Bodoni 72", "Bodoni MT", Georgia, serif` },
  mono: { nom: "Mono", css: (px) => `700 ${px}px Menlo, Consolas, "DejaVu Sans Mono", monospace` },
  geometric: { nom: "Geometric", css: (px) => `700 ${px}px Futura, "Century Gothic", "Avenir Next", sans-serif` },
  typewriter: { nom: "Typewriter", css: (px) => `700 ${px}px "American Typewriter", "Courier New", serif` },
};

const PX = 180;        // taille du tracé dans le canvas (plus grand = plus précis, plus lent)
const CAP = 400;       // hauteur de capitale visée, en unités (comme les SVG de assets/letters/)
const PAD = 4;         // marge vide autour de la lettre : les contours se referment toujours
const SEUIL = 128;     // un pixel est « plein » au-delà de cette opacité (0-255)
const EPSILON = 0.55;  // tolérance de simplification, en pixels du canvas

const canvas = document.createElement("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

/** Suit les frontières de l'image et renvoie des boucles fermées de points (en pixels). */
function marchingSquares(alpha, w, h) {
  const a = (x, y) => alpha[y * w + x];
  const plein = (x, y) => a(x, y) >= SEUIL;
  // Chaque point de frontière vit sur une arête entre deux pixels voisins.
  // Identifiant : (index du pixel) * 2, + 1 si l'arête est verticale.
  const H = (x, y) => (y * w + x) * 2;
  const V = (x, y) => (y * w + x) * 2 + 1;
  const voisins = new Map();
  const relier = (p, q) => {
    (voisins.get(p) ?? voisins.set(p, []).get(p)).push(q);
    (voisins.get(q) ?? voisins.set(q, []).get(q)).push(p);
  };

  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const tl = plein(x, y), tr = plein(x + 1, y), br = plein(x + 1, y + 1), bl = plein(x, y + 1);
      const coupes = [];
      if (tl !== tr) coupes.push(H(x, y));      // haut
      if (tr !== br) coupes.push(V(x + 1, y));  // droite
      if (bl !== br) coupes.push(H(x, y + 1));  // bas
      if (tl !== bl) coupes.push(V(x, y));      // gauche
      if (coupes.length === 2) relier(coupes[0], coupes[1]);
      else if (coupes.length === 4) {           // cas ambigu (coins opposés) : on choisit toujours la même paire
        relier(coupes[0], coupes[3]);
        relier(coupes[2], coupes[1]);
      }
    }
  }

  // Position du point sur son arête, interpolée selon l'opacité (contour lisse, pas en escalier)
  const position = (id) => {
    const i = id >> 1, x = i % w, y = (i - x) / w;
    const vertical = id & 1;
    const a0 = a(x, y), a1 = vertical ? a(x, y + 1) : a(x + 1, y);
    const t = a1 === a0 ? 0.5 : Math.min(1, Math.max(0, (SEUIL - a0) / (a1 - a0)));
    return vertical ? { x, y: y + t } : { x: x + t, y };
  };

  const vus = new Set();
  const boucles = [];
  for (const depart of voisins.keys()) {
    if (vus.has(depart)) continue;
    const pts = [];
    let prec = -1, cur = depart;
    do {
      vus.add(cur);
      pts.push(position(cur));
      const [n1, n2] = voisins.get(cur);
      const suiv = n1 !== prec ? n1 : n2;
      prec = cur;
      cur = suiv;
    } while (cur !== depart && pts.length < 100000);
    boucles.push(pts);
  }
  return boucles;
}

/** Ramer-Douglas-Peucker : garde seulement les points qui changent vraiment la forme. */
function simplifier(pts, eps) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
  let loin = 0, iLoin = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / L;
    if (d > loin) { loin = d; iLoin = i; }
  }
  if (loin <= eps) return [a, b];
  return [...simplifier(pts.slice(0, iLoin + 1), eps).slice(0, -1), ...simplifier(pts.slice(iLoin), eps)];
}

/** Boucle fermée : on la coupe en deux au point le plus éloigné du départ, puis on simplifie chaque moitié. */
function simplifierBoucle(pts) {
  let k = 0, loin = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y);
    if (d > loin) { loin = d; k = i; }
  }
  const aller = simplifier(pts.slice(0, k + 1), EPSILON);
  const retour = simplifier([...pts.slice(k), pts[0]], EPSILON);
  return [...aller.slice(0, -1), ...retour.slice(0, -1)];
}

const aire = (p) => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q.x * r.y - r.x * q.y; }, 0)) / 2;

/** Trace un caractère dans la police donnée. Renvoie null si le caractère n'a pas d'encre (espace…). */
export function tracerLettre(car, police = POLICES.geometric) {
  const font = police.css(PX);
  ctx.font = font;
  const capH = ctx.measureText("H").actualBoundingBoxAscent || PX * 0.7;
  const m = ctx.measureText(car);
  const gauche = Math.ceil(m.actualBoundingBoxLeft), droite = Math.ceil(m.actualBoundingBoxRight);
  const haut = Math.ceil(m.actualBoundingBoxAscent), bas = Math.ceil(m.actualBoundingBoxDescent);
  if (gauche + droite <= 0 || haut + bas <= 0) return null;

  const w = gauche + droite + PAD * 2, h = haut + bas + PAD * 2;
  canvas.width = w;      // redimensionner efface le canvas et réinitialise le contexte
  canvas.height = h;
  ctx.font = font;
  ctx.fillStyle = "#fff";
  ctx.fillText(car, PAD + gauche, PAD + haut);   // ligne de base à PAD + haut

  const rgba = ctx.getImageData(0, 0, w, h).data;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];

  const contours = marchingSquares(alpha, w, h)
    .map(simplifierBoucle)
    .filter((c) => c.length >= 3 && aire(c) > 4);   // on écarte les miettes d'anticrénelage
  if (!contours.length) return null;

  // Mise à l'échelle (capitale = CAP unités) et recentrage sur la boîte englobante
  const k = CAP / capH;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of contours) for (const q of c) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const milieuCapitale = PAD + haut - capH / 2;     // centre vertical d'une capitale, en pixels du canvas

  return {
    contours: contours.map((c) => c.map((q) => ({ x: (q.x - cx) * k, y: (q.y - cy) * k }))),
    w: (x1 - x0) * k,
    h: (y1 - y0) * k,
    dy: (cy - milieuCapitale) * k,   // une virgule descend, une apostrophe monte
  };
}
