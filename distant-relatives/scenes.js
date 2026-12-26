"use strict";

/* Scènes de la version portfolio. À charger avant recit.js, qui lit window.SCENES. */
const PARIS = { lieu: "Paris", lat: 48.857, lon: 2.35 };
/* Trajets : `via` liste les villes traversées, sur les grandes lignes de l'époque. `probable` : le billet n'a pas été retrouvé. */
const G = (nom, lat, lon) => ({ nom, lat, lon });
const [STRASBOURG, NANCY, BARLEDUC, CHALONS] = [G("Strasbourg", 48.585, 7.735), G("Nancy", 48.69, 6.175), G("Bar-le-Duc", 48.773, 5.167), G("Châlons", 48.955, 4.349)];
const [BORDEAUX, POITIERS, TOURS, ORLEANS] = [G("Bordeaux", 44.826, -0.556), G("Poitiers", 46.582, 0.333), G("Tours", 47.39, 0.693), G("Orléans", 47.908, 1.905)];
const [METZ, STUTTGART, ULM] = [G("Metz", 49.11, 6.177), G("Stuttgart", 48.784, 9.182), G("Ulm", 48.399, 9.983)];
const ROUTES = {
  espagne: [{ lieu: "Valdecañas de Tajo", lat: 39.77, lon: -5.62 },
    { lieu: "Hendaye", lat: 43.353, lon: -1.782, probable: true, via: [G("Madrid", 40.407, -3.69), G("Ávila", 40.657, -4.683), G("Valladolid", 41.642, -4.727), G("Burgos", 42.341, -3.7), G("Vitoria", 42.842, -2.673)] },
    { ...PARIS, probable: true, via: [BORDEAUX, POITIERS, TOURS, ORLEANS] }],
  vacances: [{ lieu: "Paris", lat: 48.857, lon: 2.35 },
    { lieu: "Hendaye", lat: 43.353, lon: -1.782, probable: true, via: [ORLEANS, TOURS, POITIERS, BORDEAUX] },
    { lieu: "Higuera", lat: 39.726, lon: -5.667, probable: true, via: [G("Burgos", 42.341, -3.7), G("Valladolid", 41.642, -4.727), G("Salamanca", 40.965, -5.664), G("Plasencia", 40.031, -6.088)] }],
  verton: [{ lieu: "Verton", lat: 50.402, lon: 1.648, cote: "haut" }, { lieu: "Colombes", lat: 48.919, lon: 2.254, probable: true, via: [G("Abbeville", 50.102, 1.824), G("Amiens", 49.891, 2.308), G("Creil", 49.264, 2.469)] }],
  charlotte: [{ lieu: "Diekirch", lat: 49.867, lon: 6.155, cote: "haut" }, { ...PARIS, probable: true, via: [G("Luxembourg", 49.6, 6.134), METZ, NANCY, BARLEDUC, CHALONS] }],
  jeanpierre: [{ lieu: "Ippling", lat: 49.106, lon: 7.005 }, { ...PARIS, probable: true, muet: true, via: [METZ, NANCY, BARLEDUC, CHALONS] }],
  munich: [{ ...PARIS }, { lieu: "Munich", lat: 48.14, lon: 11.558, probable: true, via: [CHALONS, BARLEDUC, NANCY, STRASBOURG, STUTTGART, ULM] }],
  decapotable: [{ lieu: "Munich", lat: 48.14, lon: 11.558 }, { ...PARIS, probable: true, via: [ULM, STUTTGART, STRASBOURG, NANCY, BARLEDUC, CHALONS] }],
  alsace: [{ lieu: "Sarre-Union", lat: 48.94, lon: 7.09 }, { ...PARIS, probable: true, via: [G("Sarrebourg", 48.735, 7.054), NANCY, BARLEDUC, CHALONS] }],
  doubs: [{ lieu: "Croix", lat: 50.68, lon: 3.15, cote: "haut" }, { lieu: "Montenois", lat: 47.5, lon: 6.67, pli: -0.1, direct: true },
    { lieu: "Cherbourg", lat: 49.64, lon: -1.62, probable: true, via: [G("Belfort", 47.633, 6.854), G("Vesoul", 47.62, 6.156), G("Troyes", 48.296, 4.065), G("Paris", 48.857, 2.35), G("Caen", 49.177, -0.348)] }],
};
const DEPARTEMENTS = {
  nord: [{ numero: "62", nom: "Pas-de-Calais", lon: 2.2, lat: 50.55 }],
  manche: [{ numero: "50", nom: "Manche", lon: -1.35, lat: 48.88 }],
  doubs: [{ numero: "25", nom: "Doubs", lon: 6.3, lat: 46.75 }],
  alsace: [{ numero: "57", nom: "Moselle", lon: 6.35, lat: 49.2 }, { numero: "67", nom: "Alsace", lon: 7.55, lat: 48.35 }, { numero: "68", nom: "", lon: 7.2, lat: 47.9 }],
};
const VILLAGES = {
  munster: [{ nom: "Beuvry, his village", lat: 50.517, lon: 2.685 }, { nom: "Münster", lat: 51.96, lon: 7.63, fort: true, haut: true }],
  cotentin: [{ nom: "Tourlaville", lat: 49.64, lon: -1.57, fort: true }],
  deuilbarre: [{ nom: "Deuil-la-Barre", lat: 48.977, lon: 2.327, fort: true, haut: true }, { nom: "Paris", lat: 48.857, lon: 2.352 }, { nom: "Versailles", lat: 48.804, lon: 2.13 }, { nom: "Pontoise", lat: 49.051, lon: 2.1 }],
  hockey: [{ nom: "Deuil-la-Barre", lat: 48.977, lon: 2.327, fort: true, haut: true }, { nom: "Saint-Denis", lat: 48.936, lon: 2.357 }, { nom: "Argenteuil", lat: 48.948, lon: 2.248 }],
  aubervilliers: [{ nom: "Aubervilliers", lat: 48.914, lon: 2.383, fort: true, haut: true }, { nom: "Eiffel Tower", lat: 48.8584, lon: 2.2945 }, { nom: "Bastille", lat: 48.853, lon: 2.369 }],
  annexion: [{ nom: "Sarre-Union", lat: 48.94, lon: 7.09, fort: true, haut: true }],
  comptoir: [{ nom: "30 rue de Chalon", lat: 48.8457, lon: 2.3745, fort: true }, { nom: "Notre-Dame", lat: 48.853, lon: 2.3499 }, { nom: "Eiffel Tower", lat: 48.8584, lon: 2.2945 },
    { nom: "Montmartre", lat: 48.8867, lon: 2.3431 }, { nom: "Place de la Nation", lat: 48.8484, lon: 2.3959 }],
};
const SEINE = [[2.43, 48.793], [2.4105, 48.8155], [2.383, 48.833], [2.3655, 48.8445], [2.356, 48.851], [2.349, 48.8545], [2.3415, 48.857], [2.333, 48.8595], [2.319, 48.8635], [2.301, 48.8645],
  [2.2925, 48.86], [2.2875, 48.856], [2.2755, 48.8465], [2.268, 48.8375], [2.255, 48.828], [2.2245, 48.8255]]; // tracée à la main

