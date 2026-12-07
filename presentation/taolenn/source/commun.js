/**
 * OUTILS COMMUNS à la vidéo (video.html) et aux mockups (mockups.html).
 * Tout est dessiné dans un <canvas> : chaque image est calculée à partir d'un temps t,
 * donc le rendu est identique à chaque export (rendu « image par image »).
 *
 * Les écrans sont les exports Figma d'origine, jamais redessinés : on les place, on les recadre
 * (défilement d'une page longue), on les met à l'échelle.
 * Le logo et le logotype viennent des SVG exportés : chaque tracé devient un Path2D animable.
 */

export const BLEU = "#30A0A6";
export const ENCRE = "#1d1d1f";
export const GRIS = "#5f6368";            // texte secondaire (7:1 sur blanc)
export const POLICE = "Roboto, 'Helvetica Neue', Arial, sans-serif";
const IMG = "/img/projects/scenes-ltc/";

/* ---------- Courbes d'accélération (easing) ---------- */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
/** Progression 0 → 1 entre t0 et t1 */
export const prog = (t, t0, t1) => clamp((t - t0) / (t1 - t0));
export const sortie = (k) => 1 - Math.pow(1 - k, 3);                                  // ease-out
export const douce = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); // ease-in-out

/* ---------- Chargement ---------- */
const chargerImage = (src) => new Promise((ok, ko) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => ko(new Error("Image introuvable : " + src));
  i.src = src;
});

/** Lit un SVG exporté de Figma et renvoie ses formes (tracés et cercles) en Path2D */
async function chargerSVG(nom) {
  const texte = await (await fetch(IMG + nom)).text();
  const doc = new DOMParser().parseFromString(texte, "image/svg+xml");
  const formes = [];
  // Pour connaître la position de chaque lettre, le navigateur mesure le tracé (getBBox)
  const svg = document.body.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "svg"));
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  doc.querySelectorAll("path, circle").forEach((el) => {
    if (el.tagName === "path") {
      const d = el.getAttribute("d");
      const mesure = svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path"));
      mesure.setAttribute("d", d);
      const b = mesure.getBBox();
      formes.push({ type: "path", p: new Path2D(d), xMin: b.x, xMax: b.x + b.width });
    } else {
      const cx = +el.getAttribute("cx"), cy = +el.getAttribute("cy"), r = +el.getAttribute("r");
      const p = new Path2D();
      p.arc(cx, cy, r, 0, Math.PI * 2);
      formes.push({ type: "point", p, cx, cy, r, xMin: cx - r, xMax: cx + r });
    }
  });
  svg.remove();
  return formes;
}

/* Écrans : `cadre` = hauteur visible (en px de l'export). Une page plus longue défile dedans. */
const ECRANS = {
  accueil:      { src: "accueil-habitue.png",          cadre: 600 * 908 / 428 },   // export ×1,4 : même format de téléphone
  carte:        { src: "carte-salle.png" },
  fiche:        { src: "spectacle-habitue.png",        cadre: 908 },
  confirmation: { src: "reservation-confirmation.png" },
  categories:   { src: "categorie-famille.png" },
  wireframe:    { src: "accueil-wireframe.png",        cadre: 908 },               // wireframe de l'accueil (export ×1)
};

export async function charger() {
  await document.fonts.load("400 40px Roboto");
  await document.fonts.load("500 40px Roboto");
  const ecrans = {};
  for (const [nom, def] of Object.entries(ECRANS)) {
    const img = await chargerImage(IMG + def.src);
    ecrans[nom] = { img, w: img.naturalWidth, h: img.naturalHeight, cadre: def.cadre || img.naturalHeight, ...mesurerCadre(img) };
  }
  const logotype = await chargerSVG("logotypobleu.svg");
  return { ecrans, logo: preparerLogo(logotype) };
}

/** Couleur et épaisseur du cadre gris du téléphone, lues dans l'export (pour le prolonger quand la page défile) */
function mesurerCadre(img) {
  const c = new OffscreenCanvas(img.naturalWidth, 1);
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, -Math.round(img.naturalHeight / 2));
  const d = x.getImageData(0, 0, img.naturalWidth, 1).data;
  // 1re colonne opaque = début du cadre ; on avance tant que la couleur reste la même
  let debut = 0;
  while (debut < 40 && d[debut * 4 + 3] < 200) debut++;
  const ref = [d[debut * 4], d[debut * 4 + 1], d[debut * 4 + 2]];
  let fin = debut;
  while (fin < 60 && Math.abs(d[fin * 4] - ref[0]) + Math.abs(d[fin * 4 + 1] - ref[1]) + Math.abs(d[fin * 4 + 2] - ref[2]) < 30) fin++;
  return { couleurCadre: `rgb(${ref.join(",")})`, bordCadre: fin, margeCadre: debut };
}

