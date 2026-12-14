/**
 * LIVRE ABC BOOKS — moteur de dessin partagé par video.html (animation) et mockups.html (images fixes).
 *
 * Principe du page flip en perspective (sans bibliothèque) :
 *  - une feuille tourne autour du dos (axe vertical) d'un angle θ : 0 = posée à droite, π = posée à gauche ;
 *  - un point de la feuille à la distance u du dos est en 3D à x = u·cos θ, z = u·sin θ (vers la caméra) ;
 *  - projection perspective : échelle s = D / (D − z) ; plus la feuille se lève, plus son bord grandit ;
 *  - le canvas 2D ne sait pas déformer une image en trapèze : on la dessine en fines BANDES verticales,
 *    chacune à sa propre échelle.
 * Le livre est décrit par une liste de feuilles (recto / verso) et un tableau d'angles, un par feuille.
 */

/* ---------- Outils ---------- */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, t0, t1) => clamp((t - t0) / (t1 - t0));
export const sortie = (k) => 1 - Math.pow(1 - k, 3);                                    // ease-out
export const douce = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2); // ease-in-out

/* ---------- Palette (mêmes valeurs que .theme-abc dans css/style.css) ---------- */
export const FOND = "#f6e4df";     // rosé poudré : fond de la vidéo et des mockups
export const ROUGE = "#8e1b1b";    // rouge foncé du titre (7,3:1 sur le rosé)
export const ENCRE = "#0b0b0f";
export const GRIS = "#55556a";
const PAPIER = "#fdfbf6";          // pages blanches et intérieur de la couverture
const TRANCHE = "#e6dfcf";         // bord des pages empilées
const CARTON = "#f3ead6";          // couverture rigide (reprend le crème de la couverture)
const OMBRE = "20,22,61";          // teinte des ombres (indigo très sombre, plus doux que le noir)

/* ---------- Réglages ---------- */
export const P = 700;              // côté d'une page (les fichiers font 1200 px : jamais agrandis)
export const M = 12;               // débord du carton de couverture autour des pages
const D = 3200;                    // distance de la caméra (plus petit = perspective plus forte)
const BANDES = 160;                // nombre de bandes par feuille

const LETTRES = "abcdefghijklmnopqrstuvwxyz".split("");