/* --- L'arbre « qui est qui » : numéros Sosa, le père de n est 2n, sa mère 2n + 1. ---
   Toujours le même dessin : seule la personne en rouge change, on finit par connaître sa place. */
const ARBRES = {
  paternel: { grands: [4, 5], parents: "My father and his brothers", hauts: [] },
  maternel: { grands: [6, 7], parents: "My mother and her brother", hauts: [50, 51, 54, 55] },
};
const VIFS = { // scène : [côté, numéros en rouge]
  "arbre-p": ["paternel", [4, 5]], "arbre-josephine": ["paternel", [19]], "arbre-june": ["paternel", [9]], "arbre-fidel": ["paternel", [16, 17]], "arbre-mere-du-pere": ["paternel", [10, 11]], "arbre-jean": ["paternel", [20, 21]], "arbre-yvonne": ["paternel", [22, 23]],
  "arbre-m": ["maternel", [6, 7]], "arbre-meres": ["maternel", [55, 27, 13]], "arbre-georges": ["maternel", [50]], "arbre-georges2": ["maternel", [25, 12, 13]],
  "arbre-victorine": ["maternel", [28, 29]], "arbre-helene": ["maternel", [31, 15]], "arbre-gpm": ["maternel", [6, 7]],
};
const DUOS = { "gravure-rinaldi": [18], "gravure-june": [9], "gravure-fidel": [16, 17], "gravure-fernand": [20, 21], "gravure-rene": [22, 23], "gravure-yvonne": [11], chevaux: [11] };

