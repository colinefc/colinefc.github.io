"use strict";

/* Données : window.VIES (scripts/preparer_vies.py), le fond de window.FLUX et site/metiers.js. */
const FOND = window.FLUX?.fond;
const lieux = window.VIES?.lieux ?? [];

/* Une vie devient un objet lisible. Une personne protégée n'a que son numéro et son enfant.
   Numéro Sosa : le père de n est 2n, sa mère 2n + 1. Sa longueur en binaire donne la génération. */
const vies = (window.VIES?.vies ?? []).map((v, i) => {
  const [sosa, enfant, sexe, branche, montree, neA, ne, neFlou, mortA, mort, mortFlou, age, metiers, prenom, exact] = v;
  const privee = window.FAMILLE?.personnes.find((p) => p.numero === sosa); // version famille seulement
  return {
    i, sosa, enfant, branche, ne, neFlou, mort, mortFlou, age, exact,
    connue: v.length > 2, montree: Boolean(montree),
    femme: sexe ? sexe === "F" : sosa % 2 === 1,
    generation: 31 - Math.clz32(sosa),
    neA: lieux[neA], mortA: lieux[mortA], lieu: lieux[neA] ?? lieux[mortA],
    metiers: (metiers ?? []).map((m) => window.VIES.metiers[m]),
    prenom: privee?.prenom || prenom, // le prénom d'usage, saisi à la main, l'emporte
    photo: privee?.photos[0]?.src,
  };
});
const decouvrir = vies.filter((v) => v.montree && v.lieu);
const famille = (cle) => METIERS[cle]?.dans ?? cle; // « modiste » compte aussi dans « tailleur »
const AUTRE = { nom: ["Other trade", "Other trade"], groupe: "service" };
const metierDe = (v) => METIERS[v.metiers[0]] ?? AUTRE;

let vue = VUES[0];
let groupe = null; // filtre par groupe de métiers…
let metier = null; // … ou par métier précis
let sexe = null;   // "F", "M" ou les deux
let cote = window.COTE && window.COTE !== "deux" ? window.COTE : null; // choisi à l'accueil, version famille
let choisie = null;
let scene = null;

const nomMetier = (v, cle = v.metiers[0]) => (METIERS[cle] ? METIERS[cle].nom[v.femme ? 1 : 0] : v.exact || "Unknown trade");
const quand = (an, flou) => (an ? `${flou ? "about " : ""}${an}` : "");
const resume = (v) => [quand(v.ne, v.neFlou) || (v.mort && `died ${quand(v.mort, v.mortFlou)}`), v.lieu?.[0]].filter(Boolean).join(", ");
const duCoteChoisi = (v) => !cote || (v.branche < 2 ? "paternel" : "maternel") === cote;
const duSexe = (v) => !sexe || v.femme === (sexe === "F");
const base = (v) => duCoteChoisi(v) && duSexe(v); // sans le métier : sert à compter chaque métier
const passe = (v) => base(v) && (!groupe || metierDe(v).groupe === groupe) && (!metier || v.metiers.some((m) => famille(m) === metier));
const NOUS = Boolean(window.COTE); // la version famille parle au nom de tous les cousins
const wiki = (titre) => `https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=${encodeURIComponent(titre)}`;
const wikiLieu = (nom) => `https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=${encodeURIComponent(nom)}`;

/* Petit fabricant de HTML : element("p", { class: "x" }, "texte", autreElement). */
function element(tag, attributs = {}, ...enfants) {
  const e = document.createElement(tag);
  for (const [cle, valeur] of Object.entries(attributs)) {
    if (cle.startsWith("on")) e.addEventListener(cle.slice(2), valeur);
    else e.setAttribute(cle, valeur);
  }
  e.append(...enfants.filter((x) => x || x === 0));
  return e;
}
const lien = (href, texte) => element("a", { href, target: "_blank", rel: "noopener" }, texte);

/* --- Carte --- */

