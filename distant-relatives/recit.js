"use strict";

/* Récit au défilement. Tout le dessin dépend d'un seul nombre : la position dans le récit
   (3,5 = à mi-chemin entre les étapes 3 et 4). Remonter la page rejoue donc tout à l'envers. */
const { FLUX, NAISSANCES, STATS, RECIT, PORTRAIT, FRONTIERES } = window;

const toile = $("toile");
const ctx = toile.getContext("2d");
const calme = matchMedia("(prefers-reduced-motion: reduce)");
const VIF = [227, 14, 15];
const GRIS = [172, 174, 164];
const ENCRE = "#11130f";
const PAPIER = "#f7f9f3";
const COULEURS = [[200, 55, 27], [138, 96, 0], [20, 88, 112], [135, 60, 120]];
const TERRITOIRES = [["Artois", 2.6, 51.25], ["Paris", 1.1, 48.75], ["Bresse, Vosges, Alsace", 5.9, 45.9], ["Cotentin", -2.6, 49.95]];
const MOIS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const total = STATS?.saisons?.mariage ?? [];

let largeur = 0;
let hauteur = 0;
let petit = false;
let etapes = [];   // une entrée par <section class="etape">
let visee = 0;     // position demandée par le défilement
let position = 0;  // position affichée, qui rattrape la précédente en douceur
let image = null;
let precedent = 0;

const melanger = (a, b, p) => a + (b - a) * p;
const borner = (v) => Math.min(1, Math.max(0, v));
const adoucir = (p) => { const v = borner(p); return v * v * (3 - 2 * v); };

/* --- Carte : projection de Mercator, la même de la France au Kansas --- */
const mercator = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2));
const monde = (lon, lat) => [lon * rad, -mercator(lat)];

function contours(lignes, fermer = true) {
  const trace = new Path2D();
  for (const l of lignes) {
    for (let i = 0; i < l.length; i += 2) trace[i ? "lineTo" : "moveTo"](...monde(l[i], l[i + 1]));
    if (fermer) trace.closePath();
  }
  return trace;
}

let terresFines;
let terresLarges;
let frontieres; // limites de pays, de départements et d'États américains
let horsEurope; // les côtes simplifiées ne servent qu'en dehors de la zone détaillée
function preparerCarte() {
  const [ouest, est, sud, nord] = [-13.6, 21.9, 38.05, 57.95];
  const [x0, y0] = monde(ouest, nord);
  const [x1, y1] = monde(est, sud);
  terresFines = contours(FLUX.fond.terres);
  terresLarges = contours(RECIT.atlantique);
  if (FRONTIERES) {
    frontieres = Object.fromEntries(["pays", "departements", "etats"].map((nom) => [nom, contours(FRONTIERES[nom], false)]));
    frontieres.zones = Object.fromEntries(Object.entries(FRONTIERES.zones).map(([numero, lignes]) => [numero, contours(lignes)]));
  }
  horsEurope = new Path2D();
  horsEurope.rect(-9, -9, 18, 18);
  horsEurope.rect(x0, y0, x1 - x0, y1 - y0);
}

/* Zoom de van Wijk et Nuij : la caméra prend de la hauteur pendant les longs trajets.
   Une caméra = [x, y, largeur visible], en unités de la carte. */
function voyager([ax, ay, aw], [bx, by, bw], p) {
  const d = Math.hypot(bx - ax, by - ay);
  if (d < 1e-6) return [ax, ay, aw * (bw / aw) ** p];
  const r2 = 1.6;
  const pente = (w, signe) => {
    const b = (bw * bw - aw * aw + signe * r2 * r2 * d * d) / (2 * w * r2 * d);
    return Math.log(Math.sqrt(b * b + 1) - b);
  };
  const [r0, r1] = [pente(aw, 1), pente(bw, -1)];
  const s = p * (r1 - r0) + r0;
  const u = (aw * (Math.cosh(r0) * Math.tanh(s) - Math.sinh(r0))) / (r2 * d);
  return [melanger(ax, bx, u), melanger(ay, by, u), (aw * Math.cosh(r0)) / Math.cosh(s)];
}

/* Partie de l'écran que le texte laisse libre. */
function zone(cote) {
  if (petit) return { x: 16, y: hauteur * 0.15, l: largeur - 32, h: hauteur * 0.4 };
  const marge = largeur * 0.05;
  const texte = Math.min(largeur * 0.36, 560);
  const [y, h] = [hauteur * 0.17, hauteur * 0.7];
  if (cote === "centre") return { x: marge, y, l: largeur - 2 * marge, h };
  return { x: cote === "gauche" ? marge + texte : marge, y, l: largeur - 2 * marge - texte, h };
}

/* Caméra qui place une région (centre et étendue en degrés) dans la zone libre. */
function cadrer2(lon, lat, etendue, z) {
  const [x, y] = monde(lon, lat);
  const k = Math.min(z.l, z.h * 1.3) / (etendue * rad); // pixels par unité de carte
  return [x - (z.x + z.l / 2 - largeur / 2) / k, y - (z.y + z.h / 2 - hauteur / 2) / k, largeur / k];
}

const ecran = ([cx, cy, cl], x, y) => {
  const k = largeur / cl;
  return [(x - cx) * k + largeur / 2, (y - cy) * k + hauteur / 2];
};

/* --- Points : des positions à l'écran, ou des lieux que la caméra suit --- */
function grille(z, vif) {
  const { distances } = RECIT;
  const pas = Math.sqrt((z.l * z.h) / distances.length) * 0.97;
  const lignes = Math.floor(z.h / pas);
  return distances.map((km, i) => ({
    x: z.x + (Math.floor(i / lignes) + 0.5) * pas, y: z.y + ((i % lignes) + 0.5) * pas,
    r: pas * 0.3, c: vif(km) ? VIF : GRIS, a: 1,
  }));
}

/* Points empilés en colonnes : la hauteur se lit comme un histogramme. */
function empiler(z, colonnes, couleur) {
  const l = z.l / colonnes.length;
  const maximum = Math.max(...colonnes);
  let parRang = 1; // points par ligne : le plus petit nombre qui tienne en hauteur
  while ((Math.ceil(maximum / parRang) * l * 0.86) / parRang > z.h) parRang += 1;
  const pas = (l * 0.86) / parRang;
  return colonnes.flatMap((n, c) => Array.from({ length: n }, (_, i) => ({
    x: z.x + c * l + l * 0.07 + ((i % parRang) + 0.5) * pas,
    y: z.y + z.h - (Math.floor(i / parRang) + 0.5) * pas,
    r: Math.min(5, pas * 0.4), c: couleur(c), a: 1, haut: i === n - 1,
  })));
}

