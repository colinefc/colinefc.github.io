/**
 * Construit la scène SVG à partir de shapes.js.
 *
 * Chaque forme = un <g> contenant :
 *   .hit    (lettres) une zone de saisie invisible, plus généreuse que le tracé ;
 *   .base   la forme en aplat ;
 *   .tex    un dégradé animé, révélé quand la forme s'anime ;
 *   .grain  une trame de grain par-dessus ;
 *   .echo   (formes principales) des contours fins qui l'entourent comme des ondes.
 * Les contours sont redessinés à chaque image par morph.js ; ici on pose un tracé de départ.
 *
 * Mise en page :
 *  - le NOM : COLINE sur une ligne (écran large) ou CO / LI / NE (écran haut), centré ;
 *  - le DÉCOR : positions en fraction de l'écran (shapes.js).
 * À chaque (re)calcul, les abonnés (physique, morph, décor) reçoivent les objets.
 */
import { shapes, layouts } from "./shapes.js";
import { buildOutline, outlineContours } from "./geometry.js";

const SVG_NS = "http://www.w3.org/2000/svg";
export const ECHOES = 4;

const svgEl = (name, attrs = {}) => {
  const el = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

/** Tuile de grain (points sombres et clairs semi-transparents), générée une fois. */
function noiseTile(size = 128) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    const dark = Math.random() < 0.5;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = dark ? 0 : 255;
    img.data[o + 3] = Math.random() * (dark ? 95 : 70);
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

/** Définitions partagées : un dégradé par forme + la trame de grain. */
function buildDefs() {
  const defs = svgEl("defs");
  for (const shape of shapes) {
    const grad = svgEl("linearGradient", { id: `hg-${shape.id}`, x1: 0, y1: 0, x2: 1, y2: 1 });
    shape.hover.forEach((color, i) => {
      grad.append(svgEl("stop", { offset: i / (shape.hover.length - 1), "stop-color": color }));
    });
    defs.append(grad);
  }
  const pat = svgEl("pattern", { id: "noise", patternUnits: "userSpaceOnUse", width: 128, height: 128 });
  pat.append(svgEl("image", { href: noiseTile(), width: 128, height: 128 }));
  defs.append(pat);
  return defs;
}

const pathOf = (contours) =>
  contours.map((poly) => "M" + poly.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L") + "Z").join("");

function makeLayers(shape, outline) {
  const d = pathOf(outlineContours(outline));
  const fill = (extra) => ({ d, "fill-rule": "evenodd", ...extra });
  const layers = [];
  if (shape.type === "glyph") {
    const m = 14; // marge de saisie autour de la lettre
    layers.push(svgEl("rect", { class: "hit", fill: "transparent", "pointer-events": "all", x: -outline.w / 2 - m, y: -outline.h / 2 - m, width: outline.w + 2 * m, height: outline.h + 2 * m }));
  }
  layers.push(
    svgEl("path", fill({ class: "base", fill: shape.color })),
    svgEl("path", fill({ class: "tex", fill: `url(#hg-${shape.id})`, "pointer-events": "none", opacity: 0 })),
    svgEl("path", fill({ class: "grain", fill: "url(#noise)", "pointer-events": "none" }))
  );
  if (!shape.decor) {
    for (let i = 0; i < ECHOES; i++) {
      layers.push(svgEl("path", { class: "echo", d, fill: "none", stroke: "#efebe1", "stroke-width": 0.9, "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke", "pointer-events": "none" }));
    }
  }
  return layers;
}

/**
 * Écran haut : un mot long est coupé en lignes équilibrées (COLINE → CO / LI / NE).
 * Jusqu'à 3 lettres, le mot reste entier.
 */
function chunkWord(word) {
  const n = word.length;
  const per = n <= 3 ? n : Math.max(2, Math.ceil(n / 3));
  const count = Math.ceil(n / per);
  const rows = [];
  let start = 0;
  for (let r = 0; r < count; r++) {
    const size = Math.floor(n / count) + (r < n % count ? 1 : 0);
    rows.push(word.slice(start, start + size));
    start += size;
  }
  return rows;
}

/**
 * Position et échelle des lettres au repos : le nom centré.
 * Une ligne par mot (propriété `ligne` des formes, 0 par défaut) ; `glyph.dy` décale
 * une lettre verticalement (ponctuation posée sur la ligne de base, par exemple).
 */
function nameLayout(W, H) {
  const letters = shapes.filter((s) => s.type === "glyph");
  const portrait = W < H * 0.85;
  const words = [];
  for (const sh of letters) (words[sh.ligne ?? 0] ??= []).push(sh);
  const rows = words.filter(Boolean).flatMap((w) => (portrait ? chunkWord(w) : [w]));

  const gapU = 46;       // espace entre lettres (unités du SVG)
  const rowGapU = 70;    // espace entre lignes
  const rowW = rows.map((r) => r.reduce((s, sh) => s + sh.glyph.w, 0) + gapU * (r.length - 1));
  const rowH = Math.max(...letters.map((sh) => sh.glyph.h));
  const totalH = rows.length * rowH + (rows.length - 1) * rowGapU;

  const scale = Math.min((W * (portrait ? 0.82 : 0.84)) / Math.max(...rowW), (H * (portrait ? 0.7 : 0.55)) / totalH);
  const top = (H - totalH * scale) / 2;

  const out = new Map();
  rows.forEach((r, ri) => {
    let x = (W - rowW[ri] * scale) / 2;
    const cy = top + (ri * (rowH + rowGapU) + rowH / 2) * scale;
    for (const sh of r) {
      const w = sh.glyph.w * scale;
      out.set(sh.id, { x: x + w / 2, y: cy + (sh.glyph.dy ?? 0) * scale, s: scale });
      x += w + gapU * scale;
    }
  });
  return out;
}

export function renderScene(container, { label = "COLINE: six letters, each one opens a project" } = {}) {
  const svg = svgEl("svg", { role: "group", "aria-label": label });
  svg.append(buildDefs());
  svg.style.touchAction = "pan-y"; // défilement vertical permis au doigt ; les lettres restent en « none » (css/scene.css)
  svg.style.userSelect = "none";
  container.appendChild(svg);

  const linkLayer = svgEl("g", { class: "links", "aria-hidden": "true" });
  svg.appendChild(linkLayer);

  // Un <g> par forme, créé une seule fois. Seules les lettres sont focalisables.
  const nodes = new Map();
  for (const shape of shapes) {
    const attrs = shape.decor
      ? { class: "shape decor", "data-id": shape.id, "aria-hidden": "true" }
      : { class: "shape letter", "data-id": shape.id, role: "button", tabindex: "0", "aria-label": `${shape.letter} — ${shape.titre}` };
    const g = svgEl("g", { ...attrs, ...(shape.decor ? { "pointer-events": "none" } : {}) });
    g.style.mixBlendMode = "screen";
    svg.appendChild(g);
    nodes.set(shape.id, g);
  }

  const listeners = [];
  let last = null;

  /** Appelle cb à chaque recalcul de la composition (et tout de suite si déjà calculée). */
  function onLayout(cb) {
    listeners.push(cb);
    if (last) cb(last);
  }

  function layout() {
    const W = container.clientWidth;
    const H = container.clientHeight;
    if (!W || !H) return;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const compo = layouts[W >= H ? "paysage" : "portrait"];
    const ref = Math.min(W, H);
    const name = nameLayout(W, H);

    const items = shapes.map((shape) => {
      const node = nodes.get(shape.id);
      let item;
      if (shape.type === "glyph") {
        const n = name.get(shape.id);
        const sc = compo[shape.id];
        const outline = buildOutline(shape, n.s);
        item = {
          id: shape.id, shape, outline, node, x: n.x, y: n.y, rot: 0,
          scene: { x: sc.x * W, y: sc.y * H, rot: sc.rot },
        };
      } else {
        const p = compo[shape.id];
        const outline = buildOutline(shape, p.s * ref);
        item = { id: shape.id, shape, outline, node, x: p.x * W, y: p.y * H, rot: p.rot };
      }
      node.replaceChildren(...makeLayers(shape, item.outline));
      return item;
    });

    last = { W, H, items };
    listeners.forEach((cb) => cb(last));
  }

  layout();
  new ResizeObserver(layout).observe(container);

  return { svg, nodes, linkLayer, onLayout };
}
