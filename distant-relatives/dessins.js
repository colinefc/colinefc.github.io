"use strict";

/* Personnages dessinés à la main. Légende : [fichier, largeur / hauteur, position du corps dans l'image, taille par rapport à la silhouette].
   Tant qu'un personnage n'est pas dans la liste, sa silhouette (personnages.js) le remplace. */
const DESSINS = {
  "Joséphine, 15": ["josephine-15ans", 547 / 900, 0.28, 1.06],
  "Miner at 15": ["rinaldi-mineur", 336 / 900, 0.31, 1.12],
  "Soldier at 26": ["rinaldi-soldat", 405 / 900, 0.5, 1.04],
  // Même feuille, même échelle ; June paraît plus grande car son drapeau compte dans la hauteur.
  "Joséphine": ["josephine-manif", 347 / 900, 0.4, 1.04],
  "June, 10": ["june-10ans", 528 / 900, 0.61, 1.52],
};
function poserDessin(parent, [fichier, proportion, corps, echelle], taille, x, sol) {
  const h = 200 * taille * echelle;
  const l = h * proportion;
  return formeSvg("image", { href: `images/dessins/${fichier}.webp`, x: x - l * corps, y: sol - h, width: l, height: h }, parent);
}

/* Bustes de l'arbre, pour qui n'a pas de photo : choisis à la main pour que deux voisins ne se ressemblent pas. */
const BUSTES_DESSINES = { 4: "homme-2", 5: "femme-1", 6: "homme-1", 7: "femme-2", 15: "femme-3", 26: "homme-1", 27: "femme-1", 30: "homme-2", 50: "homme-2", 51: "femme-2", 54: "homme-1" };
const busteDessine = (n) => `images/dessins/buste-${BUSTES_DESSINES[n] ?? (n % 2 ? "femme-3" : "homme-1")}.webp`;
