/**
 * Données de la scène — aucune logique ici.
 *
 * 6 formes PRINCIPALES = les 6 lettres de COLINE (SVG dans assets/letters/).
 * Chacune est cliquable et ouvre un projet. L'ordre ci-dessous est l'ordre du nom.
 * 6 formes de DÉCOR (decor: true) : non cliquables, elles font vivre le réseau.
 *
 * Positions :
 *  - lettres : au repos elles forment le nom (calculé dans render.js) ;
 *    `layouts` donne leur position « scène » une fois dispersées (x, y en fraction
 *    de l'écran, rot en degrés) ; `sceneScale` leur échelle dans la scène.
 *  - décor : x, y, s (taille = fraction du plus petit côté), rot.
 * hover : couleurs du dégradé qui apparaît quand la forme s'anime.
 */

export const COLORS = {
  blanc: "#efebe1",
  cobalt: "#1f3cff",
  rose: "#ff3e8a",
  orange: "#ff6a1a",
  jaune: "#ffd84a",
  ciel: "#8fd3ff",
};

// `titre` est provisoire : il sera remplacé par les vrais projets (js/data/projets.js).
export const shapes = [
  // --- COLINE : 6 formes principales ---
  { id: "lettre-c", letter: "C", file: "assets/letters/C_Vector.svg", titre: "Projet 01", type: "glyph", color: COLORS.cobalt, hover: [COLORS.cobalt, COLORS.rose, COLORS.orange], sceneScale: 0.85 },
  { id: "lettre-o", letter: "O", file: "assets/letters/O_Vector.svg", titre: "Projet 02", type: "glyph", color: COLORS.rose,   hover: [COLORS.rose, COLORS.cobalt, COLORS.ciel],   sceneScale: 1.15 },
  { id: "lettre-l", letter: "L", file: "assets/letters/L_Vector.svg", titre: "Projet 03", type: "glyph", color: COLORS.orange, hover: [COLORS.orange, COLORS.jaune, COLORS.rose],  sceneScale: 0.9 },
  { id: "lettre-i", letter: "I", file: "assets/letters/I_Vector.svg", titre: "Projet 04", type: "glyph", color: COLORS.blanc,  hover: [COLORS.blanc, COLORS.jaune, COLORS.orange], sceneScale: 1 },
  { id: "lettre-n", letter: "N", file: "assets/letters/N_Vector.svg", titre: "Projet 05", type: "glyph", color: COLORS.jaune,  hover: [COLORS.jaune, COLORS.orange, COLORS.rose],  sceneScale: 0.95 },
  { id: "lettre-e", letter: "E", file: "assets/letters/E_Vector.svg", titre: "Projet 06", type: "glyph", color: COLORS.ciel,   hover: [COLORS.ciel, COLORS.cobalt, COLORS.rose],   sceneScale: 0.8 },

  // --- 6 formes de décor ---
  { id: "petit-cercle-rose", decor: true, type: "circle",   color: COLORS.rose,   hover: [COLORS.rose, COLORS.jaune],   w: 1, h: 1 },
  { id: "triangle-cobalt",   decor: true, type: "triangle", color: COLORS.cobalt, hover: [COLORS.cobalt, COLORS.ciel],  w: 1, h: 1 },
  { id: "pastille-jaune",    decor: true, type: "circle",   color: COLORS.jaune,  hover: [COLORS.jaune, COLORS.orange], w: 1, h: 1 },
  { id: "carre-ciel",        decor: true, type: "rect",     color: COLORS.ciel,   hover: [COLORS.ciel, COLORS.cobalt],  w: 1, h: 1 },
  { id: "triangle-blanc",    decor: true, type: "triangle", color: COLORS.blanc,  hover: [COLORS.blanc, COLORS.rose],   w: 1, h: 0.9 },
  { id: "pastille-cobalt",   decor: true, type: "circle",   color: COLORS.cobalt, hover: [COLORS.cobalt, COLORS.rose],  w: 1, h: 1 },
];

/**
 * Liens entre les objets (le « réseau »). [a, b] ou [a, b, "tirets"].
 * Les lettres sont reliées dans l'ordre du nom (l'énergie voyage de lettre en lettre),
 * plus quelques liens croisés. Chaque lien est un trait fin ET un ressort ;
 * ils n'apparaissent qu'une fois les lettres dispersées.
 */
export const links = [
  ["lettre-c", "lettre-o"],
  ["lettre-o", "lettre-l"],
  ["lettre-l", "lettre-i"],
  ["lettre-i", "lettre-n"],
  ["lettre-n", "lettre-e"],
  ["lettre-c", "lettre-l", "tirets"],
  ["lettre-o", "lettre-n", "tirets"],
  ["lettre-i", "lettre-e", "tirets"],
  ["lettre-c", "petit-cercle-rose"],
  ["lettre-o", "triangle-cobalt"],
  ["lettre-l", "carre-ciel"],
  ["lettre-i", "pastille-jaune"],
  ["lettre-n", "triangle-blanc"],
  ["lettre-e", "pastille-cobalt"],
  ["carre-ciel", "pastille-cobalt", "tirets"],
];

export const layouts = {
  paysage: {
    // lettres dispersées (gardées bien à l'intérieur de l'écran)
    "lettre-c": { x: 0.20, y: 0.32, rot: -12 },
    "lettre-o": { x: 0.68, y: 0.38, rot: 8 },
    "lettre-l": { x: 0.40, y: 0.68, rot: -18 },
    "lettre-i": { x: 0.54, y: 0.26, rot: 20 },
    "lettre-n": { x: 0.84, y: 0.70, rot: 10 },
    "lettre-e": { x: 0.16, y: 0.72, rot: 14 },
    // décor
    "petit-cercle-rose": { x: 0.12, y: 0.52, s: 0.07, rot: 0 },
    "triangle-cobalt":   { x: 0.32, y: 0.12, s: 0.10, rot: -30 },
    "pastille-jaune":    { x: 0.94, y: 0.52, s: 0.045, rot: 0 },
    "carre-ciel":        { x: 0.60, y: 0.90, s: 0.05, rot: 20 },
    "triangle-blanc":    { x: 0.76, y: 0.12, s: 0.06, rot: -15 },
    "pastille-cobalt":   { x: 0.28, y: 0.52, s: 0.04, rot: 0 },
  },
  portrait: {
    "lettre-c": { x: 0.28, y: 0.20, rot: -12 },
    "lettre-o": { x: 0.70, y: 0.32, rot: 8 },
    "lettre-l": { x: 0.30, y: 0.50, rot: -18 },
    "lettre-i": { x: 0.80, y: 0.60, rot: 20 },
    "lettre-n": { x: 0.60, y: 0.76, rot: 10 },
    "lettre-e": { x: 0.24, y: 0.82, rot: 14 },
    "petit-cercle-rose": { x: 0.12, y: 0.36, s: 0.10, rot: 0 },
    "triangle-cobalt":   { x: 0.50, y: 0.08, s: 0.14, rot: -30 },
    "pastille-jaune":    { x: 0.92, y: 0.44, s: 0.07, rot: 0 },
    "carre-ciel":        { x: 0.52, y: 0.62, s: 0.08, rot: 20 },
    "triangle-blanc":    { x: 0.80, y: 0.90, s: 0.09, rot: -15 },
    "pastille-cobalt":   { x: 0.08, y: 0.64, s: 0.06, rot: 0 },
  },
};
