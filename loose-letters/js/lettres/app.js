/**
 * Loose Letters (lettres.html) : la scène de l'accueil, appliquée au mot de l'utilisateur.
 *
 * Le mot et la police viennent de l'adresse (?word=…&font=…) : le formulaire de la page
 * recharge simplement la page, et chaque mot a un lien partageable.
 *
 * Les modules de la scène lisent leurs données dans js/scene/shapes.js. On remplace donc
 * le contenu de ces listes AVANT de charger les modules (import() dynamique) :
 * life.js, par exemple, lit la liste des lettres dès son chargement.
 */
import { installErrors } from "../errors.js";
import { shapes, links, layouts } from "../scene/shapes.js";
import { nettoyer, construireMot, MOT_PAR_DEFAUT } from "./mot.js";
import { POLICES } from "./trace.js";
import { lireCouleurs, ecrireCouleurs, appliquerCouleurs } from "./couleurs.js";
import { PALETTES, paletteAuHasard } from "./palettes.js";
import { createSon } from "./son.js";
import { createJouets } from "./jouets.js";

installErrors();

// ---------- Le mot ----------
const params = new URLSearchParams(location.search);
const police = params.get("font") in POLICES ? params.get("font") : "geometric";
let texte = nettoyer(params.get("word")) || MOT_PAR_DEFAUT;

const lettresAccueil = shapes.filter((s) => s.type === "glyph");
const couleursDefaut = lettresAccueil.map((s) => s.color);
const couleurs = lireCouleurs(params.get("colors"), couleursDefaut);
const { palette, decor: decorBase } = appliquerCouleurs(couleurs, lettresAccueil, shapes.filter((s) => s.decor));
let config = construireMot(texte, police, palette, decorBase);
if (!config.shapes.some((s) => s.type === "glyph")) {
  texte = MOT_PAR_DEFAUT;   // rien de traçable (que des caractères invisibles) : mot par défaut
  config = construireMot(texte, police, palette, decorBase);
}

shapes.splice(0, shapes.length, ...config.shapes);
links.splice(0, links.length, ...config.links);
Object.assign(layouts, config.layouts);

// ---------- L'interface ----------
const form = document.getElementById("outils");
form.elements.word.value = texte;
form.elements.font.value = police;
document.title = `${texte} — Loose Letters`;

// Couleurs : les sélecteurs n'ont pas de `name` ; c'est le champ caché `colors` qui part dans l'adresse,
// sous une forme courte (1f3cff,ff3e8a,…) au lieu de six paramètres ?c=%231f3cff…
const pastilles = [...form.querySelectorAll(".l-couleur input")];
const champCouleurs = form.elements.colors;
const majCouleurs = () => { champCouleurs.value = ecrireCouleurs(pastilles.map((p) => p.value)); };
pastilles.forEach((p, i) => { p.value = couleurs[i]; p.addEventListener("input", majCouleurs); });
majCouleurs();

// ---------- Appliquer tout de suite ----------
// Chaque réglage relance la scène avec la nouvelle adresse (?word=…&font=…&colors=…).
// location.replace et non un envoi classique : l'historique ne se remplit pas, donc la flèche
// « retour » de la page projet (qui contient l'outil en iframe) ramène bien à la page précédente.
// On retient le contrôle qui avait le focus pour le lui rendre après le rechargement (clavier).
function appliquer(focus) {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ word: form.elements.word.value, font: form.elements.font.value, colors: champCouleurs.value });
  if (focus) sessionStorage.setItem("ll-focus", focus);
  location.replace(url);
}
form.addEventListener("submit", (e) => { e.preventDefault(); appliquer(); });
form.querySelectorAll('input[name="font"]').forEach((r) => r.addEventListener("change", () => appliquer(`#outils input[name="font"][value="${r.value}"]`)));
pastilles.forEach((p, i) => p.addEventListener("change", () => appliquer(`.l-couleur:nth-of-type(${i + 1}) input`)));   // « change » : à la fermeture du sélecteur

