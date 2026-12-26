"use strict";

/* Silhouettes : chaque personnage est assemblé à partir d'un corps, d'une coiffure et d'un objet.
   Dessinées dans un cadre de 100 × 200, les pieds posés sur y = 200, la tête centrée sur x = 50. */
const CORPS = {
  homme: "M44 31H56V41Q67 43 70 52L75 100Q76 106 71 106L67 78 68 122 66 196H75V200H53L50 128 47 200H25V196H34L32 122 33 78 29 106Q24 106 25 100L30 52Q33 43 44 41z",
  femme: "M45 31H55V41Q65 43 67 52L73 92Q74 98 69 98L62 70 61 84Q70 130 79 197Q50 203 21 197Q30 130 39 84L38 70 31 98Q26 98 27 92L33 52Q35 43 45 41z",
  robe: "M45 31H55V41Q65 43 67 52L73 92Q74 98 69 98L62 70 61 84 72 148H59L58 195 67 200H51L50 150 49 200H33L42 195 41 148H28L39 84 38 70 31 98Q26 98 27 92L33 52Q35 43 45 41z",
  soldat: "M44 31H56V41Q67 43 70 52L75 100Q76 106 71 106L67 78 73 142H64L65 196H74V200H53L50 146 47 200H26V196H35L36 142H27L33 78 29 106Q24 106 25 100L30 52Q33 43 44 41z",
};
const TETE = "M50 8C59 8 62 14 62 21S57 36 50 36 38 29 38 21 41 8 50 8z";
const COIFFES = {
  casquette: "M37 17Q37 6 50 5T64 14L73 18 70 20H37z",
  beret: "M34 14Q33 5 50 4T69 11Q68 16 60 16H38Q35 16 34 14zM50 5V1H52V5z",
  kepi: "M38 17 40 3H60L62 15 71 19 60 19z",
  chapeau: "M24 17Q50 9 76 17 50 23 24 17zM37 15Q36 3 50 3T63 15zM59 6Q68-4 73 1 66 5 63 11z",
  chignon: "M37 22Q36 5 50 5T63 20Q57 13 48 13 40 14 37 22zM55 4A7 7 0 1 1 55 3.900z",
  carre: "M35 30Q32 4 50 4T65 30L60 31Q62 16 50 14 39 15 40 31z",
  noeud: "M36 26Q35 5 50 5T64 26L60 25Q59 14 50 13 41 14 40 26zM50 6 40-2V9zM50 6 60-2V9z",
};
const OBJETS = { // [ce qui est en rouge, ce qui reste en noir]
  valise: ["M63 108H93V131H63z", "M72 108V102H84V108H81V105H75V108z"],
  valises: ["M63 108H93V131H63zM5 108H35V131H5z", "M72 108V102H84V108H81V105H75V108zM14 108V102H26V108H23V105H17V108z"],
  sac: ["M8 44Q4 14 30 16 44 18 44 40 38 60 22 60 10 58 8 44z", "M20 54Q30 62 42 58L40 66Q26 68 18 60z"],
  lampe: ["M67 112H79V127H67z", "M70 112Q70 103 73 103T76 112zM65 126H81V130H65z"],
  musette: ["M28 84H44V104H28z", "M66 44 69 47 40 86 36 84z"],
  bobine: ["M66 104H88V126H66z", "M62 101H66V129H62zM88 101H92V129H88z"],
  bouquet: ["M43 74A5 5 0 1 1 43 73.900zM52 70A5.500 5.500 0 1 1 52 69.900zM60 75A5 5 0 1 1 60 74.900zM51 79A5 5 0 1 1 51 78.900z", "M44 80H58L53 98H49z"],
  drapeau: ["M76 6Q96 0 116 8 132 13 142 8V44Q130 50 114 43 96 36 76 42z", "M72 2H76V112H72z"],
};
const DECORS = { // un fond très clair, large de 400 : juste de quoi situer
  paquebot: "M4 92Q60 104 110 104H400V182H44Q14 140 4 92zM112 100V84H400V100zM128 80V66H400V80zM150 62V52H196V62zM214 62 222 6H262L256 62zM318 62 326 6H366L360 62zM84 100 88-6H91L90 100zM0 190H400V193H0zM67 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM93 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM119 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM145 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM171 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM197 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM223 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM249 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM275 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM301 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM327 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM353 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0zM379 126a4.0 3 0 1 0 8.0 0 4.0 3 0 1 0-8.0 0z",
  mine: "M250 200 286 50H300L336 200H326L313 146H273L260 200zM276 134H310L302 98H284zM293 28A24 24 0 1 1 293 76 24 24 0 1 1 293 28zM293 35A17 17 0 1 0 293 69 17 17 0 1 0 293 35zM20 200V140L60 120V140L100 120V140L140 120V200z",
  rue: "M0 200V70H62V48H122V84H180V40H250V76H312V56H400V200z",
};