/* Écarte les points qui se chevauchent, en les gardant près de leur lieu (« essaim d'abeilles »). */
function ecarter(points, rayon) {
  const angle = Math.PI * (3 - Math.sqrt(5)); // angle d'or : départ en spirale autour du lieu
  const rangs = new Map();
  for (const p of points) {
    const cle = `${Math.round(p.x0)};${Math.round(p.y0)}`;
    const n = rangs.get(cle) ?? 0;
    rangs.set(cle, n + 1);
    p.x = p.x0 + rayon * 1.9 * Math.sqrt(n) * Math.cos(n * angle);
    p.y = p.y0 + rayon * 1.9 * Math.sqrt(n) * Math.sin(n * angle);
  }
  const ecart = 2 * rayon + 0.4;
  for (let tour = 0; tour < 40; tour += 1) {
    for (const p of points) { p.x += (p.x0 - p.x) * 0.04; p.y += (p.y0 - p.y) * 0.04; }
    const tries = [...points].sort((a, b) => a.x - b.x);
    tries.forEach((p, i) => {
      for (let j = i + 1; j < tries.length && tries[j].x - p.x < ecart; j += 1) {
        const q = tries[j];
        const [dx, dy] = [q.x - p.x || 0.01, q.y - p.y];
        const d = Math.hypot(dx, dy);
        if (d >= ecart) continue;
        const pousse = (ecart - d) / d / 2;
        p.x -= dx * pousse; p.y -= dy * pousse;
        q.x += dx * pousse; q.y += dy * pousse;
      }
    });
  }
}

function dessinerFond() {
  const racine = $("carte");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const petit = largeur < 600;
  const { proj, utileX, utileY, obstacles } = cadrer($("cadre"), vue);
  peindrePaysage($("fond"), {
    largeur, hauteur,
    terre: tracer(FOND?.terres ?? [], proj),
    fleuves: tracer(FOND?.fleuves ?? [], proj),
    graticule: tracer(graticule(vue.niveau === "detail" ? 0.5 : 2), proj),
  });
  const rayon = vue.niveau === "detail" ? (petit ? 5 : 8) : (petit ? 2.2 : 3.4);
  const points = [];
  for (const v of decouvrir) {
    const [x0, y0] = proj(v.lieu[2], v.lieu[1]);
    if (x0 > 8 && x0 < utileX - 8 && y0 > 8 && y0 < utileY - 8) points.push({ v, x0, y0 });
  }
  ecarter(points, rayon);
  racine.replaceChildren();
  scene = { racine, proj, points, rayon, options: { largeur, hauteur, petit, obstacles },
    calque: svg("g", {}, racine), noms: svg("g", {}, racine), trace: svg("g", {}, racine) };
  for (const p of points) {
    p.element = svg("circle", { class: "vie", cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: rayon, fill: GROUPES[metierDe(p.v).groupe].couleur }, scene.calque);
  }
  filtrer();
}

function filtrer() {
  const { points, noms, options, rayon } = scene;
  const parLieu = new Map();
  for (const p of points) {
    p.visible = passe(p.v) || p.v === choisie;
    p.element.style.display = p.visible ? "" : "none";
    if (!p.visible) continue;
    const l = parLieu.get(p.v.lieu) ?? { nom: p.v.lieu[0], x: p.x0, y: p.y0, n: 0, classe: "nom" };
    l.n += 1;
    l.r = rayon * (1 + Math.sqrt(l.n));
    parLieu.set(p.v.lieu, l);
  }
  noms.replaceChildren();
  placerEtiquettes(noms, [...parLieu.values()].sort((a, b) => b.n - a.n).slice(0, 40), options);

  const choix = decouvrir.filter(passe).sort((a, b) => nomMetier(a).localeCompare(nomMetier(b), "en") || (a.ne ?? a.mort) - (b.ne ?? b.mort));
  $("liste").replaceChildren(new Option(`${choix.length} ${choix.length > 1 ? "lives" : "life"}`, ""),
    ...choix.map((v) => new Option([v.prenom, nomMetier(v), resume(v)].filter(Boolean).join(", "), v.i)));
  $("liste").value = choisie && passe(choisie) ? choisie.i : "";
  montrerEnsemble(choix);
  montrerLignee();
  decrire(null);
}

