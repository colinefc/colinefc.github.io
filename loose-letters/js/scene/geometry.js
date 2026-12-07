/**
 * Contour des formes, centré sur l'origine locale (0,0).
 * Partagé par le rendu (render.js) et la physique (physics.js), pour que
 * ce qu'on voit soit exactement ce qui entre en collision.
 *
 * Résultats possibles :
 *  { kind: "circle", r }
 *  { kind: "poly",   verts: [{x,y}, …] }              (convexe)
 *  { kind: "arc",    r, sw, parts: [[{x,y}, …], …] }  (demi-anneau découpé en quadrilatères)
 */
const ARC_SEGMENTS = 9;

export function buildOutline(shape, u) {
  const w = shape.w * u;
  const h = shape.h * u;

  switch (shape.type) {
    case "circle":
      return { kind: "circle", r: w / 2 };

    case "rect":
      return {
        kind: "poly",
        verts: [
          { x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 },
          { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 },
        ],
      };

    case "triangle":
      return {
        kind: "poly",
        verts: [{ x: 0, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }],
      };

    case "polygon": {
      const n = shape.sides ?? 5;
      const r = w / 2;
      return {
        kind: "poly",
        verts: Array.from({ length: n }, (_, i) => {
          const a = (Math.PI * 2 * i) / n - Math.PI / 2;
          return { x: Math.cos(a) * r, y: Math.sin(a) * r };
        }),
      };
    }

    case "arc": {
      // Demi-anneau ∩ : de (-r,0) à (r,0) en passant par le haut, épaisseur sw.
      const r = w / 2;
      const sw = u * 0.2;
      const rIn = r - sw / 2;
      const rOut = r + sw / 2;
      const pt = (rad, a) => ({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      const parts = [];
      for (let i = 0; i < ARC_SEGMENTS; i++) {
        const a0 = Math.PI + (Math.PI * i) / ARC_SEGMENTS;
        const a1 = Math.PI + (Math.PI * (i + 1)) / ARC_SEGMENTS;
        parts.push([pt(rOut, a0), pt(rOut, a1), pt(rIn, a1), pt(rIn, a0)]);
      }
      return { kind: "arc", r, sw, parts };
    }

    case "glyph": {
      // Lettre : `u` = pixels par unité du SVG
      const g = shape.glyph;
      return {
        kind: "glyph",
        contours: g.contours.map((c) => c.map((q) => ({ x: q.x * u, y: q.y * u }))),
        w: g.w * u,
        h: g.h * u,
      };
    }

    default:
      throw new Error(`Type de forme inconnu : ${shape.type}`);
  }
}

/**
 * Polygone fermé décrivant le contour visible d'une forme (repère local),
 * utilisé pour dessiner et déformer la forme (morph.js).
 */
export function outlinePolygon(o) {
  if (o.kind === "circle") {
    const n = 72;
    return Array.from({ length: n }, (_, i) => {
      const a = (Math.PI * 2 * i) / n;
      return { x: Math.cos(a) * o.r, y: Math.sin(a) * o.r };
    });
  }
  if (o.kind === "poly") return o.verts.map((v) => ({ ...v }));

  // Demi-anneau : arc extérieur aller, arc intérieur retour
  const rIn = o.r - o.sw / 2;
  const rOut = o.r + o.sw / 2;
  const n = 26;
  const pt = (rad, a) => ({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
  const out = [];
  for (let i = 0; i <= n; i++) out.push(pt(rOut, Math.PI + (Math.PI * i) / n));
  for (let i = n; i >= 0; i--) out.push(pt(rIn, Math.PI + (Math.PI * i) / n));
  return out;
}

/** Tous les contours fermés d'une forme (une lettre en a un ou plusieurs : contour extérieur + trous). */
export function outlineContours(o) {
  return o.kind === "glyph" ? o.contours : [outlinePolygon(o)];
}