/* Photos : [fichier, largeur, hauteur, description, légende]. */
/* Derrière certaines photos de famille : une image du lieu ou de l’époque, en noir et blanc et assombrie. [fichier, légende] */
const FONDS = {
  "photo-josephine": ["fond-corons.webp", "Miners’ houses, Franklin County, Illinois, 1946"],
  "photo-enfants": ["fond-canal.webp", "The Saint-Denis canal in Aubervilliers, around 1905"],
  "photo-mariage": ["fond-patisserie.webp", "Queuing outside a pastry shop, Paris, 1945"],
  "photo-moisson": ["ble.jpg", "Photo by Alexandra Seinet"],
  "photo-jean": ["fond-deuil.webp", "Avenue de la Gare in Deuil, before 1916"],
  "photo-fernand": ["fond-aix.webp", "Cours Mirabeau in Aix-en-Provence, 1914"],
  "photo-voilier": ["mer.jpg", ""],
  "photo-plage": ["fond-trouville.webp", "The beach at Trouville, around 1900"],
  "photo-noces": ["fond-berze.webp", "Berzé-la-Ville, Jean’s village"],
  "photo-roger": ["fond-cherbourg.webp", "The pier in Cherbourg, 1906"],
  "photo-helene": ["fond-doubs.webp", "A village in the Doubs, around 1910"],
};
const TIRAGES = {
  "photo-josephine": [["josephine-enfants.webp", 1110, 995, "Group portrait: Joséphine, in a black dress, surrounded by four children", "Joséphine with Sidonie, Georges, Mary and June"]],
  "photo-pleyel": [["baraque.jpg", 949, 691, "A family outside a wooden shack: two women in the doorway, one holding a baby, and children sitting on the step", "A family on the edge of Paris, 1913. Photo by Eugène Atget"]],
  "photo-mairie": [["mairie.webp", 1190, 830, "A large town hall with a clock tower, facing an almost empty cobbled square", "The town hall in 1930. Photo by Agence Rol"]],
  "photo-telegraphe": [["telephonistes.webp", 900, 1268, "Five soldiers sitting and standing in a narrow trench lined with sandbags", "Telephone operators in a trench, around 1916. Photo by Lucien Cottet"]],
  "photo-enfants": [["enfants-espagnols", 170, 246, "Three children standing in a studio: two girls in polka-dot dresses and a boy in shorts", "The three children"]],
  "photo-mariage": [["mariage-june", 144, 195, "June and Laurent, cheek to cheek, surrounded by flowers", "June and Laurent"]],
  "photo-moisson": [["moisson", 217, 141, "Two horses pull a board over the wheat, led by someone in a straw hat", "Harvest in Higuera"]],
  "photo-jean": [["jean-blanche.webp", 1030, 590, "A woman in a white blouse leaning on a sideboard and a young man in a suit, in front of geometric wallpaper", "Blanche and Jean"]],
  "photo-fernand": [["fernand.webp", 1035, 595, "A man in dark glasses sitting outside a house with two black dogs, a cat further away", "Fernand"]],
  "photo-voilier": [["voilier.webp", 900, 655, "Three people sitting in a sailing boat: a grey-haired man, a barefoot man and a woman in a polka-dot scarf", "Gaston, Jean and Geneviève"]],
  "photo-plage": [["plage.webp", 760, 1023, "On a beach, a woman in a long dress under a parasol and a little girl digging in the sand", "Simone and Marie Adèle"]],
  "photo-noces": [["noces.webp", 760, 1189, "A bride and groom in a studio, the long train of the dress spread over a rug", "Jean and Florence"]],
  "photo-repas": [["repas.webp", 760, 1089, "A smiling couple behind a bouquet of roses, at a laid table", "Jacqueline and Georges"]],
  "photo-roger": [["roger.webp", 760, 1021, "A grey-haired man in a cable-knit jumper smiles in front of a stone wall", "Roger"]],
  "photo-helene": [["helene.webp", 900, 732, "An elderly lady in glasses between two women with their arms around each other’s shoulders", "Hélène and her daughters"]],
};