const BORNES = [0, 5, 10, 20, 30, 100, 300, 1000, Infinity];
const NOMS_BORNES = ["0–5", "5–10", "10–20", "20–30", "30–100", "100+", "300+", "1,000+"];
const comptes = BORNES.slice(0, -1).map((b, i) => (RECIT?.distances ?? []).filter((d) => d >= b && d < BORNES[i + 1]).length);

function naissances(couleur) {
  const tirer = hasard(7);
  const r = petit ? 1.9 : 2.8;
  return NAISSANCES.personnes.map(([lieu, , branche]) => {
    const [, lat, lon] = NAISSANCES.lieux[lieu];
    // Léger décalage en disque : les naissances d'un même village ne se cachent pas toutes.
    const [angle, d] = [tirer() * 2 * Math.PI, Math.sqrt(tirer()) * r * 3];
    return { lieu: monde(lon, lat), dx: Math.cos(angle) * d, dy: Math.sin(angle) * d, r, a: 0.7, ...couleur(branche) };
  });
}

/* --- Textes du dessin --- */
function texte(mot, x, y, { taille = 14, graisse = 400, aligner = "left", couleur = ENCRE, halo = PAPIER } = {}) {
  ctx.font = `${graisse} ${taille}px Outfit`;
  const l = ctx.measureText(mot).width;
  const gauche = x - { left: 0, center: l / 2, right: l }[aligner];
  const posee = Math.max(8, Math.min(largeur - 8 - l, gauche)); // jamais hors de l'écran
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = halo;
  ctx.strokeText(mot, posee, y);
  ctx.fillStyle = couleur;
  ctx.fillText(mot, posee, y);
  ecrits.add(mot.toLowerCase());
  occupes.push([posee - 6, y - taille - 4, posee + l + 6, y + 8]);
}
const ecrits = new Set();
let occupes = []; // rectangles déjà écrits sur cette image : les villes repères les évitent
const legende = (z, mot) => texte(mot, z.x, z.y - 18, { couleur: "#54584d" });

function axeDistances(z, annote) {
  const l = z.l / comptes.length;
  legende(z, "1 dot = 1 move");
  NOMS_BORNES.forEach((nom, i) => texte(nom, z.x + (i + 0.5) * l, z.y + z.h + 22, { taille: petit ? 10 : 13, aligner: "center" }));
  texte("Distance travelled, in km", z.x + z.l / 2, z.y + z.h + 46, { taille: 13, aligner: "center", couleur: "#54584d" });
  if (annote) texte(nombre(comptes[7]), z.x + z.l - l / 2, z.y + z.h - l * 0.7, { taille: 34, aligner: "center", couleur: `rgb(${VIF})`, graisse: 500 });
}

function axeMois(z, actifs) {
  const l = z.l / 12;
  const sommets = empiler(z, total, () => GRIS).filter((p) => p.haut);
  legende(z, "1 dot = 1 wedding");
  total.forEach((n, i) => {
    const x = z.x + (i + 0.5) * l;
    const actif = actifs.includes(i);
    texte(MOIS[i], x, z.y + z.h + 24, { graisse: actif ? 600 : 400, aligner: "center" });
    if (actif) texte(nombre(n), x, sommets[i].y - 14, { taille: petit ? 22 : 30, aligner: "center", couleur: `rgb(${VIF})`, graisse: 500 });
  });
}

const nommer = (i, camera, couleur) => {
  const [nom, lon, lat] = TERRITOIRES[i];
  const [x, y] = ecran(camera, ...monde(lon, lat));
  texte(nom, x, y, { taille: petit ? 20 : 32, aligner: "center", couleur, graisse: 500 });
};

/* --- Scènes. `vue` : longitude, latitude, étendue en degrés. `trajet` : étapes parcourues. --- */
const nuage = (vif) => ({ points: (z) => grille(z, vif) });
const barres = (vif, annote) => ({
  points: (z) => empiler(z, comptes, (c) => (vif(c) ? VIF : GRIS)), dessus: (z) => axeDistances(z, annote),
});
const mois = (actifs) => ({
  points: (z) => empiler(z, total, (m) => (actifs.includes(m) ? VIF : GRIS)), dessus: (z) => axeMois(z, actifs),
});
const uneBranche = (b, vue) => ({
  vue, points: () => naissances((x) => (x === b ? { c: VIF, a: 0.85 } : { c: GRIS, a: 0.45 })),
  dessus: (z, camera) => nommer(b, camera, ENCRE),
});
const lieu = (i) => { const e = RECIT.etapes[i]; return [e.lon, e.lat]; };
const FRANCE = [2.2, 46.9, 13];