/** Charge la police du site et les pages, puis renvoie les feuilles et la fonction de dessin */
export async function preparer(ctx) {
  const police = (fichier, graisse) => new FontFace("Alte Haas Grotesk", `url(/fonts/alte-haas-grotesk/${fichier})`, { weight: graisse });
  for (const f of [police("AlteHaasGroteskRegular.ttf", "400"), police("AlteHaasGroteskBold.ttf", "700")]) {
    document.fonts.add(await f.load());
  }
  const charger = (nom) => new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error("Image manquante : " + nom));
    img.src = `pages/${nom}.jpg`;
  });
  const imgs = {};
  await Promise.all(["couverture", ...LETTRES].map(async (n) => { imgs[n] = await charger(n); }));

  /* Feuille 0 = couverture (intérieur blanc). Feuille 1 = page blanche / A.
     Feuille n ≥ 2 : recto = lettre 2n−3, verso = lettre 2n−2 → A·B, C·D … Y·Z sont des doubles pages.
     (La définition « Celeste » est la 4e de couverture : elle n'apparaît pas quand on feuillette.) */
  const blanc = { couleur: PAPIER };
  const face = (n) => (n ? { img: imgs[n] } : blanc);
  const FEUILLES = [
    { recto: { img: imgs.couverture }, verso: blanc, carton: true },
    { recto: blanc, verso: face("a") },
  ];
  for (let n = 2; 2 * n - 3 < 26; n++) FEUILLES.push({ recto: face(LETTRES[2 * n - 3]), verso: face(LETTRES[2 * n - 2]) });

  let CY = 0;

  const projeter = (sx, u, th) => {
    const s = D / (D - u * Math.sin(th));
    return { x: sx + u * Math.cos(th) * s, s };
  };

  /** Contour (trapèze) d'une feuille de largeur l et hauteur h à l'angle th */
  function trapeze(sx, l, h, th) {
    const b = projeter(sx, l, th);
    ctx.beginPath();
    ctx.moveTo(sx, CY - h / 2);
    ctx.lineTo(b.x, CY - h / 2 * b.s);
    ctx.lineTo(b.x, CY + h / 2 * b.s);
    ctx.lineTo(sx, CY + h / 2);
    ctx.closePath();
  }

  /** Feuille en rotation. Côté droit (th ≤ π/2) : recto ; côté gauche : verso, vu en miroir. */
  function feuille(sx, f, th) {
    const l = f.carton ? P + M : P, h = f.carton ? P + 2 * M : P;
    const recto = th <= Math.PI / 2;
    const fc = recto ? f.recto : f.verso;

    if (f.carton || fc.couleur) {
      ctx.fillStyle = f.carton && recto ? CARTON : fc.couleur || CARTON;
      trapeze(sx, l, h, th);
      ctx.fill();
    }
    if (fc.img) {
      const iw = fc.img.naturalWidth, ih = fc.img.naturalHeight;
      // Sur la couverture, l'illustration est posée sur le carton avec un peu d'air au dos
      const decal = f.carton ? M / 2 : 0;
      for (let j = 0; j < BANDES; j++) {
        const a = projeter(sx, decal + P * j / BANDES, th), b = projeter(sx, decal + P * (j + 1) / BANDES, th);
        const s = (a.s + b.s) / 2;
        const x = Math.min(a.x, b.x), w = Math.abs(b.x - a.x) + .7; // +0,7 px : pas de fente entre deux bandes
        const col = recto ? j : BANDES - 1 - j;                     // verso : l'image est vue en miroir
        ctx.drawImage(fc.img, iw * col / BANDES, 0, iw / BANDES, ih, x, CY - P / 2 * s, w, P * s);
      }
    }

    // Ombre propre : plus la feuille se dresse, moins elle reçoit de lumière ; plus sombre près du dos
    const ombre = .3 * Math.sin(th);
    if (ombre > .002) {
      const b = projeter(sx, l, th);
      const g = ctx.createLinearGradient(sx, 0, b.x, 0);
      g.addColorStop(0, `rgba(${OMBRE},${ombre * 1.2})`);
      g.addColorStop(1, `rgba(${OMBRE},${ombre * .5})`);
      ctx.fillStyle = g;
      trapeze(sx, l, h, th);
      ctx.fill();
    }
  }

  /** Ombre portée par une feuille levée sur la page en dessous */
  function ombrePortee(sx, th) {
    const k = Math.sin(th) * .22;
    if (k < .002) return;
    const cote = th < Math.PI / 2 ? 1 : -1;
    const portee = P * (.25 + .75 * Math.abs(Math.cos(th)));
    const g = ctx.createLinearGradient(sx, 0, sx + cote * portee, 0);
    g.addColorStop(0, `rgba(${OMBRE},${k})`);
    g.addColorStop(1, `rgba(${OMBRE},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(cote > 0 ? sx : sx - portee, CY - P / 2, portee, P);
  }

  function pagePlate(sx, fc, cote) {
    const x = cote > 0 ? sx : sx - P;
    if (fc.couleur) { ctx.fillStyle = fc.couleur; ctx.fillRect(x, CY - P / 2, P, P); }
    else ctx.drawImage(fc.img, x, CY - P / 2, P, P);
  }

  /** Bloc de pages : la tranche s'épaissit avec le nombre de feuilles empilées */
  function bloc(sx, n, cote) {
    const e = Math.min(9, n * .6);
    if (e <= 0) return;
    ctx.fillStyle = TRANCHE;
    ctx.fillRect(cote > 0 ? sx : sx - P - e, CY - P / 2, P + e, P + e);
    ctx.strokeStyle = "rgba(120,104,80,.25)";
    ctx.lineWidth = 1;
    for (let k = 2; k < e; k += 2.5) {
      const bx = cote > 0 ? sx + P + k : sx - P - k;
      ctx.beginPath();
      ctx.moveTo(bx, CY - P / 2 + k);
      ctx.lineTo(bx, CY + P / 2 + k);
      ctx.stroke();
    }
  }

  /** Carton (plat de couverture) posé, avec son ombre au sol */
  function carton(sx, cote, couleur) {
    ctx.save();
    ctx.shadowColor = `rgba(${OMBRE},.22)`;
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 26;
    ctx.fillStyle = couleur;
    ctx.fillRect(cote > 0 ? sx : sx - P - M, CY - P / 2 - M, P + M, P + 2 * M);
    ctx.restore();
  }

  /**
   * Dessine le livre centré en (cx, cy) avec un angle par feuille (0 → π).
   * Le dos se déplace pendant l'ouverture : livre fermé centré → livre ouvert centré.
   */
  function dessiner(cx, cy, angles) {
    CY = cy;
    const th0 = angles[0];
    const sx = lerp(cx - (P + M) / 2, cx, th0 / Math.PI);

    // 1. Cartons : le plat arrière (toujours à droite), le plat avant une fois posé à gauche
    carton(sx, 1, CARTON);
    if (th0 >= Math.PI) carton(sx, -1, PAPIER);

    // 2. Piles à plat : à droite la première feuille pas encore tournée, à gauche la dernière posée
    const iDroite = angles.findIndex((a) => a === 0);
    let iGauche = -1;
    angles.forEach((a, i) => { if (a >= Math.PI) iGauche = i; });
    if (iDroite > 0) {
      bloc(sx, FEUILLES.length - iDroite, 1);
      pagePlate(sx, FEUILLES[iDroite].recto, 1);
    }
    if (iGauche >= 1) {
      bloc(sx, iGauche, -1);
      pagePlate(sx, FEUILLES[iGauche].verso, -1);
    }

    // 3. Pli central : léger creux d'ombre de part et d'autre du dos
    if (th0 > 0) {
      const g = ctx.createLinearGradient(sx - 70, 0, sx + 70, 0);
      g.addColorStop(0, `rgba(${OMBRE},0)`);
      g.addColorStop(.5, `rgba(${OMBRE},${.2 * th0 / Math.PI})`);
      g.addColorStop(1, `rgba(${OMBRE},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(sx - 70, CY - P / 2, 140, P);
    }

    // 4. Feuilles en mouvement (et couverture fermée), dans l'ordre de superposition :
    //    à droite, la plus levée passe devant ; à gauche, la plus récemment posée passe devant.
    const actives = [];
    angles.forEach((a, i) => { if ((a > 0 && a < Math.PI) || (i === 0 && a === 0)) actives.push(i); });
    const droite = actives.filter((i) => angles[i] <= Math.PI / 2).sort((a, b) => angles[a] - angles[b]);
    const gauche = actives.filter((i) => angles[i] > Math.PI / 2).sort((a, b) => angles[b] - angles[a]);
    for (const i of [...droite, ...gauche]) {
      if (angles[i] > 0) ombrePortee(sx, angles[i]);
      feuille(sx, FEUILLES[i], angles[i]);
    }
  }

  return { FEUILLES, dessiner };
}

/** Envoie le canvas au serveur (server.mjs), dans frames/ ou exports/ */
export async function enregistrer(canvas, fichier, type = "image/png", qualite) {
  const blob = await new Promise((ok) => canvas.toBlob(ok, type, qualite));
  const r = await fetch("/save?file=" + encodeURIComponent(fichier), { method: "POST", body: blob });
  if (!r.ok) throw new Error(await r.text());
}