const planches = {};
for (const cle of [...Object.keys(VIFS), ...Object.keys(DUOS), ...Object.keys(TIRAGES), ...Object.keys(OMBRES)]) {
  if (!document.querySelector(`[data-scene="${cle}"]`)) continue;
  const f = Object.assign(document.createElement("figure"), { className: "photo gravure" });
  f.dataset.photo = cle;
  document.querySelector(".scene-fixe").insertBefore(f, document.querySelector(".annees"));
  planches[cle] = f;
  if (FONDS[cle]) {
    f.classList.add("sur-photo");
    document.querySelector(`[data-scene="${cle}"]`).classList.add("clair");
  }
}

function dessinerArbre(figure, [cote, vifs], z, [largeur, hauteur], petit) {
  const { grands, parents, nous = "Us", hauts } = ARBRES[cote];
  figure.replaceChildren();
  const racine = svg("svg", { viewBox: `0 0 ${largeur} ${hauteur}`, "aria-hidden": "true" }, figure);
  const rangs = hauts.length ? 6 : 5;
  const pasY = (z.h + (petit ? 0 : 60)) / rangs;
  const pasX = z.l / 8;
  const y = (generation) => z.y - (petit ? 0 : 30) + pasY * (rangs - generation - 0.5); // 0 = nous, en bas
  const vignette = petit ? 0 : Math.min(pasX * 0.68, (pasY - 58) / 1.2);

  // Les plus anciens sont répartis sur la largeur ; chaque enfant se place entre ses deux parents.
  const place = {};
  for (let i = 0; i < 8; i += 1) place[grands[0] * 4 + i] = { x: z.x + pasX * (i + 0.5), y: y(4) };
  for (const g of [3, 2]) for (let i = 0; i < 2 ** (g - 1); i += 1) {
    const n = grands[0] * 2 ** (g - 2) + i;
    place[n] = { x: (place[2 * n].x + place[2 * n + 1].x) / 2, y: y(g) };
  }
  for (const n of hauts) place[n] = { x: place[n >> 1].x + (n % 2 ? 0.52 : -0.52) * pasX, y: y(5) };
  const milieu = z.x + z.l / 2;

  // Du plus ancien en rouge jusqu'à nous : le chemin de la descendance.
  const chemin = new Set(vifs.flatMap((n) => { const suite = []; for (let m = n; m >= grands[0]; m >>= 1) suite.push(m); return suite; }));
  const trait = (points, vif) => svg("path", { class: vif ? "lien vif" : "lien", d: `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}` }, racine);
  const liens = [];
  for (const cle of Object.keys(place)) {
    const n = Number(cle);
    const enfant = place[n >> 1] ?? { x: milieu, y: y(1) };
    const p = place[n];
    const coude = p.y + (petit ? 22 : vignette * 0.6 + 36);
    const arrivee = petit || !place[n >> 1] ? enfant.y - 16 : enfant.y - vignette * 0.6 - 10;
    liens.push([[[p.x, coude - (petit ? 8 : 4)], [p.x, coude], [enfant.x, coude], [enfant.x, arrivee]], chemin.has(n)]);
  }
  liens.push([[[milieu, y(1) + 8], [milieu, y(0) - 18]], true]);
  for (const [points, vif] of liens.sort((a, b) => a[1] - b[1])) trait(points, vif);

  for (const [cle, p] of Object.entries(place)) {
    const n = Number(cle);
    const vif = vifs.includes(n);
    const groupe = svg("g", { class: vif ? "personne vif" : chemin.has(n) ? "personne passage" : "personne" }, racine);
    const grave = !petit && PORTRAITS.has(n);
    if (grave) svg("image", { href: imagePortrait(n), x: p.x - vignette / 2, y: p.y - vignette * 0.6 - 8, width: vignette, height: vignette * 1.2 }, groupe);
    else if (!petit) svg("image", { href: busteDessine(n), x: p.x - vignette / 2, y: p.y - vignette * 0.6 - 8, width: vignette, height: vignette * 1.2 }, groupe);
    const serre = petit && n >= grands[0] * 4; // sur téléphone, un prénom sur deux descend d'une ligne
    svg("text", { x: p.x, y: petit ? p.y + (serre && n % 2 ? 10 : -3) : p.y + vignette * 0.6 + (vif ? 11 : 9), "text-anchor": "middle" }, groupe, window.FAMILLE.noms[n]);
  }
  svg("text", { class: "generation", x: milieu, y: y(1) + 4, "text-anchor": "middle" }, racine, parents);
  svg("text", { class: "generation nous", x: milieu, y: y(0) + 6, "text-anchor": "middle" }, racine, nous);
}

