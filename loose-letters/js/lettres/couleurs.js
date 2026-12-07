/**
 * Couleurs choisies par l'utilisateur : 6 couleurs, lues dans l'adresse (?colors=1f3cff,ff3e8a,…).
 * Par défaut, ce sont celles des lettres de COLINE (js/scene/shapes.js), dans le même ordre.
 *
 * Chaque lettre prend la couleur suivante de la palette (en boucle). Son dégradé d'animation
 * (`hover`) enchaîne sa couleur et les deux suivantes. Le décor reprend la palette lui aussi.
 * Avec les couleurs par défaut, on garde les dégradés de l'accueil, choisis à la main.
 */
const HEX = /^[0-9a-f]{6}$/i;

/** Lit le paramètre `colors` : 6 couleurs hexadécimales valides, sinon les couleurs par défaut. */
export function lireCouleurs(param, defaut) {
  const lues = (param || "").split(",").map((c) => c.trim().replace(/^#/, ""));
  return defaut.map((d, i) => (HEX.test(lues[i] ?? "") ? `#${lues[i].toLowerCase()}` : d));
}

/** Pour l'adresse : "#1f3cff" → "1f3cff", séparés par des virgules. */
export const ecrireCouleurs = (couleurs) => couleurs.map((c) => c.slice(1)).join(",");

/**
 * Applique les couleurs : renvoie la palette des lettres ({ color, hover }) et le décor recoloré.
 * @param couleurs  les 6 couleurs choisies
 * @param lettres   les lettres de l'accueil (couleurs et dégradés d'origine)
 * @param decor     les formes de décor de l'accueil
 */
export function appliquerCouleurs(couleurs, lettres, decor) {
  const parDefaut = couleurs.every((c, i) => c === lettres[i]?.color);
  if (parDefaut) return { palette: lettres.map(({ color, hover }) => ({ color, hover })), decor };

  const n = couleurs.length;
  const suite = (i, k) => Array.from({ length: k }, (_, j) => couleurs[(i + j) % n]);
  return {
    palette: couleurs.map((color, i) => ({ color, hover: suite(i, 3) })),
    // Nouvel objet pour chaque forme : on ne modifie pas les données de l'accueil
    decor: decor.map((d, j) => {
      const i = (j * 2 + 1) % n;
      return { ...d, color: couleurs[i], hover: suite(i, 2) };
    }),
  };
}