const choisirPalette = (liste, focus) => {
  pastilles.forEach((p, i) => { p.value = liste[i]; });
  majCouleurs();
  appliquer(focus);
};
document.getElementById("couleurs-defaut").addEventListener("click", () => choisirPalette(couleursDefaut, "#couleurs-defaut"));

// Palettes prêtes : un bouton par palette (6 bandes de couleur), « enfoncé » si c'est la palette en cours
const zonePalettes = document.getElementById("palettes");
const meme = (a, b) => a.every((c, i) => c.toLowerCase() === b[i].toLowerCase());
[{ nom: "Original", couleurs: couleursDefaut }, ...PALETTES].forEach(({ nom, couleurs: liste }) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "l-palette";
  b.dataset.nom = nom;
  b.title = nom;
  b.setAttribute("aria-label", `${nom} palette`);
  b.setAttribute("aria-pressed", String(meme(liste, couleurs)));
  for (const c of liste) b.append(Object.assign(document.createElement("span"), { style: `background:${c}` }));
  b.addEventListener("click", () => choisirPalette(liste, `.l-palette[data-nom="${nom}"]`));
  zonePalettes.append(b);
});
document.getElementById("palette-hasard").addEventListener("click", () => choisirPalette(paletteAuHasard(), "#palette-hasard"));

// Après un rechargement dû à un réglage : on rend le focus au contrôle utilisé
const dejaFocus = sessionStorage.getItem("ll-focus");
if (dejaFocus) {
  sessionStorage.removeItem("ll-focus");
  document.querySelector(dejaFocus)?.focus({ preventScroll: true });
}

const statut = document.getElementById("statut");
document.getElementById("partager").addEventListener("click", async () => {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ word: texte, font: police, colors: ecrireCouleurs(couleurs) });
  try {
    await navigator.clipboard.writeText(url.href);
    statut.textContent = "Link copied";
  } catch {
    statut.textContent = url.href;   // presse-papiers refusé : on affiche le lien à copier à la main
  }
});

// ---------- La scène (mêmes modules, même ordre que js/app.js) ----------
const [
  { renderScene }, { createLife }, { createPhysics }, { createLinks }, { createHover },
  { createMorph }, { createDecor }, { createBeams }, { createEffects }, { createDrag },
] = await Promise.all([
  import("../scene/render.js"), import("../scene/life.js"), import("../scene/physics.js"),
  import("../scene/links.js"), import("../scene/hover.js"), import("../scene/morph.js"),
  import("../scene/decor.js"), import("../scene/beams.js"), import("../scene/effects.js"),
  import("../scene/drag.js"),
]);

const sceneEl = document.getElementById("scene");
const scene = renderScene(sceneEl, { label: `${texte}: drag the letters, hold one to charge it, let go to make it burst` });
const life = createLife();
const physics = createPhysics(scene, life);
const linkView = createLinks(scene, physics, life);
const hover = createHover(scene, physics, linkView, life);
createMorph(scene, physics, life);
const decor = createDecor(document.getElementById("decor"), scene, physics, life, { palette: couleurs });
createBeams({ scene, decor, physics, life });
const effects = createEffects({ physics, life, decor });
const jouets = createJouets({
  physics, life, decor, svg: scene.svg, sceneEl, decorCanvas: document.getElementById("decor"),
  son: createSon(), texte, form, statut,
  couleursLettres: shapes.filter((s) => s.type === "glyph").map((s) => [s.id, s.hover]),
});

createDrag(scene.svg, physics, {
  onGrab: (id) => hover.grab(id),
  onHoldStart: (id) => {
    life.hold(id, true);
    navigator.vibrate?.(12);
  },
  onRelease: (id, e, info) => {
    hover.release(e);
    life.hold(id, false);
    effects.release(id, info);
    if (info.held) jouets.explosion();
  },
  // Clic bref (ou Entrée) : la lettre sursaute et bouscule ses voisines
  onActivate: (id) => {
    life.excite(id, 0.7);
    physics.burst(id, 6);
    jouets.sursaut(id);
  },
});

life.start();   // les lettres apparaissent en galets qui se condensent