/* Version famille seulement : le village, les grandes villes voisines et la distance jusqu'à l'une d'elles. */
function dessinerVilles(camera, compare) {
  const { precis, lon, lat } = RECIT.etapes[0];
  const [x, y] = ecran(camera, ...monde(lon, lat));
  for (const v of RECIT.villes) {
    if (compare && v.lat < 50.2) continue; // Amiens tomberait sous le texte
    const [u, w] = ecran(camera, ...monde(v.lon, v.lat));
    const vif = compare && v.compare;
    if (vif) {
      ctx.strokeStyle = `rgb(${VIF})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, w);
      ctx.stroke();
      texte(`${v.compare} km`, (x + u) / 2, (y + w) / 2 - 16, { taille: petit ? 24 : 38, graisse: 500, couleur: `rgb(${VIF})` });
    }
    ctx.fillStyle = vif ? `rgb(${VIF})` : "#54584d";
    ctx.beginPath();
    ctx.arc(u, w, vif ? 7 : 4.5, 0, 7);
    ctx.fill();
    texte(v.nom, u, w - 13, { taille: petit ? 13 : 17, graisse: vif ? 600 : 400, aligner: "center", couleur: vif ? ENCRE : "#54584d" });
  }
  etoile(x, y, 20, ROUGE, precis);
  texte(precis, x - 6, y + 36, { taille: petit ? 16 : 22, graisse: 600 });
}

const creerScenes = () => ({
  tous: { ...nuage(() => false), dessus: (z) => legende(z, "1 dot = 1 move") },
  proches: { ...nuage((km) => km < 30), dessus: (z) => legende(z, "In red: less than 30 km") },
  distances: barres((c) => c < 4),
  lointains: barres((c) => c === 7, true),
  portrait: { portrait: true, vue: [...lieu(0), 9], trajet: 0, sansCarte: true },
  voyage0: RECIT.villes ? { vue: [2.65, 50.48, 1.7], trajet: 0, dessus: (z, camera) => dessinerVilles(camera) } : { vue: [...lieu(0), 9], trajet: 0 },
  mine: { photo: document.querySelector('[data-photo="mine"]') && "mine", vue: [...lieu(0), 5], trajet: 0 },
  depart: { vue: [1.6, 50, 4.6], trajet: 1, roule: [0, 1] },
  ocean: { vue: [-37, 46, petit ? 92 : 88], trajet: 2, roule: [1, 2] },
  newyork: { photo: "newyork", vue: [...lieu(2), 30], trajet: 2 },
  rail: { vue: [-84.5, 39.5, 27], trajet: 3, roule: [2, 3] },
  voyage1: { photo: "minekansas", vue: [...lieu(3), 20], trajet: 3 },
  deuil: { vue: [...lieu(3), 46], trajet: 3 },
  voyage1b: RECIT.villes ? { vue: petit ? [2.78, 50.27, 1] : [2.78, 50.46, 0.75], trajet: 3, sansTrace: true, dessus: (z, camera) => dessinerVilles(camera, true) } : { photo: "kansas", vue: [...lieu(3), 11], trajet: 3 },
  voyage2: { vue: [-91.5, 37.8, 14], trajet: 4, roule: [3, 4] },
  fratrie: { vue: [-91, 38, 46], trajet: 4, fratrie: true },
  voyage3: { vue: petit ? [-44, 44, 118] : [-42, 47, 104], trajet: 7, roule: [4, 6] },
  paris: { photo: "paris", vue: [...lieu(7), 5], trajet: 7 },
  ble: { photo: "ble", vue: FRANCE },
  naissances: { vue: FRANCE, points: () => naissances(() => ({ c: [84, 88, 77], a: 0.65 })), dessus: (z) => legende(z, "1 dot = 1 birth") },
  b0: uneBranche(0, [2.3, 50.45, 4.6]),
  b1: uneBranche(1, [2.2, 48.75, 5]),
  b2: uneBranche(2, [5, 47.4, 8.5]),
  b3: uneBranche(3, [-0.9, 49.1, 4.2]),
  branches: {
    vue: FRANCE, points: () => naissances((b) => (b < 0 ? { c: GRIS, a: 0.3 } : { c: COULEURS[b], a: 0.8 })),
    dessus: (z, camera) => COULEURS.forEach((c, i) => nommer(i, camera, `rgb(${c})`)),
  },
  bougies: { photo: "bougies" },
  mois: mois([]), creux: mois([2, 11]), pics: mois([1, 10]),
  ...window.SCENES?.({ petit, dessinerLieux, routes, zone, taille: [largeur, hauteur], tracer: (camera, points) => points.map(([lon, lat]) => ecran(camera, ...monde(lon, lat))), ctx }), // chapitres de la version famille
});

/* Calcule d'avance ce que chaque étape montre ; à refaire si l'écran change de taille. */
function preparerEtapes() {
  const scenes = creerScenes();
  const tirer = hasard(3);
  etapes = [...document.querySelectorAll(".etape")].map((element) => {
    const scene = scenes[element.dataset.scene];
    const cote = ["gauche", "droite"].find((c) => element.classList.contains(c)) ?? "centre";
    const z = zone(cote);
    const boite = element.getBoundingClientRect();
    return {
      ...scene, element, cote, z, centre: boite.top + scrollY + boite.height / 2,
      carte: scene.vue && !scene.sansCarte ? 1 : 0, voyage: scene.trajet === undefined ? 0 : 1, // la frise des années ne suit que le trajet principal
      traces: scene.traces ?? (scene.trajet === undefined || scene.sansTrace ? [] : [{ route: "principal", jusqua: scene.trajet, roule: scene.roule }]),
      camera: scene.vue && cadrer2(...scene.vue, z), points: scene.points?.(z) ?? null,
    };
  });
  // Une étape sans carte ni points garde ceux de sa voisine : rien ne saute, tout s'efface.
  const n = Math.max(...etapes.map((e) => e.points?.length ?? 0));
  const completer = (liste, cle) => liste.forEach((e, i) => { e[cle] ??= liste[i - 1]?.[cle]; });
  completer(etapes, "camera");
  completer([...etapes].reverse(), "camera");
  const depart = etapes.find((e) => e.points)?.points ?? [];
  etapes.forEach((e, i) => {
    const propres = e.points;
    const base = propres ?? etapes[i - 1]?.points ?? depart;
    e.points = Array.from({ length: n }, (_, j) => {
      const p = base[j] ?? base[j % base.length];
      return propres && base[j] ? p : { ...p, a: 0 };
    });
  });
  retards = Array.from({ length: n }, () => tirer() * 0.35);
}
let retards = [];

/* --- Dessin d'une image --- */
function dessinerCarte(camera, alpha, zones) {
  const k = largeur / camera[2];
  const densite = toile.width / largeur;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.setTransform(k * densite, 0, 0, k * densite,
    (largeur / 2 - camera[0] * k) * densite, (hauteur / 2 - camera[1] * k) * densite);
  ctx.fillStyle = PAPIER;
  ctx.fill(terresFines, "evenodd");
  // Les côtes détaillées s'arrêtent à 38° N : sur un écran haut, on complète le sud avec les côtes simplifiées.
  const auSud = camera[0] > -0.3 && camera[1] + (camera[2] * hauteur) / largeur / 2 > monde(0, 38.05)[1];
  if (camera[2] > 0.5 || auSud) { // de près, on ne voit que l'Europe ou que l'Amérique
    ctx.clip(horsEurope, "evenodd");
    ctx.fill(terresLarges, "evenodd");
  } else if (camera[0] < -0.3) ctx.fill(terresLarges, "evenodd");
  ctx.restore();
  if (frontieres) dessinerFrontieres(camera, alpha, zones);
}

/* Le trait garde la même épaisseur à toutes les échelles ; les départements n'apparaissent que de près. */
function dessinerFrontieres(camera, alpha, zones) {
  const k = largeur / camera[2];
  const densite = toile.width / largeur;
  const degres = camera[2] / rad;
  const amerique = camera[0] < -0.9;
  const trait = (chemin, epaisseur, couleur, force) => {
    if (force < 0.02) return;
    ctx.globalAlpha = alpha * force;
    ctx.lineWidth = epaisseur / k;
    ctx.strokeStyle = couleur;
    ctx.stroke(chemin);
  };
  ctx.save();
  ctx.setTransform(k * densite, 0, 0, k * densite, (largeur / 2 - camera[0] * k) * densite, (hauteur / 2 - camera[1] * k) * densite);
  ctx.lineJoin = "round";
  ctx.clip(amerique ? terresLarges : terresFines, "evenodd"); // pas de frontière en pleine mer
  for (const [{ numero }, force] of zones) {
    ctx.globalAlpha = alpha * force * 0.2;
    ctx.fillStyle = ROUGE;
    ctx.fill(frontieres.zones[numero], "evenodd");
  }
  if (amerique) trait(frontieres.etats, 1, "#a3a898", borner((90 - degres) / 25));
  else {
    trait(frontieres.departements, 0.9, "#b4b9a9", borner((13 - degres) / 4));
    trait(frontieres.pays, 1.6, "#84897b", borner((80 - degres) / 25));
  }
  ctx.restore();
}

/* Repères : [nom, longitude, latitude, largeur de carte maximale en degrés, minimale, genre].
   Les premiers de la liste sont prioritaires ; un nom qui en toucherait un autre n'est pas écrit. */
const REPERES = [
  ["France", 2.6, 46.7, 60, 9, "pays"], ["Spain", -3.6, 40.2, 60, 5, "pays"], ["Portugal", -8.1, 40.4, 30, 5, "pays"],
  ["England", -1.4, 52.4, 60, 8, "pays"], ["Belgium", 4.7, 50.65, 26, 2.5, "pays"], ["Germany", 9.6, 50.6, 50, 3, "pays"],
  ["Switzerland", 7.9, 46.85, 30, 3, "pays"], ["Italy", 9.6, 45, 40, 8, "pays"], ["United States", -101, 42.6, 160, 24, "pays"], ["Canada", -88, 51, 160, 24, "pays"],
  ["Atlantic Ocean", -39, 35, 170, 50, "mer"], ["English Channel", -1.6, 50.15, 20, 3.5, "mer"],
  ["Paris", 2.35, 48.857, 40, 0.7], ["Madrid", -3.7, 40.42, 40, 1], ["London", -0.12, 51.5, 26, 1], ["Brussels", 4.35, 50.85, 14, 1],
  ["Marseille", 5.37, 43.3, 24, 1], ["Lyon", 4.85, 45.76, 24, 1], ["Bordeaux", -0.58, 44.84, 26, 1], ["Toulouse", 1.44, 43.6, 18, 1],
  ["Strasbourg", 7.75, 48.58, 18, 0.7], ["Nantes", -1.55, 47.22, 18, 1], ["Lille", 3.06, 50.63, 18, 0.7], ["Rennes", -1.68, 48.11, 14, 1],
  ["Rouen", 1.1, 49.44, 11, 0.7], ["Reims", 4.03, 49.26, 11, 0.7], ["Dijon", 5.04, 47.32, 14, 1], ["Nancy", 6.18, 48.69, 11, 0.7],
  ["Besançon", 6.02, 47.24, 9, 0.5], ["Caen", -0.37, 49.18, 11, 0.7], ["Amiens", 2.3, 49.89, 9, 1.9], ["Calais", 1.86, 50.95, 9, 1.9], ["Orléans", 1.9, 47.9, 9, 0.7],
  ["Le Mans", 0.2, 48, 9, 0.7], ["Tours", 0.69, 47.39, 9, 0.7], ["Troyes", 4.08, 48.3, 9, 0.7], ["Belfort", 6.86, 47.64, 6, 0.4], ["Mulhouse", 7.34, 47.75, 5, 0.4],
  ["Saint-Lô", -1.09, 49.12, 7, 0.4], ["Cherbourg", -1.62, 49.64, 8, 0.4], ["Bayeux", -0.7, 49.28, 4, 0.4], ["Salamanca", -5.66, 40.97, 14, 1], ["Seville", -5.98, 37.39, 16, 1], ["Lisbon", -9.14, 38.72, 20, 1],
  ["New York", -74, 40.7, 130, 1], ["Chicago", -87.65, 41.88, 100, 1], ["St. Louis", -90.2, 38.63, 40, 1], ["Kansas City", -94.58, 39.1, 30, 1],
  ["Washington", -77.04, 38.9, 40, 1], ["Detroit", -83.05, 42.33, 32, 1], ["Denver", -104.99, 39.74, 60, 1], ["Dallas", -96.8, 32.78, 60, 1], ["Los Angeles", -118.24, 34.05, 90, 1],
];
const croise = ([a, b, c, d]) => occupes.some(([e, f, g, h]) => a < g && c > e && b < h && d > f);

function dessinerReperes(camera, alpha) {
  const degres = camera[2] / rad;
  for (const [nom, lon, lat, large, serre, genre] of REPERES) {
    const force = Math.min(borner((large - degres) / (large * 0.15)), borner((degres - serre) / (serre * 0.15)));
    if (force < 0.05 || ecrits.has(nom.toLowerCase())) continue; // déjà nommé par le trajet
    const [x, y] = ecran(camera, ...monde(lon, lat));
    if (x < 30 || y < 90 || x > largeur - 30 || y > hauteur - 20) continue;
    const taille = petit ? 12 : genre ? 16 : 14;
    const mot = genre === "pays" ? nom.toUpperCase() : nom;
    ctx.font = `${genre ? 300 : 400} ${taille}px Outfit`;
    const l = ctx.measureText(mot).width / 2 + 6;
    const bas = genre ? y + 5 : y - 9;
    if (croise([x - l, bas - taille - 2, x + l, genre ? bas + 6 : y + 6])) continue;
    ctx.globalAlpha = alpha * force;
    if (!genre) {
      ctx.fillStyle = "#54584d";
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 7);
      ctx.fill();
    }
    texte(mot, x, bas, { taille, graisse: genre ? 300 : 400, aligner: "center", couleur: genre === "mer" ? "#1f4552" : "#54584d", halo: genre === "mer" ? "transparent" : PAPIER });
  }
}

/* Étoiles dessinées à la main : la grande pour le lieu dont on parle, les deux petites pour les autres.
   Le nom du lieu choisit la petite étoile, donc elle ne change pas d'une image à l'autre. */
const [GRANDE, ...PETITES] = ["grande", "petite-1", "petite-2"].map((nom) => {
  const dessin = new Image();
  dessin.onload = () => relancer();
  dessin.src = `images/etoiles/${nom}.webp`;
  return dessin;
});
function etoile(x, y, r, couleur = ROUGE, nom = "") {
  const dessin = r >= 16 ? GRANDE : PETITES[[...nom].reduce((s, c) => s + c.charCodeAt(0), 0) % 2];
  if (r < 0.5 || !dessin.naturalWidth) return;
  const cote = r * 2.7;
  ctx.drawImage(dessin, x - cote / 2, y - cote / 2, cote, cote);
}


const ROUGE = "#e30e0f"; // le rouge des dessins

/* --- Trajets : un pointillé qui se trace, de ville en ville --- */
/* Mesure une ligne brisée pour avancer à vitesse constante : sa longueur, et le tracé d'une distance à une autre. */
function mesurerLigne(points) {
  const cumul = [0];
  for (let i = 1; i < points.length; i++) cumul.push(cumul[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const longueur = cumul.at(-1);
  const a = (d) => {
    let i = 1;
    while (i < points.length - 1 && cumul[i] < d) i++;
    const t = borner((d - cumul[i - 1]) / (cumul[i] - cumul[i - 1] || 1));
    return [melanger(points[i - 1][0], points[i][0], t), melanger(points[i - 1][1], points[i][1], t)];
  };
  const jusqua = (d) => {
    const trace = new Path2D();
    points.forEach(([x, y], i) => { if (!i) trace.moveTo(x, y); else if (cumul[i] < d) trace.lineTo(x, y); });
    trace.lineTo(...a(d));
    return trace;
  };
  return { longueur, cumul, a, jusqua };
}

/* Points à l'écran d'une étape. Avec `via`, une courbe souple (Catmull-Rom) passe par chaque ville ; sinon, un arc.
   `rangs` retient où tombent les villes dans la liste, pour écrire leur nom quand le tracé les atteint. */
const PAS = 14;
function ligneVers(route, lieux, i, camera) {
  const [de, a] = [lieux[i - 1], lieux[i]];
  const via = (route[i].via ?? []).map((v) => ({ ...v, ou: ecran(camera, ...monde(v.lon, v.lat)) }));
  if (!via.length) {
    const c = [(de[0] + a[0]) / 2, (de[1] + a[1]) / 2 + (route[i].pli ?? -0.12) * Math.abs(a[0] - de[0])];
    return { via, rangs: [], points: Array.from({ length: 49 }, (_, k) => [0, 1].map((x) => melanger(melanger(de[x], c[x], k / 48), melanger(c[x], a[x], k / 48), k / 48))) };
  }
  const etapesLigne = [de, ...via.map((v) => v.ou), a];
  const points = [de];
  for (let n = 1; n < etapesLigne.length; n++) {
    const [p0, p1, p2, p3] = [etapesLigne[n - 2] ?? etapesLigne[n - 1], etapesLigne[n - 1], etapesLigne[n], etapesLigne[n + 1] ?? etapesLigne[n]];
    for (let k = 1; k <= PAS; k++) {
      const t = k / PAS;
      points.push([0, 1].map((x) => {
        const [u, v] = [(p2[x] - p0[x]) * 0.3, (p3[x] - p1[x]) * 0.3]; // tangentes courtes : la courbe ne fait pas de boucle
        return (2 * t ** 3 - 3 * t ** 2 + 1) * p1[x] + (t ** 3 - 2 * t ** 2 + t) * u + (3 * t ** 2 - 2 * t ** 3) * p2[x] + (t ** 3 - t ** 2) * v;
      }));
    }
  }
  return { via, rangs: via.map((_, n) => (n + 1) * PAS), points };
}

const routes = { principal: RECIT?.etapes ?? [], ...RECIT?.routes };
let texteADroite = false; // la mention « trajet probable » se met de l'autre côté du texte
const repos = {}; // moment où chaque tracé a fini d'avancer avec le défilement

/* `roule` : [départ, arrivée], la portion dont parle le texte. Elle se retrace en boucle pendant la lecture. */
function dessinerTrajet(nom, camera, jusqua, alpha, fratrie, roule, temps, voie) {
  const route = routes[nom];
  const lieux = route.map((e) => ecran(camera, ...monde(e.lon, e.lat)));
  const enMarche = jusqua % 1 > 0.0005 && jusqua < route.length;
  if (enMarche) repos[nom] = temps;
  // Un tour : le tracé complet reste affiché, s'efface, puis avance de nouveau.
  let avance = null;
  let vif = 1;
  if (roule && !enMarche && !calme.matches) {
    const [de, a] = roule;
    const duree = 5200 * (a - de) ** 0.6;
    const t = Math.max(0, temps - (repos[nom] ?? 0)) % (3200 + duree); // jamais négatif : au redimensionnement, temps repart de 0
    if (t > 2800) { avance = de + adoucir((t - 3200) / duree) * (a - de); vif = t < 3200 ? 1 - (t - 2800) / 400 : 1; }
    if (t > 2800 && t < 3200) avance = null;
  }
  const relais = [];
  let probable = false;
  let tete = null;
  for (let i = 1; i < lieux.length; i++) {
    const part = borner(jusqua - i + 1);
    if (!part) break;
    const { points, via, rangs } = ligneVers(route, lieux, i, camera);
    const ligne = mesurerLigne(points);
    const actif = part < 1 ? 1 : voie(i); // le trajet dont on parle ; les précédents ne laissent qu'une trace
    const trace = avance === null || !actif ? part : borner(avance - i + 1);
    ctx.lineCap = "round";
    ctx.setLineDash([0.1, 6]); // des points ronds : tout l'itinéraire, discret
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = actif > 0.01 ? "#9aa090" : ENCRE;
    ctx.globalAlpha = alpha * (actif > 0.01 ? 1 : 0.6);
    ctx.stroke(ligne.jusqua(ligne.longueur * part));
    if (actif > 0.01 && trace > 0) {
      ctx.setLineDash([petit ? 7 : 10, petit ? 7 : 9]);
      ctx.lineWidth = petit ? 3 : 4;
      ctx.strokeStyle = ROUGE;
      ctx.globalAlpha = alpha * actif * vif;
      ctx.stroke(ligne.jusqua(ligne.longueur * trace));
      if (trace < 1) tete = ligne.a(ligne.longueur * trace);
      if (route[i].probable) probable = true;
      via.forEach((v, n) => { if (v.nom) relais.push([v, borner((ligne.longueur * trace - ligne.cumul[rangs[n]]) / 24) * actif * vif]); });
    }
    ctx.setLineDash([]);
    ctx.lineCap = "butt";
  }
  lieux.forEach(([x, y], i) => {
    const etape = route[i];
    const visible = borner((jusqua - i + 0.12) / 0.12);
    if (!visible || etape.muet) return;
    ctx.globalAlpha = alpha;
    etoile(x, y, (Math.round(jusqua) === i ? 20 : 13) * visible, ROUGE, etape.lieu);
    ctx.globalAlpha = alpha * visible;
    const cadre = x > 0 && x < largeur; // hors de l'écran, un nom collé au bord désignerait un mauvais endroit
    const detail = nom === "principal" && i === 0 && RECIT.villes && camera[2] < 0.09; // de près, dessinerVilles nomme le village
    const ancien = i > 0 && jusqua - i > 1.3; // seules les étapes récentes gardent leur nom
    const efface = fratrie > 0.3 && !RECIT.fratrie.some((f) => f.lieu === etape.lieu);
    if (cadre && !detail && !ancien && !efface) {
      texte(etape.lieu.toUpperCase(), x, y + (etape.cote === "haut" ? -28 : 40), { taille: petit ? 12 : 14, graisse: 600, aligner: "center" });
    }
  });
  // Les villes traversées : un point, et leur nom s'il ne touche rien.
  for (const [{ nom: ville, ou: [x, y] }, force] of relais) {
    if (force < 0.02 || x < 0 || x > largeur) continue;
    ctx.globalAlpha = alpha * force;
    ctx.beginPath();
    ctx.arc(x, y, petit ? 3.5 : 5, 0, 7);
    ctx.fillStyle = PAPIER;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ROUGE;
    ctx.stroke();
    const taille = petit ? 12 : 14;
    ctx.font = `500 ${taille}px Outfit`;
    const l = ctx.measureText(ville).width;
    const libre = [[x, y - 12, "center", x - l / 2], [x + 11, y + 5, "left", x + 11], [x, y + 24, "center", x - l / 2], [x - 11, y + 5, "right", x - 11 - l]]
      .find(([, v, , g]) => !croise([g - 4, v - taille, g + l + 4, v + 4]));
    if (libre) texte(ville, libre[0], libre[1], { taille, graisse: 500, aligner: libre[2] });
    ecrits.add(ville.toLowerCase());
  }
  if (tete) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(...tete, petit ? 6 : 8, 0, 7);
    ctx.fillStyle = ROUGE;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PAPIER;
    ctx.stroke();
  }
  if (probable && !petit) {
    ctx.globalAlpha = alpha * 0.9;
    texte("Likely route, on the lines of the time", texteADroite ? 24 : largeur - 24, hauteur - 24, { taille: 13, aligner: texteADroite ? "left" : "right", couleur: "#54584d" });
  }
}

/* Quelques noms de lieux autour d'une scène vue de près. */
function dessinerLieux(camera, liste) {
  for (const { nom, lat, lon, fort, haut } of liste) {
    const [x, y] = ecran(camera, ...monde(lon, lat));
    if (x < 10 || x > largeur - 10) continue;
    if (fort) etoile(x, y, 18, ROUGE, nom);
    else {
      ctx.fillStyle = "#54584d";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, 7);
      ctx.fill();
    }
    texte(nom, x, y + (fort && !haut ? 36 : fort ? -24 : -13), { taille: fort ? (petit ? 15 : 20) : (petit ? 13 : 16), graisse: fort ? 600 : 400, aligner: "center", couleur: fort ? ENCRE : "#54584d" });
  }
}

/* Les frères et sœurs : une ligne par personne, en éventail quand plusieurs finissent au même endroit. */
function dessinerFratrie(camera, part, alpha) {
  const [ax, ay] = ecran(camera, ...monde(RECIT.etapes[0].lon, RECIT.etapes[0].lat));
  const tous = RECIT.fratrie.reduce((somme, f) => somme + f.nombre, 0);
  const rouge = `rgb(${VIF})`;
  let rang = 0;
  for (const { lieu: nom, lat, lon, nombre: combien, cote } of RECIT.fratrie) {
    const [bx, by] = ecran(camera, ...monde(lon, lat));
    let arrivee = 0;
    for (let k = 0; k < combien; k++, rang++) {
      const q = adoucir(part * 1.8 - (rang / tous) * 0.8); // elles partent l'une après l'autre
      arrivee = Math.max(arrivee, q);
      if (!q) continue;
      const pli = -0.27 - k * 0.05;
      const [cx, cy] = [(ax + bx) / 2, (ay + by) / 2 + pli * Math.abs(bx - ax)];
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rouge;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      const [ux, uy, vx, vy] = [melanger(ax, cx, q), melanger(ay, cy, q), melanger(cx, bx, q), melanger(cy, by, q)];
      ctx.quadraticCurveTo(ux, uy, melanger(ux, vx, q), melanger(uy, vy, q));
      ctx.stroke();
    }
    ctx.globalAlpha = alpha * borner(arrivee * 5 - 4);
    etoile(bx, by, 13, rouge, nom);
    const connu = RECIT.etapes.some((e) => e.lieu === nom); // déjà nommé par le trajet principal
    // Le nom se place sous l'étoile, ou à sa gauche si un autre État est juste en dessous.
    const [x, y, aligner] = cote === "gauche" ? [bx - 20, by + 4, "right"] : [bx, by + 40, "center"];
    if (!connu) texte(nom.toUpperCase(), x, y, { taille: petit ? 12 : 14, graisse: 600, aligner });
    texte(String(combien), x, cote === "gauche" ? y - 18 : y + 26, { taille: petit ? 20 : 26, graisse: 500, aligner, couleur: rouge });
  }
}

function dessinerPoints(a, b, p, camera) {
  for (let i = 0; i < a.points.length; i++) {
    const [u, v] = [a.points[i], b.points[i]];
    if (!u.a && !v.a) continue;
    const q = adoucir((p - retards[i]) / 0.65); // départs décalés : le nuage s'étire au lieu de glisser d'un bloc
    const alpha = melanger(u.a, v.a, q);
    if (alpha < 0.01) continue;
    const place = (m) => {
      if (!m.lieu) return [m.x, m.y];
      const [x, y] = ecran(camera, ...m.lieu);
      return [x + m.dx, y + m.dy];
    };
    const [[ux, uy], [vx, vy]] = [place(u), place(v)];
    const [x, y] = [melanger(ux, vx, q), melanger(uy, vy, q)];
    if (x < -9 || y < -9 || x > largeur + 9 || y > hauteur + 9) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgb(${u.c.map((c, k) => Math.round(melanger(c, v.c[k], q)))})`;
    ctx.beginPath();
    ctx.arc(x, y, melanger(u.r, v.r, q), 0, 7);
    ctx.fill();
  }
}

/* --- Portrait : chaque ligne gravée est d'autant plus épaisse que la photo est sombre.
   La gravure est dessinée une seule fois, en bandes que l'on déplace ensuite (bien moins
   coûteux que redessiner les tracés). Des vagues légères, elles, sont redessinées en direct. --- */
const GRAVURE = { l: 230, h: 270, parBande: 9 };
let bandes = [];
let vagues = [];
function preparerPortrait() {
  const dessin = $("dessin");
  const pas = GRAVURE.h / PORTRAIT.length;
  const feuille = (y, h, classe) => svg("svg", {
    viewBox: `0 ${y} ${GRAVURE.l} ${h}`, class: classe,
    style: `top:${(y / GRAVURE.h) * 100}%;height:${(h / GRAVURE.h) * 100}%`,
  }, dessin);
  for (let n = 0; n < PORTRAIT.length; n += GRAVURE.parBande) {
    const bande = feuille(n * pas, GRAVURE.parBande * pas, "bande");
    PORTRAIT.slice(n, n + GRAVURE.parBande).forEach((ligne, k) => {
      const i = n + k;
      let trace = "";
      // Les suites de tons non nuls deviennent des fuseaux : bord haut à l'aller, bord bas au retour.
      for (const suite of ligne.matchAll(/[^0]+/g)) {
        let haut = "";
        let bas = "";
        [...suite[0]].forEach((c, j) => {
          const x = suite.index + j;
          const y = (i + 0.5) * pas + Math.sin(x * 0.055 + i * 0.25) * 0.4;
          const e = (parseInt(c, 36) / 35) * pas * 0.54;
          haut += `${j ? "L" : "M"}${x} ${(y - e).toFixed(2)}`;
          bas = `L${x} ${(y + e).toFixed(2)}${bas}`;
        });
        trace += `${haut}${bas}Z`;
      }
      svg("path", { d: trace }, bande);
    });
    bandes.push(bande);
  }
  const mer = feuille(0, GRAVURE.h, "houle");
  vagues = Array.from({ length: 30 }, () => svg("path", {}, mer));
}

function dessinerPortrait(forme, alpha, temps) {
  const dessin = $("dessin");
  // Dès les étapes voisines, la gravure est affichée à peine visible : le navigateur la prépare
  // pendant la lecture, et non au moment où elle doit apparaître.
  const proche = Math.abs(position - etapes.findIndex((e) => e.portrait)) < 2.5;
  dessin.style.opacity = Math.max(alpha, 0.002);
  dessin.style.visibility = proche ? "visible" : "hidden";
  if (alpha <= 0.01) return;
  bandes.forEach((bande, i) => {
    const p = adoucir(forme * 2 - i / bandes.length); // le visage se compose de haut en bas
    bande.style.opacity = p;
    bande.style.transform = `translateX(${(Math.sin(i * 0.9) * (1 - p) * 34).toFixed(2)}%)`;
  });
  vagues.forEach((vague, i) => {
    const part = i / (vagues.length - 1);
    const calmee = adoucir(forme * 2 - part);
    // Partout au début ; à la fin, la houle ne reste qu'au pied du buste.
    const pied = adoucir((part - 0.8) / 0.2);
    vague.style.opacity = Math.max(1 - calmee, pied);
    if (calmee === 1 && !pied) return;
    const ampleur = melanger(6, 1.6 + pied, calmee);
    let d = "";
    for (let x = 0; x <= GRAVURE.l; x += 5) {
      const y = part * GRAVURE.h + Math.sin(x * 0.06 + i * 0.7 + temps / 800) * ampleur;
      d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`;
    }
    vague.setAttribute("d", d);
  });
}

/* --- Assemblage --- */
const photos = [...document.querySelectorAll(".photo")];
function peindre(temps) {
  const i = Math.min(etapes.length - 2, Math.max(0, Math.floor(position)));
  const [a, b] = [etapes[i], etapes[i + 1]];
  const p = adoucir(position - i);
  texteADroite = (p < 0.5 ? a : b).cote === "droite";
  const camera = voyager(a.camera, b.camera, p);
  const carte = melanger(a.carte, b.carte, p);

  ctx.setTransform(toile.width / largeur, 0, 0, toile.width / largeur, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, largeur, hauteur);
  const zoom = Math.log(2.2 / camera[2]);
  const ocean = document.querySelector(".ocean");
  ocean.style.opacity = carte;
  ocean.style.transform = `translate(${(-camera[0] * 6).toFixed(2)}%, 0) scale(${(1.25 + zoom * 0.14).toFixed(4)})`;
  occupes = [];
  ecrits.clear();
  if (carte > 0.01) dessinerCarte(camera, carte, [...(a.zones ?? []).map((zo) => [zo, 1 - p]), ...(b.zones ?? []).map((zo) => [zo, p])]);
  voile(a, b, p);
  const fratrie = (a.fratrie ? 1 - p : 0) + (b.fratrie ? p : 0);
  // Trajets des deux étapes voisines : communs aux deux, ils avancent ; sinon, ils se fondent.
  for (const nom of new Set([...a.traces, ...b.traces].map((t) => t.route))) {
    const [ta, tb] = [a, b].map((e) => e.traces.find((t) => t.route === nom));
    const jusqua = ta && tb ? melanger(ta.jusqua, tb.jusqua, p) : ta ? ta.jusqua : melanger(tb.depuis ?? tb.jusqua, tb.jusqua, p);
    const force = (ta && tb ? 1 : ta ? borner(1 - p * 2) : borner(p * 3)) * carte;
    const dans = (t, rang) => (t?.roule && rang > t.roule[0] && rang <= t.roule[1] ? 1 : 0);
    const voie = (rang) => dans(ta, rang) * (1 - p) + dans(tb, rang) * p;
    if (force > 0.01) dessinerTrajet(nom, camera, jusqua, force, fratrie, position === i ? ta?.roule : position === i + 1 ? tb?.roule : null, temps, voie);
  }
  if (fratrie > 0.01 && RECIT.fratrie?.length) dessinerFratrie(camera, b.fratrie ? p : 1, borner(fratrie * 2) * carte);
  dessinerPoints(a, b, p, camera);
  for (const [e, alpha] of [[a, 1 - p * 3], [b, p * 3 - 2]]) {
    ctx.globalAlpha = borner(alpha);
    if (alpha <= 0) continue;
    e.dessus?.(e.z, camera);
    for (const { nom, lon, lat } of e.zones ?? []) {
      const [x, y] = ecran(camera, ...monde(lon, lat));
      ctx.globalAlpha = borner(alpha);
      texte(nom, x, y, { taille: petit ? 14 : 19, graisse: 500, aligner: "center", couleur: ROUGE });
    }
  }
  if (carte > 0.01) dessinerReperes(camera, carte);
  ctx.globalAlpha = 1;

  const portrait = (a.portrait ? 1 - p : 0) + (b.portrait ? p : 0);
  dessinerPortrait(calme.matches ? 1 : adoucir(portrait * 1.15), borner(portrait * 2.5), calme.matches ? 0 : temps);
  for (const f of photos) {
    // Iris : la photo s'ouvre depuis le centre de la zone libre.
    const w = (a.photo === f.dataset.photo ? 1 - p : 0) + (b.photo === f.dataset.photo ? p : 0);
    f.style.visibility = w > 0.002 ? "visible" : "hidden";
    if (w <= 0.002) continue;
    const { z } = a.photo === f.dataset.photo ? a : b;
    f.style.clipPath = `circle(${(w * 150).toFixed(2)}% at ${(z.x + z.l / 2).toFixed(0)}px ${(z.y + z.h / 2).toFixed(0)}px)`;
    f.style.setProperty("--zoom", (1.14 - 0.1 * w).toFixed(4));
  }
  afficherAnnees(a, b, p);
  return portrait > 0.01 || (carte > 0.01 && [...a.traces, ...b.traces].some((t) => t.roule));
}

/* Le voile de papier passe du côté du texte. */
function voile(a, b, p) {
  if (petit) return;
  for (const cote of ["gauche", "droite"]) {
    const force = (e) => (e.cote === cote && e.carte && !e.photo ? 1 : 0);
    document.querySelector(".voile").style.setProperty(`--${cote}`, melanger(force(a), force(b), p).toFixed(3));
  }
}

/* --- Frise des années, en haut du voyage --- */
function preparerAnnees() {
  const frise = document.querySelector(".annees");
  frise.replaceChildren();
  let rang = -1;
  for (const e of etapes) {
    if (e.element.dataset.an) {
      frise.append(Object.assign(document.createElement("li"), { textContent: e.element.dataset.an }));
      rang += 1;
    }
    e.annee = Math.max(0, rang);
  }
  frise.places = [...frise.children].map((li) => li.offsetLeft);
}

function afficherAnnees(a, b, p) {
  const frise = document.querySelector(".annees");
  const montre = (e) => (e.voyage && e.carte && !e.photo ? 1 : 0);
  const alpha = melanger(montre(a), montre(b), p);
  frise.style.opacity = alpha;
  if (!alpha) return;
  frise.style.transform = `translateX(${-melanger(frise.places[a.annee], frise.places[b.annee], p)}px)`;
  const active = p < 0.5 ? a.annee : b.annee;
  [...frise.children].forEach((li, i) => li.classList.toggle("active", i === active));
}

/* --- Défilement --- */
function lirePosition() {
  const y = scrollY + innerHeight / 2;
  let i = etapes.findIndex((e, k) => k === etapes.length - 1 || etapes[k + 1].centre > y);
  i = Math.min(i, etapes.length - 2);
  const part = (y - etapes[i].centre) / (etapes[i + 1].centre - etapes[i].centre);
  // Un palier autour de chaque texte laisse le temps de lire avant que la scène ne reparte.
  visee = i + borner((part - 0.22) / 0.56);
  if (calme.matches) visee = Math.round(visee);
  relancer();
}

function relancer() {
  if (image) return;
  precedent = performance.now();
  image = requestAnimationFrame(avancer);
}

function avancer(maintenant) {
  const ecoule = Math.min(100, maintenant - precedent);
  precedent = maintenant;
  // Grand saut (lien vers un chapitre) : on ne traverse pas toutes les scènes intermédiaires.
  const retard = visee - position;
  if (Math.abs(retard) > 1.2) position = visee - Math.sign(retard) * 1.2;
  // Rattrapage exponentiel : le mouvement garde un peu d'inertie après la molette.
  position += calme.matches ? visee - position : (visee - position) * (1 - Math.exp(-ecoule / 130));
  if (Math.abs(visee - position) < 0.0005) position = visee;
  const vivant = peindre(maintenant);
  const aVoir = document.querySelector(".recit").getBoundingClientRect();
  const encore = position !== visee || (vivant && !calme.matches && aVoir.bottom > 0 && aVoir.top < innerHeight);
  image = encore ? requestAnimationFrame(avancer) : null;
}

function mesurer() {
  const densite = Math.min(2, window.devicePixelRatio || 1);
  [largeur, hauteur] = [toile.clientWidth, toile.clientHeight];
  petit = !grandEcran.matches;
  [toile.width, toile.height] = [Math.round(largeur * densite), Math.round(hauteur * densite)];
  preparerEtapes();
  preparerAnnees();
  lirePosition();
  position = visee;
  peindre(0);
}

async function preparer() {
  const { distances } = RECIT;
  const valeurs = {
    total: distances.length,
    mediane: Math.ceil(distances[distances.length >> 1]),
    lointains: distances.filter((d) => d >= 1000).length,
    naissances: NAISSANCES.personnes.length,
    mariages: total.reduce((a, b) => a + b, 0),
    fevrier: total[1],
    mars: total[2],
  };
  for (const e of document.querySelectorAll("[data-n]")) e.textContent = nombre(valeurs[e.dataset.n]);
  await Promise.all(["400 15px Outfit", "600 15px Outfit"].map((f) => document.fonts.load(f)));
  preparerCarte();
  preparerPortrait();
  mesurer();
  addEventListener("scroll", lirePosition, { passive: true });
  let attente;
  const observateur = new ResizeObserver(() => { clearTimeout(attente); attente = setTimeout(mesurer, 120); });
  observateur.observe(toile);
  observateur.observe(document.querySelector(".etapes"));
}

if (FLUX && NAISSANCES && STATS?.saisons && RECIT && PORTRAIT) preparer();
else document.getElementById("chapeau-recit").textContent = "Missing data.";