/* ---------- Téléphone réaliste ----------
   L'export Figma contient un cadre gris simplifié. On ne garde que l'ÉCRAN (l'intérieur de ce cadre,
   sans rien modifier) et on le place dans un téléphone dessiné : coque sombre, bord métallique, boutons.
   Toutes les mesures sont en px de l'export, puis multipliées par l'échelle k. */
const BISEAU = .034;                  // épaisseur de la bordure noire autour de l'écran (en part de la largeur d'écran)

function geometrie(e) {
  const b = e.bordCadre;                                   // fin du cadre gris = début de l'écran
  const ew = e.w - 2 * b, eh = e.cadre - 2 * b;            // taille de l'écran visible
  const bz = ew * BISEAU;
  return { b, ew, eh, bz, tw: ew + 2 * bz, th: eh + 2 * bz, rayonEcran: 38 * (e.w / 428) };
}

/** Largeur du téléphone pour une hauteur donnée */
export const largeur = (e, h) => { const g = geometrie(e); return g.tw * h / g.th; };
/** Hauteur du téléphone pour que l'écran soit à sa taille d'export (aucun agrandissement) */
export const hauteurNative = (e) => geometrie(e).th;

/* x, y : coin haut-gauche du téléphone ; h : hauteur du téléphone ; defil : défilement 0 → 1 (pages longues) */
export function dessinerEcran(ctx, e, x, y, h, { defil = 0, ombre = true, opacite = 1 } = {}) {
  const g = geometrie(e);
  const k = h / g.th;
  const w = g.tw * k, bz = g.bz * k;
  const rEcran = g.rayonEcran * k, rCoque = rEcran + bz;
  ctx.save();
  ctx.globalAlpha *= opacite;

  // Ombre portée douce
  if (ombre) {
    ctx.save();
    ctx.shadowColor = "rgba(20, 40, 45, .18)";
    ctx.shadowBlur = 60 * (h / 860);
    ctx.shadowOffsetY = 26 * (h / 860);
    ctx.fillStyle = "#16181b";
    arrondi(ctx, x, y, w, h, rCoque);
    ctx.fill();
    ctx.restore();
  }

  // Boutons sur la tranche droite (marche/arrêt + volume), dessinés avant la coque
  ctx.fillStyle = "#2b2e33";
  const bouton = (hy, hh) => { arrondi(ctx, x + w - 2 * k, y + h * hy, 5 * k, h * hh, 2 * k); ctx.fill(); };
  bouton(.2, .07);
  bouton(.31, .12);

  // Coque : bord métallique sombre, puis bordure noire de l'écran
  const coque = ctx.createLinearGradient(x, 0, x + w, 0);
  coque.addColorStop(0, "#3a3e44");
  coque.addColorStop(.06, "#1b1d20");
  coque.addColorStop(.94, "#1b1d20");
  coque.addColorStop(1, "#3a3e44");
  ctx.fillStyle = coque;
  arrondi(ctx, x, y, w, h, rCoque);
  ctx.fill();
  ctx.fillStyle = "#050506";
  arrondi(ctx, x + 2.5 * k, y + 2.5 * k, w - 5 * k, h - 5 * k, rCoque - 2.5 * k);
  ctx.fill();

  // Écran : la partie intérieure de l'export, recadrée (et défilée pour une page longue)
  const sx = g.b, sw = g.ew, sh = g.eh;
  const sy = g.b + (e.h - e.cadre) * defil;
  ctx.save();
  arrondi(ctx, x + bz, y + bz, sw * k, sh * k, rEcran);
  ctx.clip();
  ctx.drawImage(e.img, sx, sy, sw, sh, x + bz, y + bz, sw * k, sh * k);
  ctx.restore();

  ctx.restore();
  return w;
}