/* Scènes : [décor, [corps, coiffure, objet, taille, légende]…]. Le texte sous chaque personnage dit qui c'est. */
const OMBRES = {
  "ombres-quai": ["paquebot", ["femme", "noeud", "valise", 0.96, "Joséphine, 15"]],
  "ombres-rinaldi": ["mine", ["homme", "casquette", "lampe", 0.94, "Miner at 15"], ["soldat", "kepi", "musette", 1, "Soldier at 26"]],
  "ombres-manif": ["rue", ["robe", "carre", "drapeau", 0.98, "Joséphine"], ["robe", "noeud", "", 0.7, "June, 10"]],
};

const nsSvg = "http://www.w3.org/2000/svg";
const formeSvg = (nom, attributs, parent, texte) => {
  const e = document.createElementNS(nsSvg, nom);
  for (const [cle, v] of Object.entries(attributs)) e.setAttribute(cle, v);
  if (texte) e.textContent = texte;
  parent?.append(e);
  return e;
};

function poserOmbre(parent, [corps, coiffe, objet, taille], x, sol) {
  const dessine = DESSINS[arguments[1][4]];
  if (dessine) return poserDessin(parent, dessine, taille, x, sol);
  const g = formeSvg("g", { transform: `translate(${x - 50 * taille} ${sol - 200 * taille}) scale(${taille})` }, parent);
  const [rouge, noir] = OBJETS[objet] ?? [];
  if (objet === "sac") formeSvg("path", { d: rouge, class: "vif" }, g);
  formeSvg("path", { d: `${CORPS[corps]}${TETE}` }, g);
  if (coiffe) formeSvg("path", { d: COIFFES[coiffe] }, g);
  if (noir) formeSvg("path", { d: noir }, g);
  if (rouge && objet !== "sac") formeSvg("path", { d: rouge, class: "vif" }, g);
  return g;
}

function dessinerOmbres(figure, [decor, ...gens], z) {
  const pas = gens.length > 3 ? 108 : 135;
  const largeurDessin = Math.max(300, pas * gens.length + 40);
  const dessin = formeSvg("svg", { viewBox: `0 -20 ${largeurDessin} 262`, role: "img", "aria-label": `Drawing: ${gens.map((g) => g[4]).join(", ")}`, class: "ombres" });
  dessin.style.cssText = `left:${z.x}px;top:${z.y}px;width:${z.l}px;height:${z.h}px`;
  formeSvg("path", { d: DECORS[decor], class: "decor", transform: `scale(${largeurDessin / 400} 1)` }, dessin);
  formeSvg("path", { d: `M0 200H${largeurDessin}`, class: "sol" }, dessin);
  gens.forEach((g, i) => {
    const x = largeurDessin / 2 + (i - (gens.length - 1) / 2) * pas;
    poserOmbre(dessin, g, x, 200);
    formeSvg("text", { x, y: 222, "text-anchor": "middle" }, dessin, g[4]);
  });
  figure.replaceChildren(dessin);
}