/* Un ou deux portraits, posés dans la partie libre de l'écran. */
function dessinerPortraits(figure, numeros, z) {
  const l = Math.min((z.h - 40) / 1.2, z.l / numeros.length) * 0.96;
  figure.replaceChildren(...numeros.map((n, i) => {
    const cadre = Object.assign(document.createElement("div"), { className: "portrait-nomme" });
    cadre.style.cssText = `width:${l - 16}px;left:${z.x + z.l / 2 + (i - numeros.length / 2) * l + 8}px;top:${z.y + (z.h - l * 1.2) / 2 - 20}px`;
    const nom = document.createElement("p");
    nom.append(Object.assign(document.createElement("b"), { textContent: window.FAMILLE.noms[n] }));
    cadre.append(Object.assign(new Image(), { src: imagePortrait(n, true), alt: altPortrait(n) }), nom);
    return cadre;
  }));
}

/* Des photos avec leur légende, centrées dans la partie libre de l'écran. */
function dessinerTirages(figure, photos, z, petit, fond) {
  const cadre = Object.assign(document.createElement("div"), { className: "tirages" });
  cadre.style.cssText = `left:${z.x}px;top:${z.y}px;width:${z.l}px;height:${z.h}px`;
  const place = z.l / photos.length - 24;
  cadre.append(...photos.map(([fichier, l, h, alt, legende]) => {
    const tirage = document.createElement("div");
    tirage.style.width = `${Math.min(l > 400 ? l : l * (petit ? 1.3 : 1.9), place, ((z.h - 56) * l) / h)}px`;
    tirage.append(Object.assign(new Image(l, h), { src: `images/${fichier.includes(".") ? fichier : `${fichier}.jpg`}`, alt }), Object.assign(document.createElement("p"), { textContent: legende }));
    return tirage;
  }));
  figure.replaceChildren(cadre);
  if (!fond) return;
  const decor = Object.assign(document.createElement("div"), { className: "fond" });
  decor.append(Object.assign(new Image(), { src: `images/${fond[0]}`, alt: "" }));
  figure.prepend(decor);
  if (fond[1]) figure.append(Object.assign(document.createElement("figcaption"), { textContent: fond[1] }));
}

