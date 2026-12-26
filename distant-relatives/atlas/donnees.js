"use strict";

/* Données : window.STATS, produit par scripts/preparer_stats.py (aucune identité).
   Version famille : les mêmes chiffres pour un seul côté, si on en a choisi un. */
const STATS = window.STATS_COTES?.[window.COTE] ?? window.STATS;
const UN_COTE = STATS && STATS !== window.STATS;
const pourcent = (n) => `${Math.round(n)}%`;

function html(tag, proprietes = {}, ...enfants) {
  const element = Object.assign(document.createElement(tag), proprietes);
  element.append(...enfants);
  return element;
}

/* --- Paysage d'ouverture : un décor, dont le bas se défait comme une aquarelle --- */
function dessinerOuverture() {
  const racine = $("paysage");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  const tirer = hasard(62);
  let terre = `M-20 -20H${largeur + 20}V${hauteur * 0.7}`;
  for (let x = largeur; x > -20; x -= 9) {
    const vague = Math.sin(x / 170) * 0.07 + Math.sin(x / 47 + 1) * 0.03;
    terre += `L${x} ${(hauteur * (0.74 + vague) + tirer() * 12).toFixed(1)}`;
  }
  terre += "L-20 0Z";
  const riviere = `M${largeur * 0.62} -10C${largeur * 0.5} ${hauteur * 0.3} ${largeur * 0.78} ${hauteur * 0.45} ${largeur * 0.66} ${hauteur}`;
  const villages = [[0.52, 0.3, 40], [0.72, 0.5, 62], [0.86, 0.26, 46], [0.93, 0.56, 34]]
    .map(([x, y, h]) => ({ x: x * largeur, y: y * hauteur, h, r: h }));
  peindrePaysage(racine, { largeur, hauteur, terre, fleuves: riviere, occupes: villages, densite: 1.4 });
  if (largeur < 700) return; // sur mobile, le titre passe sous le paysage : pas la place
  for (const { x, y, h } of villages) {
    svg("use", { href: "#clocher", x: x - h / 2, y: y - h / 2, width: (h * 28) / 32, height: h }, racine);
  }
}

/* --- Éventail : génération = anneau, numéro Sosa = position dans l'anneau --- */
const OUVERTURE = 240; // degrés
const CENTRE = 46;
const ANNEAU = 44;

