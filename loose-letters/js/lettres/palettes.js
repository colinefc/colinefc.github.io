/**
 * Palettes prêtes à l'emploi : 6 couleurs chacune, choisies pour bien ressortir sur le fond noir
 * (les lettres s'additionnent comme de la lumière, mode « screen »).
 * Pour en ajouter une : une ligne de plus ici, le bouton est créé tout seul (js/lettres/app.js).
 */
export const PALETTES = [
  { nom: "Neon", couleurs: ["#ff2bd6", "#00f0ff", "#b6ff00", "#ffe600", "#ff5f1f", "#8a5cff"] },
  { nom: "Riso", couleurs: ["#ff48b0", "#0078bf", "#ffe800", "#00a95c", "#ff6c2f", "#765ba7"] },
  { nom: "Sunset", couleurs: ["#ff4e50", "#fc913a", "#f9d62e", "#ff7eb3", "#e2f4c7", "#c86bfa"] },
  { nom: "Ocean", couleurs: ["#0077ff", "#00c2ff", "#64e3d1", "#b8f2e6", "#3a86ff", "#8ecae6"] },
  { nom: "Candy", couleurs: ["#ffadad", "#ffd6a5", "#fdffb6", "#caffbf", "#9bf6ff", "#bdb2ff"] },
  { nom: "Fire", couleurs: ["#ff1f1f", "#ff4d00", "#ff9a00", "#ffc300", "#ff006e", "#ffe5a0"] },
  { nom: "Forest", couleurs: ["#52b788", "#95d5b2", "#d8f3dc", "#74c69d", "#b7e4c7", "#e9c46a"] },
  { nom: "Paper", couleurs: ["#efebe1", "#c9c4b8", "#ffffff", "#a39e93", "#dedad0", "#8a857b"] },
];

/** Couleur HSL → #rrggbb (format des sélecteurs de couleur natifs) */
function hex(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Palette au hasard : 6 teintes réparties autour d'une teinte de départ, saturées et lumineuses */
export function paletteAuHasard() {
  const h0 = Math.random() * 360;
  const pas = [30, 60, 137.5][Math.floor(Math.random() * 3)];   // voisines, éloignées ou « angle d'or »
  return Array.from({ length: 6 }, (_, i) => hex((h0 + i * pas) % 360, 0.75 + Math.random() * 0.25, 0.5 + Math.random() * 0.2));
}