window.SCENES = ({ petit, dessinerLieux, routes, zone, taille, tracer, ctx }) => {
  Object.assign(routes, ROUTES);
  const scenes = {
    voyage0: { vue: [2.65, 50.48, 2.1], trajet: 0, zones: DEPARTEMENTS.nord, dessus: (z, camera) => dessinerVilles(camera) },
    juneguerre: { photo: "paris" },
    "annees-noires": { photo: "minekansas" },
    munster: { vue: [5.2, 50.6, 9], dessus: (z, camera) => dessinerLieux(camera, VILLAGES.munster) },
    espagne2: { vue: [-1.6, 44.3, 15], traces: [{ route: "espagne", jusqua: 2, roule: [0, 2] }] },
    vacances: { vue: [-1.6, 44.3, 15], traces: [{ route: "vacances", jusqua: 2, depuis: 0, roule: [0, 2] }] },
    aubervilliers: { vue: [2.36, 48.88, 0.34], dessus: (z, camera) => dessinerLieux(camera, VILLAGES.aubervilliers) },
    rencontre: { vue: petit ? [-44, 42, 118] : [-42, 46, 104], traces: [{ route: "principal", jusqua: 7 }, { route: "espagne", jusqua: 2 }] },
    partir: { vue: petit ? [-44, 42, 118] : [-42, 46, 104], traces: [{ route: "principal", jusqua: 7 }, { route: "espagne", jusqua: 2 }] },
    immigration: { photo: "newyork" },
    deuilbarre: { vue: [2.3, 48.93, 0.75], dessus: (z, camera) => dessinerLieux(camera, VILLAGES.deuilbarre) },
    hockey: { vue: [2.33, 48.965, 0.3], dessus: (z, camera) => dessinerLieux(camera, VILLAGES.hockey) },
    verton: { vue: [2, 49.7, 3.6], zones: DEPARTEMENTS.nord, traces: [{ route: "verton", jusqua: 1, depuis: 0, roule: [0, 1] }] },
    charlotte: { vue: [4.6, 49.2, 7.5], traces: [{ route: "charlotte", jusqua: 1, depuis: 0, roule: [0, 1] }, { route: "jeanpierre", jusqua: 1, depuis: 0 }] },
    munich: { vue: [6.9, 48.5, 10.5], traces: [{ route: "munich", jusqua: 1, depuis: 0, roule: [0, 1] }] },
    decapotable: { vue: [6.9, 48.5, 10.5], traces: [{ route: "decapotable", jusqua: 1, depuis: 0, roule: [0, 1] }] },
    soldat: { photo: "soldat" },
    "depart-sto": { photo: "depart-sto" },
    "gare-munich": { photo: "gare-munich" },
    "retour-sto": { photo: "retour-sto" },
    boulangerie: { photo: "boulangerie" },
    piano: { photo: "piano" },
    modiste: { photo: "modiste" },
    annexion: { vue: [6.3, 48.4, 4.6], zones: DEPARTEMENTS.alsace, dessus: (z, camera) => {
      dessinerLieux(camera, VILLAGES.annexion);
      const [[x, y]] = tracer(camera, [[8.05, 49.45]]);
      texte("GERMANY", x, y, { taille: petit ? 12 : 16, graisse: 300, aligner: "center", couleur: "#54584d" });
    } },
    alsace: { vue: [4.7, 48.8, 7.5], traces: [{ route: "alsace", jusqua: 1, depuis: 0, roule: [0, 1] }] },
    comptoir: { vue: [2.345, 48.857, 0.17], dessus: (z, camera) => {
      ctx.strokeStyle = "#8fb6c0";
      ctx.lineWidth = petit ? 7 : 12;
      ctx.lineJoin = "round";
      ctx.beginPath();
      const points = tracer(camera, SEINE);
      points.forEach(([x, y], i) => { // courbe lissée : chaque point devient un point de contrôle
        const [u, v] = points[i + 1] ?? [x, y];
        if (i) ctx.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); else ctx.moveTo(x, y);
      });
      ctx.stroke();
      dessinerLieux(camera, VILLAGES.comptoir);
      const [[x, y]] = tracer(camera, [[2.306, 48.8675]]);
      const [[u, v]] = tracer(camera, [[2.325, 48.874]]);
      texte("PARIS", u, v, { taille: petit ? 14 : 20, graisse: 300, aligner: "center", couleur: "#54584d" });
      texte("The Seine", x, y, { taille: petit ? 12 : 15, aligner: "center", couleur: "#1f4552" });
    } },
    cotentin: { vue: [-1.1, 49.2, 2.6], zones: DEPARTEMENTS.manche, dessus: (z, camera) => dessinerLieux(camera, VILLAGES.cotentin) },
    doubs: { vue: [4.6, 49.1, 7.5], zones: DEPARTEMENTS.doubs, traces: [{ route: "doubs", jusqua: 1, depuis: 0, roule: [0, 1] }] },
    cherbourg: { vue: [2.5, 48.6, 11], traces: [{ route: "doubs", jusqua: 2, depuis: 1, roule: [1, 2] }] },
  };
  for (const [cle, figure] of Object.entries(planches)) {
    const etape = document.querySelector(`[data-scene="${cle}"]`);
    const z = zone(etape.classList.contains("droite") ? "droite" : "gauche");
    if (VIFS[cle]) dessinerArbre(figure, VIFS[cle], z, taille, petit);
    else if (OMBRES[cle]) dessinerOmbres(figure, OMBRES[cle], z);
    else if (TIRAGES[cle]) dessinerTirages(figure, TIRAGES[cle], z, petit, FONDS[cle]);
    else dessinerPortraits(figure, DUOS[cle], z);
    scenes[cle] = { photo: cle };
  }
  return scenes;
};