function secteur(numero) {
  // Un seul côté : l'éventail part de ce parent, donc 2 (ou 3) devient 1, 4 et 5 deviennent 2 et 3…
  const sosa = UN_COTE ? numero - 2 ** (Math.floor(Math.log2(numero)) - 1) * (window.COTE === "paternel" ? 1 : 2) : numero;
  const generation = Math.floor(Math.log2(sosa));
  const total = 2 ** generation;
  const rang = sosa - total;
  const angle = (part) => ((part * OUVERTURE - OUVERTURE / 2 - 90) * Math.PI) / 180;
  const [a, b] = [angle(rang / total), angle((rang + 1) / total)];
  const [r1, r2] = [CENTRE + (generation - 1) * ANNEAU, CENTRE + generation * ANNEAU];
  const point = (r, t) => `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
  const grand = b - a > Math.PI ? 1 : 0;
  return {
    generation: UN_COTE ? generation + 1 : generation,
    d: `M${point(r1, a)}A${r1} ${r1} 0 ${grand} 1 ${point(r1, b)}L${point(r2, b)}` +
       `A${r2} ${r2} 0 ${grand} 0 ${point(r2, a)}Z`,
  };
}

function dessinerEventail() {
  const { cases } = STATS.eventail;
  const racine = $("eventail");
  const rayon = CENTRE + (UN_COTE ? 9 : 10) * ANNEAU + 2;
  racine.setAttribute("viewBox", `${-rayon} ${-rayon} ${2 * rayon} ${1.5 * rayon + 4}`);
  svg("circle", { class: "centre", r: CENTRE - 6 }, racine);
  const regions = STATS.regions.map(() => []);
  const consigne = "Hover over or tap a cell, or choose a region from the list.";
  const detail = $("detail-eventail");
  detail.textContent = consigne;

  for (const [sosa, region, decennie] of cases) {
    if (sosa === 1 || (UN_COTE && sosa < 4)) continue;
    const { generation, d } = secteur(sosa);
    const trace = svg("path", { d, "stroke-width": generation < 7 ? 2 : generation < 9 ? 1 : 0.3 }, racine);
    let texte;
    if (region === null) {
      trace.setAttribute("class", "masque");
      texte = "details not shown (recent or undated person)";
    } else {
      trace.setAttribute("fill", `var(--r${region})`);
      regions[region].push(trace);
      texte = STATS.regions[region] + (decennie ? `, born between ${decennie} and ${decennie + 9}` : "");
    }
    const cote = Math.floor(sosa / 2 ** (generation - 1)) === 2 ? "father’s" : "mother’s";
    const montrer = () => { detail.textContent = `Generation ${generation}, ${cote} side: ${texte}.`; };
    trace.addEventListener("mouseenter", montrer);
    trace.addEventListener("click", montrer);
  }
  racine.addEventListener("mouseleave", () => { detail.textContent = consigne; });

  // Les régions par effectif ; « ailleurs » et « inconnu » restent à la fin.
  const ordre = regions.map((_, i) => i).filter((i) => regions[i].length);
  const fin = STATS.regions.length - 2;
  ordre.sort((a, b) => (a >= fin) - (b >= fin) || (a >= fin ? a - b : regions[b].length - regions[a].length));
  $("regions").append(...ordre.map((i) => {
    const pastille = html("i");
    pastille.style.background = `var(--r${i})`;
    const bouton = html("button", { type: "button" }, pastille,
      html("span", { textContent: STATS.regions[i] }), html("b", { textContent: regions[i].length }));
    bouton.setAttribute("aria-pressed", "false");
    bouton.addEventListener("click", () => {
      const actif = bouton.getAttribute("aria-pressed") !== "true";
      for (const autre of $("regions").querySelectorAll("button")) autre.setAttribute("aria-pressed", "false");
      bouton.setAttribute("aria-pressed", String(actif));
      racine.classList.toggle("filtre", actif);
      regions.forEach((traces, r) => traces.forEach((t) => t.classList.toggle("actif", actif && r === i)));
    });
    return html("li", {}, bouton);
  }));
}

/* --- Générations --- */
function remplirGenerations() {
  const lignes = STATS.eventail.generations.map(([connus, distincts, possible], g) => ({ g, connus, distincts, possible })).slice(1);
  $("generations").append(...lignes.map(({ g, connus, possible }) => {
    const part = (100 * connus) / possible;
    const barre = html("i");
    barre.style.width = `${part}%`;
    const entete = html("th", { textContent: g, scope: "row" });
    return html("tr", {}, entete, html("td", { textContent: nombre(connus) }),
      html("td", {}, html("div", { className: "jauge" }, html("span", {}, barre), html("span", { textContent: pourcent(part) }))));
  }));
  const completes = lignes.filter((l) => l.connus === l.possible).at(-1);
  const derniere = lignes.at(-1);
  const doubles = derniere.connus - derniere.distincts;
  $("texte-trous").textContent =
    `No empty cell up to generation ${completes.g}. In generation ${derniere.g}, ${nombre(derniere.connus)} ancestors are known ` +
    `out of ${nombre(derniere.possible)} possible. ` +
    (doubles ? `${doubles} of these cells repeat someone who is already there: distant cousins got married. ` : "") +
    "The number of places doubles with each generation; the records do not.";
}

/* --- Prénoms --- */
function dessinerPrenoms() {
  const parts = (sexe, comptes) => comptes.map((n, i) => (100 * n) / STATS.prenoms[sexe].totaux[i]);
  const tous = ["F", "M"].flatMap((s) => STATS.prenoms[s].noms.flatMap(([, c]) => parts(s, c)));
  const maximum = Math.max(...tous);
  const fin = STATS.periodes.at(-1) + 50;
  for (const sexe of ["F", "M"]) {
    $(`prenoms-${sexe}`).append(...STATS.prenoms[sexe].noms.map(([nom, comptes]) => {
      const valeurs = parts(sexe, comptes);
      const pic = valeurs.indexOf(Math.max(...valeurs));
      const barres = html("div", { className: "barres" }, ...valeurs.map((v, i) => {
        const barre = html("span", { title: `${STATS.periodes[i]}–${STATS.periodes[i] + 49}: ${pourcent(v)}` });
        barre.style.height = `${(v / maximum) * 85}%`; // 15 % réservés à l'étiquette
        if (i === pic) {
          barre.className = "pic";
          barre.append(html("b", { textContent: pourcent(v) }));
        }
        return barre;
      }));
      barres.setAttribute("aria-hidden", "true");
      const resume = valeurs.map((v, i) => `${STATS.periodes[i]}: ${pourcent(v)}`).join(", ");
      const bornes = html("div", { className: "bornes" },
        html("span", { textContent: STATS.periodes[0] }), html("span", { textContent: fin }));
      bornes.setAttribute("aria-hidden", "true");
      return html("li", {}, html("h4", { textContent: nom }), barres, bornes,
        html("p", { className: "lecteur", textContent: resume }));
    }));
  }
}

/* 100 points par sexe : trois prénoms colorés, les autres en creux (naissances 1700-1799). */
function dessinerCentaines() {
  const [de, a] = [STATS.periodes.indexOf(1700), STATS.periodes.indexOf(1750) + 1];
  const somme = (t) => t.slice(de, a).reduce((x, y) => x + y, 0);
  for (const sexe of ["F", "M"]) {
    const { noms, totaux } = STATS.prenoms[sexe];
    const parts = noms.map(([nom, c]) => ({ nom, n: Math.round((100 * somme(c)) / somme(totaux)) }))
      .sort((x, y) => y.n - x.n).slice(0, 3);
    parts.push({ nom: "other names", n: 100 - parts.reduce((t, p) => t + p.n, 0) });
    const grille = html("div", { className: "points" },
      ...parts.flatMap(({ n }, i) => Array.from({ length: n }, () => html("i", { className: `rang${i}` }))));
    grille.setAttribute("aria-hidden", "true");
    const liste = html("ul", {}, ...parts.map(({ nom, n }, i) =>
      html("li", {}, html("i", { className: `rang${i}` }), html("b", { textContent: n }), html("span", { textContent: nom }))));
    $(`cent-${sexe}`).append(grille, liste);
    if (sexe === "F") {
      const { nom, n } = parts[0];
      const part = n >= 57 ? `${["Six", "Seven", "Eight", "Nine", "Ten"][Math.round(n / 10) - 6]} women in ten are called` : n >= 42 ? "One woman in two is called" : n >= 28 ? "One woman in three is called" : "The most common name:";
      $("t-prenoms").textContent = `${part} ${nom}`;
    }
  }
}

/* --- Âges : tracés en pixels réels, donc redessinés si la largeur change --- */
function dessinerMariage() {
  const racine = $("mariage");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.replaceChildren();
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const [gauche, droite, bas] = [84, 12, 26];
  const [mini, maxi] = [18, 34];
  const x = (age) => gauche + ((age - mini) / (maxi - mini)) * (largeur - gauche - droite);
  for (let age = 20; age <= maxi; age += 5) {
    svg("line", { class: "grille", x1: x(age), x2: x(age), y1: 0, y2: hauteur - bas }, racine);
    svg("text", { x: x(age), y: hauteur - 6, "text-anchor": "middle" }, racine, age);
  }
  const pas = (hauteur - bas) / STATS.periodes.length;
  const resume = [];
  STATS.periodes.forEach((periode, i) => {
    const y = pas * (i + 0.5);
    svg("text", { x: 0, y: y + 4 }, racine, `${periode}–${periode + 49}`);
    for (const [sexe, classe, ecart] of [["F", "femmes", -7], ["M", "hommes", 7]]) {
      const [effectif, q1, mediane, q3] = STATS.ages.mariage[sexe][i];
      if (mediane === null) continue;
      svg("line", { class: `etendue ${classe}`, x1: x(q1), x2: x(q3), y1: y + ecart, y2: y + ecart }, racine);
      const point = svg("circle", { class: `point ${classe}`, cx: x(mediane), cy: y + ecart, r: 5.5 }, racine);
      svg("title", {}, point, `${mediane} (${effectif} people)`);
      resume.push(`${periode} ${sexe === "F" ? "women" : "men"} ${mediane}`);
    }
  });
  racine.setAttribute("aria-label", `Median age at first marriage, by period of birth: ${resume.join(", ")}.`);
}

function mediane(valeurs) {
  const v = [...valeurs].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function dessinerVies() {
  const racine = $("vies");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.replaceChildren();
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const [gauche, droite, haut, bas] = [30, 34, 8, 26];
  const x = (an) => gauche + ((an - 1600) / 300) * (largeur - gauche - droite);
  const y = (age) => hauteur - bas - (age / 105) * (hauteur - bas - haut);
  for (let age = 0; age <= 100; age += 25) {
    svg("line", { class: "grille", x1: gauche, x2: largeur - droite, y1: y(age), y2: y(age) }, racine);
    svg("text", { x: gauche - 6, y: y(age) + 4, "text-anchor": "end" }, racine, age);
  }
  for (let an = 1600; an <= 1900; an += 100) {
    svg("text", { x: x(an), y: hauteur - 6, "text-anchor": "middle" }, racine, an);
  }
  const { vies } = STATS.ages;
  for (const [an, age] of vies) svg("circle", { class: "vie", cx: x(an).toFixed(1), cy: y(age).toFixed(1), r: 2.6 }, racine);
  const points = [];
  for (let an = 1600; an < 1900; an += 50) {
    const groupe = vies.filter(([n]) => n >= an && n < an + 50).map(([, age]) => age);
    if (groupe.length >= 10) points.push([an + 25, mediane(groupe)]);
  }
  svg("path", { class: "ligne-mediane", d: `M${points.map(([an, age]) => `${x(an)} ${y(age)}`).join("L")}` }, racine);
  const [dernierAn, dernierAge] = points.at(-1);
  svg("text", { class: "valeur-mediane", x: x(dernierAn) + 6, y: y(dernierAge) + 4 }, racine, Math.round(dernierAge));
  racine.setAttribute("aria-label",
    `Age at death of ${vies.length} people born between 1600 and 1900. Median: ${Math.round(points[0][1])} at the start, ` +
    `${Math.round(dernierAge)} at the end.`);
}

/* Un point par personne, empilé par tranche de dix ans d'âge au décès. */
function dessinerDeces() {
  const racine = $("deces");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.replaceChildren();
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const tranches = Array(10).fill(0); // la dernière réunit les 90 ans et plus
  for (const [, age] of STATS.ages.vies) tranches[Math.min(9, Math.floor(age / 10))] += 1;
  const [haut, bas] = [28, 30];
  const l = largeur / 10;
  const maximum = Math.max(...tranches);
  let parRang = 1; // points par ligne : le plus petit nombre qui tienne en hauteur
  while ((Math.ceil(maximum / parRang) * l * 0.88) / parRang > hauteur - haut - bas) parRang += 1;
  const pas = (l * 0.88) / parRang;
  tranches.forEach((n, t) => {
    const fort = t === 6 || t === 7;
    for (let i = 0; i < n; i++) {
      svg("circle", {
        class: fort ? "fort" : "faible", r: Math.min(5, pas * 0.4),
        cx: (t * l + l * 0.06 + ((i % parRang) + 0.5) * pas).toFixed(1),
        cy: (hauteur - bas - (Math.floor(i / parRang) + 0.5) * pas).toFixed(1),
      }, racine);
    }
    const x = (t + 0.5) * l;
    svg("text", { x, y: hauteur - 8, "text-anchor": "middle" }, racine, t === 9 ? "90+" : largeur < 600 ? t * 10 : `${t * 10}–${t * 10 + 9}`);
    const sommet = hauteur - bas - Math.ceil(n / parRang) * pas - 8;
    if (fort) svg("text", { class: "extreme", x, y: sommet, "text-anchor": "middle" }, racine, n);
  });
  const total = STATS.ages.vies.length;
  $("texte-ages").textContent = `This is true of ${pourcent((100 * (tranches[6] + tranches[7])) / total)} of the ${nombre(total)} people whose age at death is known. Half of them lived past ${Math.round(STATS.ages.mediane)}.`;
  racine.setAttribute("aria-label", tranches.map((n, t) => `${t * 10}${t === 9 ? " and over" : " to " + (t * 10 + 9)}: ${n}`).join(", "));
}

/* --- Chiffres clés --- */
function remplirRecords() {
  const { couples: c, communes, doyen, eventail } = STATS;
  const fiches = [[nombre(eventail.total), "ancestors found so far"], [nombre(communes), "towns and villages where they were born, married or died"],
    [`${doyen} years`, "the oldest verified age"], c && [`${c.duree_max} years`, "the longest marriage"], c && [nombre(c.jean_marie), "couples where a Jean marries a Marie"]];
  $("records").append(...fiches.filter(Boolean).map(([valeur, nom]) => html("div", {}, html("dt", { textContent: nom }), html("dd", { textContent: valeur }))));
}

/* --- Combien étaient en vie en même temps : une aire, avec quelques dates connues pour se situer --- */
const DATES = [[1515, "Battle of Marignano"], [1643, "Louis XIV becomes king"], [1789, "French Revolution"], [1914, "First World War"]];
function dessinerVivants() {
  const { vivants } = STATS;
  const racine = $("vivants");
  const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
  racine.replaceChildren();
  racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
  const [haut, bas] = [56, 26];
  const [debut, fin] = [vivants[0][0], vivants.at(-1)[0]];
  const sommet = vivants.reduce((a, b) => (b[1] > a[1] ? b : a));
  const x = (an) => 4 + ((an - debut) / (fin - debut)) * (largeur - 8);
  const y = (n) => hauteur - bas - (n / sommet[1]) * (hauteur - haut - bas);
  svg("path", { class: "aire", d: `M${x(debut)} ${y(0)}${vivants.map(([an, n]) => `L${x(an).toFixed(1)} ${y(n).toFixed(1)}`).join("")}L${x(fin)} ${y(0)}Z` }, racine);
  for (let an = 1500; an <= 1900; an += 100) svg("text", { x: x(an), y: hauteur - 6, "text-anchor": an === 1500 ? "start" : "middle" }, racine, an);
  const vers = (an) => vivants.find(([a]) => a === Math.round(an / 10) * 10)[1];
  for (const [an, nom] of DATES) {
    const n = vers(an);
    const hautTexte = y(n) - 26;
    const place = an < 1550 || (an > sommet[0] && an < 1850) ? "start" : "end"; // le nom s'écrit du côté où la pente descend
    svg("line", { class: "repere", x1: x(an), x2: x(an), y1: y(n), y2: hautTexte + 6 }, racine);
    svg("text", { x: x(an), y: hautTexte, "text-anchor": place }, racine, largeur < 600 ? an : `${an}, ${nom}`);
  }
  svg("image", { href: "../images/etoiles/grande.webp", x: x(sommet[0]) - 24, y: y(sommet[1]) - 24, width: 48, height: 48 }, racine);
  svg("text", { class: "extreme", x: x(sommet[0]), y: y(sommet[1]) - 28, "text-anchor": "middle" }, racine, `${sommet[0]}: ${nombre(sommet[1])}`);
  $("t-vivants").textContent = `In ${sommet[0]}, at least ${nombre(sommet[1])} of my ancestors were alive at the same time`;
  $("texte-vivants").textContent = `Then the number drops: the closer to me, the fewer ancestors I have. ${UN_COTE ? "De ce côté : deux grands-parents, quatre arrière-grands-parents, huit à la génération d’avant…" : "Two parents, four grandparents, eight great-grandparents…"}`;
  racine.setAttribute("aria-label", vivants.filter(([an]) => an % 50 === 0).map(([an, n]) => `${an}: ${n}`).join(", "));
}

/* --- Couples : 100 points, un par couple --- */
function remplirCouples() {
  const c = STATS.couples;
  if (!c) return;
  const part = Math.round((100 * c.proches) / c.distances);
  $("texte-couples").textContent = `${part} couples in 100 were born less than 15 km apart: a day’s walk, there and back. ` +
    `They were often close in age, usually ${c.ecart} years apart. And half of the marriages lasted more than ${c.duree} years, until one of them died.`;
  $("voisins").append(...Array.from({ length: 100 }, (_, i) => html("i", { className: i < part ? "pres" : "" })));
  $("note-couples").textContent = `1 dot = 1 couple in 100. In red, born less than 15 km apart. Based on ${nombre(c.distances)} couples for distance and ${nombre(c.durees)} for length of marriage.`;
}

/* --- Saisons --- */
const NOMS_MOIS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const JOURS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/* Écart en % avec ce que donnerait une répartition égale sur tous les jours. */
function ecarts(comptes) {
  const total = comptes.reduce((a, b) => a + b, 0);
  return comptes.map((n, i) => (total ? 100 * (n / ((total * JOURS[i]) / 365.25) - 1) : 0));
}

const signe = (v) => `${v > 0 ? "+" : "−"}${pourcent(Math.abs(v))}`;
/* Rangs des mois, du plus haut au plus bas. */
const classer = (v) => v.map((_, i) => i).sort((a, b) => v[b] - v[a]);

function dessinerSaisons() {
  const series = Object.entries(STATS.saisons).map(([cle, comptes]) => [cle, comptes, ecarts(comptes)]);
  const tous = series.flatMap(([, , v]) => v);
  const [mini, maxi] = [Math.min(...tous), Math.max(...tous)];
  for (const [cle, comptes, valeurs] of series) {
    const racine = $(`s-${cle}`);
    const [largeur, hauteur] = [racine.clientWidth, racine.clientHeight];
    racine.replaceChildren();
    racine.setAttribute("viewBox", `0 0 ${largeur} ${hauteur}`);
    const [haut, bas] = [20, 40]; // place des étiquettes et des initiales de mois
    const y = (v) => haut + ((maxi - v) / (maxi - mini)) * (hauteur - haut - bas);
    const pas = largeur / 12;
    const rangs = classer(valeurs);
    const n = cle === "mariage" ? 2 : 1; // les mariages ont deux pics et deux creux
    const reperes = [...rangs.slice(0, n), ...rangs.slice(-n)];
    valeurs.forEach((v, i) => {
      const barre = svg("rect", {
        class: v >= 0 ? "plus" : "moins", x: i * pas + 1, width: pas - 2,
        y: Math.min(y(0), y(v)), height: Math.max(1, Math.abs(y(v) - y(0))),
      }, racine);
      svg("title", {}, barre, `${NOMS_MOIS[i]}: ${signe(v)} (${comptes[i]})`);
      svg("text", { x: (i + 0.5) * pas, y: hauteur - 6, "text-anchor": "middle" }, racine, NOMS_MOIS[i][0].toUpperCase());
      if (reperes.includes(i)) {
        const x = Math.min(largeur - 22, Math.max(22, (i + 0.5) * pas));
        svg("text", { class: "extreme", x, y: v >= 0 ? y(v) - 5 : y(v) + 15, "text-anchor": "middle" }, racine, signe(v));
      }
    });
    svg("line", { class: "axe", x1: 0, x2: largeur, y1: y(0), y2: y(0) }, racine);
    racine.setAttribute("aria-label", valeurs.map((v, i) => `${NOMS_MOIS[i]} ${signe(v)}`).join(", "));
  }
}

function preparerSaisons() {
  $("saisons").hidden = false;
  const { mariage, naissance, deces } = STATS.saisons;
  const total = (t) => nombre(t.reduce((a, b) => a + b, 0));
  const mois = (comptes, rang) => {
    const v = ecarts(comptes);
    const i = classer(v).at(rang);
    return { i, nom: NOMS_MOIS[i], ecart: signe(v[i]) };
  };
  const [pic1, pic2, creux2, creux1] = [0, 1, -2, -1].map((rang) => mois(mariage, rang));
  const naissances = mois(naissance, 0);
  $("texte-saisons").textContent =
    `Most weddings are in ${pic1.nom} (${pic1.ecart}) and ${pic2.nom} (${pic2.ecart}), ` +
    `very few in ${creux1.nom} (${creux1.ecart}) and ${creux2.nom} (${creux2.ecart}). ` +
    `Births peak in ${naissances.nom}, so babies were conceived around ${NOMS_MOIS[(naissances.i + 3) % 12]}. ` +
    `Deaths are highest in ${mois(deces, 0).nom} and lowest in ${mois(deces, -1).nom}.`;
  $("effectifs").textContent =
    `${total(mariage)} weddings, ${total(naissance)} births or baptisms and ${total(deces)} deaths, from 1600 to 1899.`;
}

if (STATS) {
  if (STATS.saisons) preparerSaisons();
  $("total").textContent = nombre(STATS.eventail.total);
  $("porteurs").textContent = STATS.porteurs;
  if (UN_COTE) {
    const [a, b] = window.PRENOMS.slice(window.COTE === "paternel" ? 0 : 2);
    const [gauche, droite] = document.querySelectorAll(".cotes-famille span");
    [gauche.textContent, droite.textContent] = [`Côté de ${a}`, `Côté de ${b}`];
    $("t-eventail").nextElementSibling.textContent = `Au centre, l’enfant de ${a} et ${b}. Chaque anneau remonte d’une génération, jusqu’à la dixième avant moi : une case par ancêtre, colorée selon son lieu de naissance ou, à défaut, de décès.`;
  }
  dessinerEventail();
  remplirGenerations();
  dessinerPrenoms();
  dessinerCentaines();
  dessinerDeces();
  remplirRecords();
  dessinerVivants();
  remplirCouples();
  const redessiner = () => {
    dessinerDeces();
    dessinerVivants();
    // Un graphique replié n'a pas de taille : il se dessine à l'ouverture.
    if ($("vies").clientWidth) { dessinerMariage(); dessinerVies(); }
    if ($("s-mariage").clientWidth) dessinerSaisons();
  };
  let attente;
  new ResizeObserver(() => {
    clearTimeout(attente);
    attente = setTimeout(redessiner, 100);
  }).observe($("deces").parentElement);
  for (const d of document.querySelectorAll("details")) d.addEventListener("toggle", redessiner);
} else {
  $("detail-eventail").textContent =
    "The data is missing.";
}
