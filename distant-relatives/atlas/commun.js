"use strict";

/* Outils et décor partagés par les deux pages. */
const $ = (id) => document.getElementById(id);
const nombre = (n) => n.toLocaleString("en-GB");

function svg(tag, attributs = {}, parent = null, texte) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [cle, valeur] of Object.entries(attributs)) element.setAttribute(cle, valeur);
  if (texte !== undefined) element.textContent = texte;
  if (parent) parent.append(element);
  return element;
}

/* Hasard reproductible : le décor ne change pas d'un chargement à l'autre. */
function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

/* Petit clocher, réutilisé à toutes les tailles avec <use>. */
const DEFINITIONS = `
  <symbol id="clocher" viewBox="0 0 28 32" overflow="visible">
    <path d="M2 32V12.500L6.500 0 11 12.500V20l2-5h12l2.500 6V32z" fill="#11130f"/>
    <path d="M5 16h3v4H5zM15.500 24H18v4h-2.500zM21 24h2.500v4H21z" fill="#f7f9f3"/>
  </symbol>`;

/* Peint le fond de carte dans un <svg> : la mer est une photo, la terre reste en papier. */
function peindrePaysage(racine, { largeur, hauteur, terre, fleuves = "", graticule = "", photo = true }) {
  racine.replaceChildren();
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  svg("defs", {}, racine).innerHTML = DEFINITIONS;
  const plein = { x: 0, y: 0, width: largeur, height: hauteur };
  svg("rect", { class: "mer", ...plein }, racine);
  if (photo) svg("image", { class: "photo-mer", href: "../images/mer.jpg", preserveAspectRatio: "xMidYMid slice", ...plein }, racine);
  svg("path", { class: "graticule", d: graticule }, racine);
  svg("path", { class: "terre", d: terre, "fill-rule": "evenodd" }, racine);
  svg("path", { class: "fleuves", d: fleuves }, racine);
  svg("path", { class: "rivage", d: terre }, racine);
}

/* Passe d'une vue à l'autre comme une caméra. Les deux cartes ont la même projection :
   passer de l'une à l'autre n'est qu'un agrandissement et un glissement, donc le raccord est exact.
   `dessiner` change la vue ; `reperer` donne la projection en cours. */