const lignee = (v) => { // de l'ancêtre jusqu'à la racine
  const suite = [v];
  while (suite.at(-1).enfant >= 0) suite.push(vies[suite.at(-1).enfant]);
  return suite;
};

function montrerLignee() {
  const { racine, points, trace, proj } = scene;
  trace.replaceChildren();
  racine.classList.toggle("lignee-ouverte", Boolean(choisie));
  for (const p of points) p.element.classList.toggle("actif", p.v === choisie);
  if (!choisie) return;
  const depart = points.find((p) => p.v === choisie);
  const etapes = [];
  for (const v of lignee(choisie)) {
    if (!v.lieu) continue;
    const [x, y] = v === choisie && depart ? [depart.x, depart.y] : proj(v.lieu[2], v.lieu[1]);
    const avant = etapes.at(-1);
    if (!avant || Math.hypot(avant.x - x, avant.y - y) > 4) etapes.push({ x, y, nom: v.lieu[0] });
  }
  const d = etapes.map(({ x, y }, i) => { // un arc léger entre deux lieux
    if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const a = etapes[i - 1];
    return `Q${((a.x + x) / 2 + (y - a.y) * 0.18).toFixed(1)} ${((a.y + y) / 2 - (x - a.x) * 0.18).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
  svg("path", { class: "chemin", d, pathLength: 1 }, trace);
  // Deux étoiles trop proches se cachent : on garde la première.
  const libres = etapes.filter(({ x, y }, i) => !etapes.slice(0, i).some((e) => Math.hypot(e.x - x, e.y - y) < 26));
  libres.forEach(({ x, y }, i) => {
    const cote = i ? 26 : 44;
    const e = svg("image", { class: "etoile", href: `../images/etoiles/${i ? `petite-${1 + (i % 2)}` : "grande"}.webp`, x: (x - cote / 2).toFixed(1), y: (y - cote / 2).toFixed(1), width: cote, height: cote }, trace);
    e.style.animationDelay = `${(1.4 * i) / etapes.length}s`;
  });
}

function decrire(p) {
  $("carte").classList.toggle("survol", Boolean(p));
  const n = decouvrir.filter(passe).length;
  $("detail").textContent = p ? [p.v.prenom, nomMetier(p.v), resume(p.v)].filter(Boolean).join(", ")
    : `${nombre(n)} ${n > 1 ? "lives" : "life"}. Tap a dot to discover one.`;
}

function plusProche(evenement) {
  const cadre = $("carte").getBoundingClientRect();
  const [x, y] = [evenement.clientX - cadre.left, evenement.clientY - cadre.top];
  let [meilleur, distance] = [null, Math.max(14, scene.rayon + 4)];
  for (const p of scene.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (p.visible && d < distance) [meilleur, distance] = [p, d];
  }
  return meilleur;
}

/* --- Panneau de droite : le nombre, les siècles, les métiers --- */
const VIGNETTES = { "": "semeur.jpg", terre: "becheurs.jpg", atelier: "weber.png", commerce: "kauffmann.png", pouvoir: "konig.png", service: "seau.jpg" };

function montrerEnsemble(choix) {
  const presser = (parent, actif) => { for (const b of $(parent).querySelectorAll("button")) b.setAttribute("aria-pressed", String((b.dataset.cle || null) === actif)); };
  presser("sexes", sexe);
  presser("cotes", cote);
  presser("groupes", metier ? "aucun" : groupe);
  $("nombre").textContent = nombre(choix.length);
  $("legende-nombre").textContent = `${{ F: ["woman", "women"], M: ["man", "men"] }[sexe]?.[choix.length > 1 ? 1 : 0] ?? (choix.length > 1 ? "lives" : "life")} to discover`;

  // Mini-histogramme : une barre par demi-siècle de naissance.
  const barres = Array.from({ length: 10 }, (_, i) => choix.filter((v) => Math.floor(((v.ne ?? v.mort - 50) - 1450) / 50) === i).length);
  const haut = Math.max(1, ...barres);
  $("siecles").replaceChildren();
  $("siecles").setAttribute("viewBox", "0 0 300 74");
  $("siecles").setAttribute("aria-label", `Births per half-century: ${barres.map((n, i) => `${1450 + i * 50}, ${n}`).join(" ; ")}.`);
  barres.forEach((n, i) => {
    const h = n ? Math.max(3, (n / haut) * 52) : 1;
    svg("rect", { x: i * 30 + 3, y: 56 - h, width: 24, height: h, rx: 4, class: n === haut ? "sommet" : "" }, $("siecles"));
    if (i % 2) svg("text", { x: i * 30 + 3, y: 72 }, $("siecles"), 1450 + i * 50);
  });

  const [femmes, hommes] = [true, false].map((f) => decouvrir.filter((v) => duCoteChoisi(v) && v.femme === f).length);
  $("note-femmes").textContent = sexe === "M" ? "" : `${nombre(femmes)} women for ${nombre(hommes)} men: records often leave out women’s trades.`;

  for (const b of $("groupes").querySelectorAll("button")) {
    const cle = b.dataset.cle;
    b.querySelector("small").textContent = nombre(decouvrir.filter((v) => base(v) && (!cle || metierDe(v).groupe === cle)).length);
  }
  const visibles = decouvrir.filter((v) => base(v) && (!groupe || metierDe(v).groupe === groupe));
  const comptes = Object.keys(METIERS).filter((cle) => !METIERS[cle].dans).map((cle) => [cle, visibles.filter((v) => v.metiers.some((m) => famille(m) === cle)).length])
    .filter(([cle, n]) => n || cle === metier).sort((a, b) => b[1] - a[1]);
  const maximum = comptes[0]?.[1] ?? 1;
  const feminin = (cle) => (visibles.every((v) => v.femme || !v.metiers.some((m) => famille(m) === cle)) ? 1 : 0); // que des femmes : nom au féminin
  $("compte").replaceChildren(...comptes.map(([cle, n]) => {
    const jauge = element("i", { class: "jauge", "aria-hidden": "true" }, element("i", { style: `width:${Math.max(1, Math.round((n / maximum) * 12)) / 0.12}%;background-color:${GROUPES[METIERS[cle].groupe].couleur}` }));
    return element("li", {}, element("button", { type: "button", "data-cle": cle, "aria-pressed": cle === metier, onclick: () => filtrerMetier(null, metier === cle ? null : cle) },
      element("span", {}, METIERS[cle].famille ?? METIERS[cle].nom[feminin(cle)]), jauge, element("b", {}, n)));
  }));
}

function filtrerMetier(g, m) {
  const cle = m ?? metier;
  const clavier = $("compte").contains(document.activeElement);
  [groupe, metier] = [g, m];
  choisir(null);
  if (clavier) $("compte").querySelector(`[data-cle="${cle}"]`)?.focus({ preventScroll: true }); // la liste vient d'être refaite
}

/* --- Fiche --- */

/* Le métier remis dans l'arbre : combien de personnes, quand, et où surtout. */
function dansLArbre(cle, seul) {
  const memes = decouvrir.filter((v) => v.metiers.includes(cle));
  if (memes.length < 2) return !seul ? "" : "This is the only person I know of in the tree with this trade.";
  const annees = memes.map((v) => v.ne).filter(Boolean).sort((a, b) => a - b);
  const parLieu = new Map();
  for (const v of memes) parLieu.set(v.lieu[0], (parLieu.get(v.lieu[0]) ?? 0) + 1);
  const [lieu, n] = [...parLieu].sort((a, b) => b[1] - a[1])[0];
  const quandNes = annees.length > 1 && annees[0] !== annees.at(-1) ? `, born between ${annees[0]} and ${annees.at(-1)}` : "";
  return `In the tree: ${memes.length} people with this trade${quandNes}${n > 2 && n / memes.length > 0.1 ? `. Most often in ${lieu} (${n})` : ""}.`;
}

function parente(v) {
  const lien = (window.lienFamille ?? window.lienAvecToi)?.(v.sosa, v.femme); // version famille : « ton arrière-grand-père »
  if (lien) return lien[0].toUpperCase() + lien.slice(1);
  const noms = v.femme ? ["mother", "grandmother", "great-grandmother"] : ["father", "grandfather", "great-grandfather"];
  if (v.generation <= 3) return `My ${noms[v.generation - 1]}`;
  return `One of my ${nombre(2 ** v.generation)} possible ancestors in this generation`;
}

function etatCivil(v) {
  const lignes = [["Birth", quand(v.ne, v.neFlou), v.neA], ["Death", quand(v.mort, v.mortFlou), v.mortA]]
    .filter(([, an, ou]) => an || ou)
    .flatMap(([nom, an, ou]) => [element("dt", {}, nom), element("dd", {}, an, an && ou && ", ", ou && lien(wikiLieu(ou[0]), ou[0]))]);
  if (v.age !== null && v.age !== undefined) lignes.push(element("dt", {}, "Age"), element("dd", {}, v.age));
  if (v.exact) lignes.unshift(element("dt", {}, "Trade"), element("dd", {}, v.exact));
  return element("dl", { class: "etat" }, ...lignes);
}

function vecu(v) {
  if (!v.ne) return null;
  const fin = v.mort ?? v.ne + 40; // décès inconnu : on s'en tient à sa jeunesse
  const faits = REPERES.filter(([debut, arret]) => arret >= v.ne + 5 && debut <= fin).slice(0, 4);
  if (!faits.length) return null;
  return element("section", {}, element("h3", {}, "In their lifetime"),
    element("ul", { class: "vecu" }, ...faits.map(([debut, , texte, article]) => element("li", {}, element("span", {}, debut), lien(wiki(article), texte)))));
}

function descendance(v) {
  const lignes = [];
  let protegees = 0;
  const toi = window.lienAvecToi?.(v.sosa, v.femme);
  const suite = toi ? lignee(v).filter((p) => p.generation > MOI.recul && (!MOI.acote || p.generation >= 3)) : lignee(v);
  const fermer = () => {
    if (protegees) lignes.push(element("li", {}, element("p", {}, `${protegees} generation${protegees > 1 ? "s" : ""} too recent or not dated well enough to be described`)));
    protegees = 0;
  };
  // Entre la dernière personne connue et moi, il peut manquer des générations.
  for (const p of suite) {
    if (!p.connue && !p.prenom) { protegees += 1; continue; }
    fermer();
    const texte = [p.prenom, p.metiers.length ? nomMetier(p) : !p.prenom && (p.femme ? "A woman, trade unknown" : "A man, trade unknown")].filter(Boolean).join(", ");
    const contenu = [texte, ...(p.connue ? [element("small", {}, resume(p) || "dates unknown")] : [])]; // vivant : rien d’autre que son prénom
    lignes.push(element("li", {}, p === v || !p.connue ? element("p", {}, element("span", {}, ...contenu)) : element("button", { type: "button", onclick: () => choisir(p) }, ...contenu)));
  }
  fermer();
  lignes.push(element("li", {}, element("p", {}, toi ? "Toi" : NOUS ? "Nous" : "Me")));
  return element("section", {}, element("h3", {}, toi ? "Jusqu’à toi" : NOUS ? "Jusqu’à nous" : "Down to me"), element("ol", { class: "lignee" }, ...lignes));
}

/* Frères et sœurs, du plus âgé au plus jeune : version famille, jusqu'à la 6e génération. */
function fratrie(v) {
  const siens = window.FRATRIES?.[v.sosa];
  if (!siens) return null;
  const { connus, caches } = siens;
  const s = caches > 1 ? "s" : "";
  return element("section", {}, element("h3", {}, "Frères et sœurs"),
    connus.length > 0 && element("ul", { class: "fratrie" }, ...connus.map((f) => {
      const evenement = (mot, an, flou, ou) => (an || ou) && [mot, an && (flou ? `vers ${an}` : `en ${an}`), ou && `à ${ou}`].filter(Boolean).join(" ").replace(/ à Le /, " au ").replace(/ à Les /, " aux ");
      const accord = f.sexe === "F" ? "e" : "";
      const vie = [evenement(`né${accord}`, f.ne, f.neFlou, f.ou), evenement(`mort${accord}`, f.mort, f.mortFlou, f.ouMort)].filter(Boolean).join(", ");
      return element("li", {}, element("b", {}, f.prenom || "Prénom inconnu"), f.demi && element("em", {}, f.sexe === "F" ? "demi-sœur" : "demi-frère"),
        element("small", {}, [vie ? vie[0].toUpperCase() + vie.slice(1) : "Dates inconnues", f.metier].filter(Boolean).join(". ")));
    })),
    caches > 0 && element("p", { class: "fratrie-cachee" }, `${caches} ${connus.length ? `autre${s} ` : ""}personne${s} trop récente${s} ou mal datée${s} pour être décrite${s}.`));
}

function remplirFiche(v) {
  const toi = window.lienAvecToi?.(v.sosa, v.femme);
  const distance = v.generation - (toi ? MOI.recul : 0);
  const histoire = window.lienHistoire?.(v.sosa);
  const m = METIERS[v.metiers[0]];
  const [fichier, legende] = (v.femme && m?.imageF) || m?.image || [];
  const grave = window.FAMILLE?.gravures?.includes(v.sosa); // version famille : gravure si le fond est uni, sinon la vraie photo
  const image = grave && !window.FAMILLE.graves.includes(v.sosa) ? element("figure", { class: "grave" }, element("img", { class: "photo", src: `images/gravures/${v.sosa}.jpg`, alt: `Photo de ${v.prenom}` }))
    : grave ? element("figure", { class: "grave" }, element("img", { src: `images/gravures/${v.sosa}-grand.svg`, alt: `Portrait gravé de ${v.prenom}` }),
    v.photo && element("details", {}, element("summary", {}, "Voir la vraie photo"), element("img", { class: "photo", src: v.photo, alt: `Photo de ${v.prenom}`, loading: "lazy" })))
    : fichier && element("figure", {}, element("img", { src: `images/metiers/${fichier}`, alt: "" }), element("figcaption", {}, legende));
  const explications = v.metiers.filter((cle) => METIERS[cle]).map((cle) => element("p", {},
    v.metiers.length > 1 && element("strong", {}, `${nomMetier(v, cle)}. `), METIERS[cle].texte, " ",
    lien(wiki((v.femme && METIERS[cle].articleF) || METIERS[cle].article), "Read on Wikipedia"), element("small", { class: "chez-nous" }, dansLArbre(cle, v.metiers.length === 1))));
  $("fiche").replaceChildren(
    element("div", { class: "actions" }, element("button", { type: "button", onclick: fermer }, "Close")),
    ...[image,
      element("h2", { id: "f-titre" }, v.prenom || (v.metiers.length || v.exact ? nomMetier(v) : "Unknown")),
      element("p", { class: "generation-vie" }, element("b", {}, distance), element("span", {}, `generation${distance > 1 ? "s" : ""} before me`, element("small", {}, parente(v)))),
      histoire && element("p", {}, element("a", { class: "vers-histoire", href: histoire }, "Lire son histoire")),
      etatCivil(v), ...explications, vecu(v),
      (v.ne ?? v.mort) < 1550 && element("p", { class: "reserve" }, "This far back, baptism records are missing almost everywhere. This link is a lead, not proof."),
      fratrie(v), descendance(v), window.sectionOrigines?.(v.sosa),
      window.temoigner && element("button", { type: "button", class: "temoigner", onclick: () => temoigner(`${v.prenom ?? "une personne"}${v.ne ? `, né${v.femme ? "e" : ""} ${v.neFlou ? "vers" : "en"} ${v.ne}` : ""}`) }, "Je connais une histoire")].filter(Boolean));
}

/* Ferme la fiche et rend le focus à la liste, pour la navigation au clavier. */
function fermer() {
  choisir(null);
  $("liste").focus({ preventScroll: true });
  if (!grandEcran.matches) $("cadre").scrollIntoView({ block: "center" });
}

function choisir(v) {
  choisie = v;
  if (NOUS) history.replaceState(null, "", location.pathname + location.search + (v ? `#p${v.sosa}` : "")); // chaque fiche a son adresse
  $("metiers").hidden = Boolean(v);
  $("fiche").hidden = !v;
  if (!v) {
    filtrer();
    return;
  }
  remplirFiche(v);
  $("marge").scrollTop = 0;
  filtrer();
  $("fiche").focus({ preventScroll: true });
  if (!grandEcran.matches) $("fiche").scrollIntoView({ block: "start" });
  // Hors du cadre : la caméra recule jusqu'à la vue d'ensemble.
  if (v.lieu && vue !== VUES[0] && !scene.points.some((p) => p.v === v)) allerVers(VUES[0]);
}

/* --- Commandes --- */

function allerVers(v) {
  [...$("vues").children].forEach((b, i) => b.setAttribute("aria-pressed", String(VUES[i] === v)));
  changerVue($("cadre"), vue, v, () => scene.proj, (w) => { vue = w; dessinerFond(); });
}

function preparer() {
  $("total").textContent = "One dot, one ancestor whose trade is known.";
  $("vues").append(...VUES.map((v) => element("button", { type: "button", "aria-pressed": v === vue, onclick: () => allerVers(v) }, v.nom)));

  const pilules = (parent, choix, action) => $(parent).append(...choix.map(([cle, nom]) =>
    element("button", { type: "button", "data-cle": cle, onclick: () => action(cle || null) }, nom)));
  pilules("sexes", [["", "Everyone"], ["F", "Women"], ["M", "Men"]], (cle) => { sexe = cle; filtrerMetier(null, null); });
  const noms = window.PRENOMS;
  pilules("cotes", [["", "Both sides"], ["paternel", noms ? `${noms[0]} et ${noms[1]}` : "Father’s"], ["maternel", noms ? `${noms[2]} et ${noms[3]}` : "Mother’s"]],
    (cle) => { cote = cle; filtrerMetier(null, null); });
  $("cotes").hidden = Boolean(window.COTE); // version famille : le côté se choisit déjà dans le menu
  $("groupes").append(...[["", { nom: "All", couleur: "var(--encre)" }], ...Object.entries(GROUPES)].map(([cle, { nom, couleur }]) =>
    element("li", {}, element("button", { type: "button", "data-cle": cle, onclick: () => filtrerMetier(cle || null, null) },
      element("img", { src: `images/metiers/${VIGNETTES[cle]}`, alt: "" }),
      element("span", {}, element("b", {}, nom), element("small", {})),
      element("i", { style: `background:${couleur}`, "aria-hidden": "true" })))));

  $("hasard").addEventListener("click", () => {
    const choix = decouvrir.filter((v) => passe(v) && v !== choisie);
    if (choix.length) choisir(choix[Math.floor(Math.random() * choix.length)]);
  });
  $("liste").addEventListener("change", (e) => { if (e.target.value) choisir(vies[e.target.value]); });
  $("carte").addEventListener("pointermove", (e) => decrire(plusProche(e)));
  $("carte").addEventListener("pointerleave", () => decrire(null));
  $("carte").addEventListener("click", (e) => { const p = plusProche(e); if (p) choisir(p.v); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && choisie) fermer(); });

  dessinerFond();
  const ouvrirAdresse = () => { // « #p22 » : la fiche demandée par un lien ou par la recherche
    const v = vies.find((x) => `#p${x.sosa}` === location.hash);
    if (v?.prenom && v !== choisie) choisir(v); // sans prénom : personne vivante ou inconnue
  };
  ouvrirAdresse();
  addEventListener("hashchange", ouvrirAdresse);
  let attente;
  let largeur = $("cadre").clientWidth;
  new ResizeObserver(() => {
    if (largeur === $("cadre").clientWidth) return;
    clearTimeout(attente);
    attente = setTimeout(() => { largeur = $("cadre").clientWidth; dessinerFond(); }, 100);
  }).observe($("cadre"));
}

if (window.VIES) preparer();
else $("total").textContent = "The data is missing.";
