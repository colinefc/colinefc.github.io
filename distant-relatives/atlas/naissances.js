"use strict";

/* Données : window.NAISSANCES (scripts/preparer_naissances.py) et le fond de window.FLUX. */
const NAISSANCES = window.NAISSANCES;
const FOND = window.FLUX?.fond;
if (NAISSANCES && window.COTE && window.COTE !== "deux") { // version famille : un seul côté de l'arbre
  NAISSANCES.personnes = NAISSANCES.personnes.filter((p) => p[2] >= 0 && (p[2] < 2 ? "paternel" : "maternel") === window.COTE);
}

const DU_COTE = BRANCHES.filter((_, i) => !window.COTE || window.COTE === "deux" || (i < 2 ? "paternel" : "maternel") === window.COTE);

const EPOQUES = [
  { nom: "All periods", de: -Infinity, a: Infinity },
  { nom: "Before 1600", de: -Infinity, a: 1599 },
  { nom: "1600–1699", de: 1600, a: 1699 },
  { nom: "1700–1799", de: 1700, a: 1799 },
  { nom: "1800–1925", de: 1800, a: 1925 },
];
const AGES = [ // âge médian au décès, du plus foncé au plus clair
  { nom: "Under 55", max: 55, couleur: "#4a2338" },
  { nom: "55 to 64", max: 65, couleur: "#e30e0f" },
  { nom: "65 to 74", max: 75, couleur: "#e39a3b" },
  { nom: "75 and over", max: Infinity, couleur: "#fbeeb0" },
];
const AGES_MIN = 5; // en dessous, une médiane ne veut rien dire
const RAYON_GROUPE = 24; // px : les lieux plus proches sont réunis