let zoomEnCours = 0;
async function zoomer(cadre, reperer, dessiner) {
  const jeton = ++zoomEnCours;
  cadre.querySelectorAll(".copie").forEach((c) => c.remove());
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { dessiner(); return true; }
  const avant = reperer();
  const nouvelles = [...cadre.querySelectorAll(":scope > svg")];
  const copie = document.createElement("div");
  copie.className = "copie";
  copie.setAttribute("aria-hidden", "true");
  copie.append(...nouvelles.map((s) => { // les id sont retirés : ils restent uniques dans la page
    const c = s.cloneNode(true);
    c.removeAttribute("id");
    c.innerHTML = c.innerHTML.replace(/(id="|#)d(\d)/g, "$1copie$2");
    return c;
  }));
  dessiner();
  const apres = reperer();
  cadre.append(copie);

  const [[ax, ay], [bx, by]] = [avant(-2, 49), avant(7, 46)];
  const [[cx, cy], [dx, dy]] = [apres(-2, 49), apres(7, 46)];
  const k = Math.hypot(dx - cx, dy - cy) / Math.hypot(bx - ax, by - ay);
  const poser = (element, z, x, y) => { element.style.transform = `translate(${x}px, ${y}px) scale(${z})`; };
  const debut = performance.now();
  return new Promise((fini) => {
    const pas = (maintenant) => {
      if (jeton !== zoomEnCours) { copie.remove(); fini(false); return; }
      const t = Math.min(1, (maintenant - debut) / 1100);
      const p = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      const z = k ** p; // agrandissement régulier à l'œil : exponentiel
      const part = Math.abs(k - 1) < 0.02 ? p : (z - 1) / (k - 1);
      const [tx, ty] = [(cx - k * ax) * part, (cy - k * ay) * part];
      poser(copie, z, tx, ty);
      const w = z / k;
      for (const s of nouvelles) poser(s, w, tx - w * (cx - k * ax), ty - w * (cy - k * ay));
      copie.style.opacity = 1 - Math.min(1, Math.max(0, (p - 0.6) / 0.35));
      if (t < 1) { requestAnimationFrame(pas); return; }
      copie.remove();
      nouvelles.forEach((s) => { s.style.transform = ""; });
      fini(true);
    };
    requestAnimationFrame(pas);
  });
}

/* --- Zones, communes à la carte des vies et à celle des naissances --- */
const VUES = [
  { nom: "Overview", niveau: "ensemble", lon: [-4.6, 9.4], lat: [43.4, 51.4], trait: 1.3 },
  { nom: "Boulonnais and Artois", niveau: "detail", lon: [1.4, 3.6], lat: [50.1, 51.0], trait: 1.6 },
  { nom: "Cotentin", niveau: "detail", lon: [-2.0, -0.6], lat: [48.95, 49.8], trait: 1.6 },
  { nom: "Paris and Gâtinais", niveau: "detail", lon: [1.6, 3.4], lat: [47.95, 49.15], trait: 1.6 },
  { nom: "Alsace and Saarland", niveau: "detail", lon: [6.0, 8.0], lat: [48.6, 49.6], trait: 1.6 },
  { nom: "Southern Vosges", niveau: "detail", lon: [6.1, 7.4], lat: [47.2, 48.05], trait: 1.6 },
];
const grandEcran = matchMedia("(min-width: 60rem)");

/* D'une région à une autre, on repasse par la vue d'ensemble : zoom arrière, puis zoom avant. */
async function changerVue(cadre, depart, arrivee, reperer, dessiner) {
  const detour = depart.niveau === "detail" && arrivee.niveau === "detail" && depart !== arrivee;
  if (detour && !(await zoomer(cadre, reperer, () => dessiner(VUES[0])))) return;
  await zoomer(cadre, reperer, () => dessiner(arrivee));
}

/* --- Projection conique conforme de Lambert, comme les cartes de l'IGN --- */
const rad = Math.PI / 180;
const t = (lat) => Math.tan(Math.PI / 4 + (lat * rad) / 2);
const N = Math.log(Math.cos(44 * rad) / Math.cos(49 * rad)) / Math.log(t(49) / t(44));
function lambert(lon, lat) {
  const rho = 1 / t(lat) ** N;
  const theta = N * (lon - 3) * rad;
  return [rho * Math.sin(theta), rho * Math.cos(theta)];
}

function projection({ lon, lat }, largeur, hauteur) { // largeur et hauteur utiles
  const points = lon.flatMap((x) => [...lat, (lat[0] + lat[1]) / 2].map((y) => lambert(x, y)));
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(largeur / (x1 - x0), hauteur / (y1 - y0));
  return (a, b) => {
    const [x, y] = lambert(a, b);
    return [largeur / 2 + (x - (x0 + x1) / 2) * k, hauteur / 2 + (y - (y0 + y1) / 2) * k];
  };
}

/* Tracé SVG d'une suite de longitudes et latitudes. */
function tracer(lignes, proj) {
  return lignes.map((ligne) => {
    let trace = "";
    for (let i = 0; i < ligne.length; i += 2) {
      const [x, y] = proj(ligne[i], ligne[i + 1]);
      trace += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return trace;
  }).join("");
}

function graticule(pas) {
  const lignes = [];
  for (let lon = -16; lon <= 22; lon += pas) {
    lignes.push(Array.from({ length: 21 }, (_, i) => [lon, 38 + i]).flat());
  }
  for (let lat = 38; lat <= 58; lat += pas) {
    lignes.push(Array.from({ length: 39 }, (_, i) => [-16 + i, lat]).flat());
  }
  return lignes;
}

/* Sur grand écran, les panneaux flottent : la carte se cale dans l'espace libre. */
function espaceLibre(cadre) {
  if (!grandEcran.matches) return { reserve: { gauche: 0, droite: 0, bas: 0 }, obstacles: [] };
  const origine = cadre.getBoundingClientRect();
  const boite = (selecteur) => {
    const r = document.querySelector(selecteur).getBoundingClientRect();
    return { x: r.left - origine.left, y: r.top - origine.top, l: r.width, h: r.height };
  };
  const [titre, marge, temps] = [".titre", ".marge", ".temps"].map(boite);
  marge.h = origine.height; // la liste des courants n'est pas encore remplie : on réserve la colonne
  return {
    reserve: { gauche: titre.x + titre.l, droite: origine.width - marge.x, bas: origine.height - temps.y },
    obstacles: [titre, marge, temps],
  };
}

/* Projection d'une vue dans la partie du cadre que les panneaux laissent libre. */
function cadrer(cadre, vue) {
  const { reserve, obstacles } = espaceLibre(cadre);
  const [utileX, utileY] = [cadre.clientWidth - reserve.droite, cadre.clientHeight - reserve.bas];
  const centrer = projection(vue, utileX - reserve.gauche, utileY);
  const proj = (lon, lat) => {
    const [x, y] = centrer(lon, lat);
    return [x + reserve.gauche, y];
  };
  return { proj, utileX, utileY, obstacles };
}

/* Place les noms dans l'ordre reçu ; un nom sans place libre est abandonné. */
function placerEtiquettes(calque, points, { largeur, hauteur, petit, obstacles }, placer = () => {}) {
  const boites = [...obstacles];
  const libre = (b) => b.x > 2 && b.x + b.l < largeur - 2 && b.y > 2 && b.y + b.h < hauteur - 2 &&
    boites.every((o) => b.x > o.x + o.l || b.x + b.l < o.x || b.y > o.y + o.h || b.y + b.h < o.y);
  const touche = (b, p) => {
    const dx = p.x - Math.max(b.x, Math.min(p.x, b.x + b.l));
    const dy = p.y - Math.max(b.y, Math.min(p.y, b.y + b.h));
    return p.r > 4 && Math.hypot(dx, dy) < p.r + 2;
  };
  let places = 0;
  for (const p of points) {
    if (places >= (petit ? 9 : 22)) break;
    const texte = svg("text", { class: p.classe }, calque, p.nom);
    const l = texte.getComputedTextLength();
    const r = p.r + 5;
    const essais = [
      { x: p.x + r, y: p.y - 8 }, { x: p.x - r - l, y: p.y - 8 },
      { x: p.x - l / 2, y: p.y - r - 16 }, { x: p.x - l / 2, y: p.y + r },
    ];
    // Ni sur une autre étiquette, ni contre le symbole d'un autre lieu.
    const boite = essais.map((e) => ({ ...e, l, h: 17 }))
      .find((b) => libre(b) && !points.some((autre) => autre !== p && touche(b, autre)));
    if (!boite) { texte.remove(); continue; }
    boites.push(boite);
    texte.setAttribute("x", boite.x);
    texte.setAttribute("y", boite.y + 13);
    placer(p, texte);
    places += 1;
  }
}

/* Les quatre grands-parents, dans l'ordre des numéros Sosa 4 à 7.
   La version famille fournit leurs prénoms dans window.PRENOMS. */
const BRANCHES = [
  { nom: "Father’s father", couleur: "#e30e0f" },
  { nom: "Father’s mother", couleur: "#f0b429" },
  { nom: "Mother’s father", couleur: "#145870" },
  { nom: "Mother’s mother", couleur: "#eeb3c4" },
].map((b, i) => ({ ...b, nom: window.PRENOMS?.[i] || b.nom }));