export function arrondi(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/* ---------- Logo ----------
   Le logotype TAO•L•ENN contient l'icône : son « O » avec un point au centre.
   L'icône (anneau + point central + point bas) est le même O agrandi ×1,51 (rapport vérifié dans les SVG).
   On anime donc les tracés du logotype eux-mêmes. */
function preparerLogo(formes) {
  const chemins = formes.filter((f) => f.type === "path").sort((a, b) => a.xMin - b.xMin);
  const points = formes.filter((f) => f.type === "point").sort((a, b) => a.cx - b.cx);
  const O = chemins[2];                                         // T, A, O, L, E, N, N
  const centreO = { x: 94.41, y: 78.4 };
  return {
    lettresGauche: [chemins[1], chemins[0]],                    // A puis T (du O vers l'extérieur)
    O,
    lettresDroite: chemins.slice(3),                            // L, E, N, N
    pointO: points[0],                                          // point au centre du O
    point2: points[1],                                          // point entre L et E
    centreO,
    centre: { x: 117, y: 78.4 },                                // centre du logotype entier
    largeur: 150,
    rapportIcone: 1 / 0.6625,                                   // icône = O × 1,51
  };
}

/**
 * Dessine le logo à un état donné.
 *  cx, cy : position du centre du logotype ; s : px par unité du SVG
 *  e : { points, anneau, icone, lettres, couleur, opacite }
 *    points  0 → 1 : apparition des deux points
 *    anneau  0 → 1 : l'anneau se trace autour du point central
 *    icone   1 → 0 : 1 = forme « icône » (grand O + point dessous), 0 = forme « logotype »
 *    lettres 0 → 1 : les autres lettres arrivent depuis le O
 */
export function dessinerLogo(ctx, L, cx, cy, s, e = {}) {
  const { points = 1, anneau = 1, icone = 0, lettres = 1, couleur = BLEU, opacite = 1 } = e;
  ctx.save();
  ctx.globalAlpha *= opacite;
  ctx.fillStyle = couleur;

  // Position du centre du O : au centre de l'écran en mode icône, à sa place dans le mot sinon
  const u = s * lerp(1, L.rapportIcone, icone);                // échelle du O
  const oxLogo = cx + (L.centreO.x - L.centre.x) * s;
  const ox = lerp(oxLogo, cx, icone);
  const oy = lerp(cy, cy - 5 * u, icone);

  // Le O et son point central, mis à l'échelle autour du centre du O
  const placerO = () => {
    ctx.translate(ox, oy);
    ctx.scale(u, u);
    ctx.translate(-L.centreO.x, -L.centreO.y);
  };
  if (anneau > 0) {
    ctx.save();
    placerO();
    if (anneau < 1) {                                          // tracé progressif (secteur qui s'ouvre)
      ctx.beginPath();
      ctx.moveTo(L.centreO.x, L.centreO.y);
      ctx.arc(L.centreO.x, L.centreO.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sortie(anneau));
      ctx.closePath();
      ctx.clip();
    }
    ctx.fill(L.O.p);
    ctx.restore();
  }
  if (points > 0) {
    const kp = sortie(points);
    // Point central
    ctx.save();
    placerO();
    ctx.translate(L.pointO.cx, L.pointO.cy);
    ctx.scale(kp, kp);
    ctx.translate(-L.pointO.cx, -L.pointO.cy);
    ctx.fill(L.pointO.p);
    ctx.restore();

    // Second point : sous le O (icône) → à droite du L (logotype), en tournant d'un quart de tour
    const angle = lerp(-4.3, 90.7, icone) * Math.PI / 180;
    const rayon = lerp(31.68, 20.6, icone);
    const px = ox + Math.cos(angle) * rayon * u;
    const py = oy + Math.sin(angle) * rayon * u;
    ctx.beginPath();
    ctx.arc(px, py, L.point2.r * u * kp, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lettres : glissent depuis le O vers leur place, l'une après l'autre
  if (lettres > 0) {
    const groupe = (liste, sens) => liste.forEach((f, i) => {
      const k = sortie(clamp(lettres * 1.6 - i * .15));
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.translate(cx + (1 - k) * -sens * 10 * s, cy);
      ctx.scale(s, s);
      ctx.translate(-L.centre.x, -L.centre.y);
      ctx.fill(f.p);
      ctx.restore();
    });
    groupe(L.lettresGauche, -1);
    groupe(L.lettresDroite, 1);
  }
  ctx.restore();
}

/* ---------- Texte ---------- */
export function texte(ctx, str, x, y, { taille = 32, graisse = 400, couleur = ENCRE, opacite = 1, align = "left", espacement = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha *= opacite;
  ctx.font = `${graisse} ${taille}px ${POLICE}`;
  ctx.fillStyle = couleur;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if (espacement) ctx.letterSpacing = `${espacement}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

/* ---------- Envoi d'une image au serveur (server.mjs) ---------- */
export async function enregistrer(canvas, fichier, type = "image/png", qualite) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, type, qualite));
  const r = await fetch("/save?file=" + encodeURIComponent(fichier), { method: "POST", body: blob });
  if (!r.ok) throw new Error(await r.text());
}
