/**
 * Transforme un mot en données de scène, au même format que js/scene/shapes.js :
 * des formes (lettres tracées + décor), des liens et deux compositions (paysage, portrait).
 * Le hasard est « graine » : le même mot donne toujours la même composition (lien partageable).
 */
import { tracerLettre, POLICES } from "./trace.js";

export const MAX_LETTRES = 14;
export const MAX_MOTS = 3;
export const MOT_PAR_DEFAUT = "Play";

/** Nettoie la saisie : espaces réduits, 3 mots et 14 lettres au plus (majuscules et minuscules gardées). */
export function nettoyer(texte) {
  const mots = (texte || "").trim().split(/\s+/).filter(Boolean).slice(0, MAX_MOTS);
  const out = [];
  let reste = MAX_LETTRES;
  for (const mot of mots) {
    const lettres = Array.from(mot).slice(0, reste);   // Array.from : découpe aussi les accents et symboles composés
    if (!lettres.length) break;
    out.push(lettres.join(""));
    reste -= lettres.length;
  }
  return out.join(" ");
}

/** Générateur pseudo-aléatoire (mulberry32) à partir d'un texte. */
function hasard(texte) {
  let seed = 2166136261;
  for (const c of texte) seed = Math.imul(seed ^ c.codePointAt(0), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Places « scène » réparties sur une grille, avec un décalage aléatoire dans chaque case :
 * les formes se dispersent sans s'empiler.
 */
function composer(ids, ratio, rnd) {
  const n = ids.length;
  const cols = Math.max(2, Math.round(Math.sqrt(n * ratio)));
  const rows = Math.ceil(n / cols);
  const cases = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cases.push({ c, r });
  cases.sort(() => rnd() - 0.5);
  const places = {};
  ids.forEach((id, i) => {
    const { c, r } = cases[i];
    places[id] = {
      x: 0.1 + (0.8 * (c + 0.2 + 0.6 * rnd())) / cols,
      y: 0.1 + (0.8 * (r + 0.2 + 0.6 * rnd())) / rows,
    };
  });
  return places;
}

/**
 * @param texte   le mot déjà nettoyé
 * @param police  clé de POLICES
 * @param palette couleurs des lettres de COLINE ({ color, hover }), réutilisées en boucle
 * @param decorBase formes de décor de l'accueil, réutilisées telles quelles
 */
export function construireMot(texte, police, palette, decorBase) {
  const rnd = hasard(texte + police);
  const fonte = POLICES[police] ?? POLICES.geometric;

  // --- Lettres ---
  const lettres = [];
  texte.split(" ").forEach((mot, ligne) => {
    for (const car of mot) {
      const glyph = tracerLettre(car, fonte);
      if (!glyph) continue;
      const i = lettres.length;
      const { color, hover } = palette[i % palette.length];
      lettres.push({ id: `lettre-${i}`, letter: car, titre: "press to shake it", type: "glyph", glyph, ligne, color, hover });
    }
  });
  const n = lettres.length;
  // Mot court = grandes lettres : on les réduit dans la scène pour qu'elles aient de la place
  const base = n <= 3 ? 0.55 : n <= 6 ? 0.85 : 1;
  for (const l of lettres) l.sceneScale = base * (0.85 + 0.3 * rnd());

  // --- Décor : entre 3 et 6 formes de l'accueil ---
  const decor = decorBase.slice(0, Math.min(6, Math.max(3, Math.round(n * 0.75))));

  // --- Liens : les lettres dans l'ordre, quelques liens croisés, chaque décor accroché à une lettre ---
  const links = [];
  for (let i = 0; i < n - 1; i++) links.push([lettres[i].id, lettres[i + 1].id]);
  for (let i = 0; i + 2 < n; i += 3) links.push([lettres[i].id, lettres[i + 2].id, "tirets"]);
  decor.forEach((d, j) => {
    const cible = lettres[Math.round((j * (n - 1)) / Math.max(1, decor.length - 1))];
    if (cible) links.push([cible.id, d.id]);
  });

  // --- Compositions ---
  const ids = [...lettres, ...decor].map((s) => s.id);
  const layouts = {};
  for (const [nom, ratio, tailleDecor] of [["paysage", 1.6, 1], ["portrait", 0.6, 1.4]]) {
    const places = composer(ids, ratio, rnd);
    for (const l of lettres) places[l.id].rot = Math.round((rnd() - 0.5) * 40);
    for (const d of decor) Object.assign(places[d.id], { s: (0.04 + 0.06 * rnd()) * tailleDecor, rot: Math.round((rnd() - 0.5) * 60) });
    layouts[nom] = places;
  }

  return { shapes: [...lettres, ...decor], links, layouts };
}