const s = (n) => (n > 1 ? "s" : "");
const pourcent = (part) => `${Math.round(100 * part)}%`;
const mediane = (valeurs) => {
  const v = [...valeurs].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

let vue = VUES[0];
let epoque = EPOQUES[0];
let theme = "branches";
let prenom = 0;
let scene = null; // groupes de lieux et calques de la vue courante
let choisi = null;

/* Une personne : [lieu, année, branche, prénom fréquent, âge au décès], plus son prénom
   dans la version famille seulement. */
const comptesBranches = (g) => BRANCHES.map((_, b) => g.personnes.filter((p) => p[2] === b).length);
const agesConnus = (g) => g.personnes.map((p) => p[4]).filter((a) => a !== null);

/* Chaque thème dit quoi compter, comment colorer et comment décrire un groupe. */
const THEMES = {
  branches: {
    nom: "Branches",
    titre: "Main places",
    note: "Each circle is shared between my four grandparents, depending on whose ancestors were born there.",
    cles: () => DU_COTE,
    valeur: (g) => comptesBranches(g).reduce((a, b) => a + b, 0),
    parts: (g) => comptesBranches(g).map((n, i) => [n, BRANCHES[i].couleur]),
    texte(g) {
      const c = comptesBranches(g);
      const total = c.reduce((a, b) => a + b, 0);
      return c.map((n, i) => ({ n, nom: window.PRENOMS ? BRANCHES[i].nom : BRANCHES[i].nom.toLowerCase() })).filter((x) => x.n)
        .sort((a, b) => b.n - a.n).map((x) => `${x.nom} ${pourcent(x.n / total)}`).join(", ");
    },
  },
  prenoms: {
    nom: "Names",
    titre: "Where it is most common",
    note: "First given name only: a Marie-Jeanne counts as Marie.",
    cles: () => [{ nom: NAISSANCES.prenoms[prenom], couleur: "#e30e0f" }, { nom: "Other names", couleur: "#f7f9f3" }],
    valeur: (g) => g.personnes.filter((p) => p[3] === prenom).length,
    parts(g) {
      const n = this.valeur(g);
      return [[n, "#e30e0f"], [g.personnes.length - n, "#f7f9f3"]];
    },
    texte(g) { return `${this.valeur(g)} called ${NAISSANCES.prenoms[prenom]}, or ${pourcent(this.valeur(g) / g.personnes.length)}`; },
  },
  ages: {
    nom: "Lifespan",
    titre: "Where people live longest",
    note: `Median age at death, where at least ${AGES_MIN} ages are known. Almost all of them had children: this is not the life expectancy of the time.`,
    cles: () => AGES,
    valeur: (g) => (agesConnus(g).length >= AGES_MIN ? mediane(agesConnus(g)) : 0),
    parts(g) { return [[1, AGES.find((c) => this.valeur(g) < c.max).couleur]]; },
    texte(g) { return `median age at death ${Math.round(this.valeur(g))} (${agesConnus(g).length} known ages)`; },
  },
};

/* Regroupement glouton : le lieu le plus fréquent attire ses voisins à l'écran.
   Il se fait sur toutes les époques, pour que les cercles ne bougent pas en filtrant. */
function regrouper(proj, utileX, utileY) {
  const parLieu = NAISSANCES.lieux.map(([nom, lat, lon], i) => {
    const [x, y] = proj(lon, lat);
    return { i, nom, x, y, toutes: [] };
  });
  for (const p of NAISSANCES.personnes) parLieu[p[0]].toutes.push(p);
  const dedans = parLieu.filter((l) => l.toutes.length && l.x > 8 && l.x < utileX - 8 && l.y > 8 && l.y < utileY - 8);
  const groupes = [];
  for (const l of dedans.sort((a, b) => b.toutes.length - a.toutes.length)) {
    const voisin = groupes.find((g) => Math.hypot(g.x - l.x, g.y - l.y) < RAYON_GROUPE);
    if (voisin) {
      voisin.toutes.push(...l.toutes);
      voisin.lieux += 1;
    } else groupes.push({ ...l, toutes: [...l.toutes], lieux: 1 });
  }
  return groupes;
}

function dessinerFond() {
  const racine = $("carte");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const petit = largeur < 600;
  const { proj, utileX, utileY, obstacles } = cadrer($("cadre"), vue);
  const groupes = regrouper(proj, utileX, utileY);
  const echelle = petit ? 1.5 : 2.1;
  peindrePaysage($("fond"), {
    largeur, hauteur,
    terre: tracer(FOND?.terres ?? [], proj),
    fleuves: tracer(FOND?.fleuves ?? [], proj),
    graticule: tracer(graticule(vue.niveau === "detail" ? 0.5 : 2), proj),
  });
  scene = { racine, groupes, echelle, options: { largeur, hauteur, petit, obstacles } };
  choisi = null;
  dessiner();
}

/* Camembert : une part par catégorie, en tournant depuis midi. */
function camembert(parent, { x, y, r }, parts) {
  const total = parts.reduce((somme, [n]) => somme + n, 0);
  let angle = -Math.PI / 2;
  svg("circle", { class: "contour", cx: x, cy: y, r }, parent);
  for (const [n, couleur] of parts) {
    if (!n) continue;
    if (n === total) { svg("circle", { cx: x, cy: y, r, fill: couleur }, parent); break; }
    const fin = angle + (n / total) * 2 * Math.PI;
    const point = (a) => `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`;
    svg("path", { fill: couleur, d: `M${x} ${y}L${point(angle)}A${r} ${r} 0 ${fin - angle > Math.PI ? 1 : 0} 1 ${point(fin)}Z` }, parent);
    angle = fin;
  }
  svg("circle", { class: "anneau", cx: x, cy: y, r }, parent);
}

function dessiner() {
  const { racine, groupes, echelle, options } = scene;
  const t = THEMES[theme];
  racine.replaceChildren();
  const calque = svg("g", {}, racine);
  const noms = svg("g", {}, racine);
  for (const g of groupes) {
    g.personnes = g.toutes.filter((p) => p[1] >= epoque.de && p[1] <= epoque.a);
    g.r = 3 + Math.sqrt(g.personnes.length) * echelle;
    g.element = null;
  }
  // Prénom absent : le cercle reste, vide. Sans branche ou sans âge connu : rien à dire, donc rien.
  const visibles = groupes.filter((g) => g.personnes.length && (theme === "prenoms" || t.valeur(g)));
  for (const g of [...visibles].sort((a, b) => b.r - a.r)) {
    g.element = svg("g", { class: "symbole" }, calque);
    camembert(g.element, g, t.parts(g));
    g.element.addEventListener("mouseenter", () => decrire(g));
    g.element.addEventListener("mouseleave", () => decrire(choisi));
    g.element.addEventListener("click", () => choisir(g));
  }
  const classes = visibles.filter((g) => t.valeur(g))
    .sort((a, b) => t.valeur(b) - t.valeur(a) || b.personnes.length - a.personnes.length);
  const parTaille = [...visibles].sort((a, b) => b.r - a.r);
  placerEtiquettes(noms, parTaille.map((g) => ({ ...g, classe: "nom" })), options);

  $("cles").replaceChildren(...t.cles().map(({ nom, couleur }) => {
    const ligne = document.createElement("li");
    const pastille = document.createElement("i");
    pastille.style.background = couleur;
    ligne.append(pastille, nom);
    return ligne;
  }));
  $("note").textContent = t.note;
  $("t-lieux").textContent = t.titre;
  $("choix-prenom").hidden = theme !== "prenoms";
  $("lieux").replaceChildren(...classes.slice(0, 6).map((g) => {
    const ligne = document.createElement("li");
    const bouton = document.createElement("button");
    const compte = document.createElement("b");
    const nom = document.createElement("span");
    bouton.type = "button";
    compte.textContent = Math.round(t.valeur(g));
    nom.textContent = g.nom;
    bouton.append(compte, nom);
    g.bouton = bouton;
    bouton.addEventListener("click", () => choisir(g));
    bouton.addEventListener("mouseenter", () => decrire(g));
    bouton.addEventListener("mouseleave", () => decrire(choisi));
    ligne.append(bouton);
    return ligne;
  }));
  $("vide").hidden = classes.length > 0;
  if (!visibles.includes(choisi)) choisi = null;
  decrire(choisi);
}

function choisir(groupe) {
  choisi = choisi === groupe ? null : groupe;
  decrire(choisi);
}

/* Version famille : les prénoms des personnes nées là. Le site public n'en contient pas. */
function listerPrenoms(groupe) {
  const noms = groupe.personnes.filter((p) => p[5]).map((p) => `${p[5]} (${p[1]})`);
  if (!noms.length) return "";
  return ` ${noms.slice(0, 8).join(", ")}${noms.length > 8 ? "…" : ""}`;
}

function decrire(groupe) {
  for (const g of scene.groupes) {
    g.element?.classList.toggle("actif", g === groupe);
    g.bouton?.setAttribute("aria-pressed", String(g === choisi));
  }
  if (!groupe) {
    const montrees = scene.groupes.reduce((somme, g) => somme + g.personnes.length, 0);
    $("detail").textContent = `${nombre(montrees)} birth${s(montrees)} in this view. Hover over or tap a circle.`;
    return;
  }
  const n = groupe.personnes.length;
  const lieu = groupe.lieux > 1 ? `${groupe.nom} and nearby` : groupe.nom;
  const t = THEMES[theme];
  $("detail").textContent = `${lieu}, ${n} birth${s(n)}${t.valeur(groupe) ? `: ${t.texte(groupe)}` : ""}.${listerPrenoms(groupe)}`;
  if (groupe !== choisi) return;
  const lien = document.createElement("a");
  lien.href = `https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=${encodeURIComponent(groupe.nom)}`;
  lien.textContent = `${groupe.nom} on Wikipedia`;
  $("detail").append(" ", lien);
}

/* Adresse en « #lieu=Verton » (depuis la recherche) : ouvre le cercle qui contient ce village. */
function montrerLieu() {
  const nom = new URLSearchParams(location.hash.slice(1)).get("lieu");
  const groupe = nom && scene.groupes.find((g) => g.element && g.toutes.some((p) => NAISSANCES.lieux[p[0]][0] === nom));
  if (groupe && groupe !== choisi) choisir(groupe);
}

/* Rangée de boutons dont un seul est enfoncé. */
function remplirBoutons(id, choix, actif, action) {
  $(id).append(...choix.map((c) => {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.textContent = c.nom;
    bouton.setAttribute("aria-pressed", String(c === actif));
    bouton.addEventListener("click", () => {
      for (const b of $(id).children) b.setAttribute("aria-pressed", String(b === bouton));
      action(c);
    });
    return bouton;
  }));
}

if (NAISSANCES) {
  const annees = NAISSANCES.personnes.map((p) => p[1]);
  $("total").textContent = `${nombre(annees.length)} births on the map, by branch, by first name or by age at death.`;
  $("prenom").append(...NAISSANCES.prenoms.map((nom, i) => new Option(nom, i)));
  $("prenom").addEventListener("change", (e) => { prenom = Number(e.target.value); dessiner(); });
  remplirBoutons("vues", VUES, vue, (v) =>
    changerVue($("cadre"), vue, v, () => cadrer($("cadre"), vue).proj, (w) => { vue = w; dessinerFond(); }));
  remplirBoutons("epoques", EPOQUES, epoque, (e) => { epoque = e; dessiner(); });
  remplirBoutons("themes", Object.values(THEMES), THEMES[theme], (t) => {
    theme = Object.keys(THEMES).find((cle) => THEMES[cle] === t);
    dessiner();
  });
  dessinerFond();
  montrerLieu();
  addEventListener("hashchange", montrerLieu);
  let attente;
  let largeur = $("cadre").clientWidth;
  new ResizeObserver(() => {
    if (largeur === $("cadre").clientWidth) return;
    clearTimeout(attente);
    attente = setTimeout(() => { largeur = $("cadre").clientWidth; dessinerFond(); }, 100);
  }).observe($("cadre"));
} else {
  $("detail").textContent = "The data is missing.";
}
