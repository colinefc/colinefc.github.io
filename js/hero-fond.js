/**
 * Hero : fond marin, derrière le dessin. Des groupes de créatures (tirés au hasard) traversent
 * lentement le fond, et des taches blanches irrégulières remontent.
 *  - une « créature » est un groupe : un banc géant (le même dessin répété), un trio de poissons,
 *    un poisson seul, une ou plusieurs méduses. Le groupe se déplace d'un bloc ; chaque membre
 *    flotte et dérive un peu à son rythme, pour que ça ne fasse pas « collé » ;
 *  - profondeur au hasard : plus c'est loin, plus c'est petit, pâle, lent, et peu sensible à
 *    la souris (perspective atmosphérique + parallaxe) ;
 *  - déplacements : Web Animations API (element.animate), calculés par le navigateur ;
 *  - le bouton pause fige tout ; « Réduire les animations » : rien n'est ajouté ;
 *  - hors de l'écran ou onglet caché : on n'ajoute plus rien.
 */
(() => {
  const hero = document.querySelector(".hero");
  const fond = document.querySelector(".hero__fond");
  if (!hero || !fond || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const D = "img/hero/creatures/";
  // Dessins des poissons : sens du regard et proportions (largeur en px à la profondeur 1, hero de 1400 px)
  const POISSONS = [
    { src: D + "poisson-raye.webp", l: 130 },
    { src: D + "poisson-vert.webp", l: 118 },
    { src: D + "poisson-petit.webp", l: 88 },
  ];
  const MEDUSES = [D + "meduse.webp", D + "meduse-2.webp", D + "meduse-3.webp"];
  const dessin = document.querySelector(".hero__dessin");

  const petitEcran = matchMedia("(max-width: 47.99em)").matches;
  const MAX_GROUPES = petitEcran ? 3 : 5;
  const MAX_GAUCHE = petitEcran ? 2 : 3;      // méduses en plus, réservées à la zone vide à gauche de la fille
  const MAX_TACHES = petitEcran ? 8 : 20;            // moins d'éléments animés : plus fluide, surtout sur téléphone
  const MAX_PARTICULES = petitEcran ? 8 : 22;
  const MAX_TOURBILLON = petitEcran ? 14 : 34;       // petites taches des tourbillons

  const hasard = (min, max) => min + Math.random() * (max - min);
  const unDe = (liste) => liste[Math.floor(Math.random() * liste.length)];
  const enPause = () => hero.hasAttribute("data-pause");
  const echelle = () => Math.min(1.3, Math.max(0.6, fond.clientWidth / 1400));
  let visible = true;

  function animer(el, images, duree, avance) {
    const anim = el.animate(images, { duration: duree, easing: "linear" });
    anim.currentTime = avance * duree;      // avance > 0 : déjà en route (pour ne pas avoir un fond vide au chargement)
    anim.onfinish = () => el.remove();
    if (enPause()) anim.pause();
  }

  /* ---------- Les groupes : chacun renvoie ses membres { src, x, y, l, r } en px (profondeur 1) ----------
     r = hauteur / largeur du dessin (sert à calculer la taille du groupe) */
  const GROUPES = [
    { // banc lointain et pâle : 3 ou 4 fois le dessin, en nuage
      nom: "banc", poids: 1, prof: [0.3, 0.45], duree: [80, 100], mouvement: "nage", regarde: "gauche",
      membres: () => nuage(D + "banc-clair.webp", 4 + Math.round(Math.random()), 1300, 0.34),
    },
    { // banc sombre, plus proche
      nom: "banc", poids: 1, prof: [0.45, 0.65], duree: [65, 85], mouvement: "nage", regarde: "droite",
      membres: () => nuage(D + "banc-sombre.webp", 3 + Math.round(Math.random()), 1250, 0.33),
      filtre: "brightness(.45) saturate(1.6)",   // silhouettes sombres, comme dans les références
    },
    { // les trois poissons ensemble, chacun d'une taille un peu différente
      nom: "trio", poids: 2, prof: [0.55, 1], duree: [28, 40], mouvement: "nage", regarde: "gauche",
      membres: () => {
        const f = hasard(0.7, 1.15);
        return [[0, 0], [150, 95], [20, 175]].map(([x, y], i) => ({
          src: POISSONS[i].src, l: POISSONS[i].l * f * hasard(0.85, 1.15),
          x: (x + hasard(-25, 25)) * f, y: (y + hasard(-15, 15)) * f,
        }));
      },
    },
    { // un poisson seul, taille et vitesse très variables
      nom: "solo", poids: 3, prof: [0.4, 1], duree: [16, 40], mouvement: "nage", regarde: "gauche",
      membres: () => { const p = unDe(POISSONS); return [{ src: p.src, l: p.l * hasard(0.65, 1.4), x: 0, y: 0 }]; },
    },
    { // une à trois méduses qui remontent ensemble
      nom: "meduses", poids: 2, prof: [0.35, 0.9], duree: [45, 65], mouvement: "monte",
      membres: () => Array.from({ length: unDe([1, 1, 2, 3]) }, (_, i) => ({
        src: unDe(MEDUSES), l: hasard(85, 170), x: i * hasard(110, 190), y: i * hasard(-60, 160), r: 1.3,
        miroirH: Math.random() < 0.5,
      })),
    },
    { // longue colonne : toutes les méduses (et parfois l'essaim) empilées, qui montent très lentement
      nom: "colonne", poids: 0, prof: [0.35, 0.75], duree: [100, 140], mouvement: "monte",
      membres: () => colonne(),
    },
    { // l'essaim : beaucoup de méduses dessinées ensemble, il monte lentement (seulement à gauche)
      nom: "essaim", poids: 0, prof: [0.35, 0.6], duree: [70, 90], mouvement: "monte",
      membres: () => [{ src: D + "essaim-meduses.webp", l: hasard(480, 680), x: 0, y: 0, r: 1.35, miroirH: Math.random() < 0.5 }],
    },
  ];
  // n copies d'un banc, décalées en diagonale, certaines retournées verticalement : un banc géant
  function nuage(src, n, l, ratio) {
    return Array.from({ length: n }, (_, i) => ({
      src, l: l * hasard(0.8, 1.1), x: i * l * hasard(0.4, 0.55), y: hasard(-1, 1) * l * ratio,
      miroir: i % 2 === 1,
    }));
  }
  // Colonne de 7 à 12 méduses de tailles variées, un peu décalées à gauche et à droite
  function colonne() {
    const membres = [];
    let y = 0;
    const n = 7 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const essaim = i > 1 && Math.random() < 0.15;
      const l = essaim ? hasard(280, 400) : hasard(55, 150);
      const r = essaim ? 1.35 : 1.3;
      membres.push({ src: essaim ? D + "essaim-meduses.webp" : unDe(MEDUSES), l, r, x: hasard(-70, 70) - l / 2, y, miroirH: Math.random() < 0.5 });
      y += l * r * hasard(0.45, 0.85);            // elles se chevauchent un peu : une colonne, pas une file
    }
    const minX = Math.min(...membres.map((m) => m.x));
    return membres.map((m) => ({ ...m, x: m.x - minX }));
  }
  function tirer(liste) {                // tirage pondéré : poids 3 sort 3 fois plus que poids 1
    let n = Math.random() * liste.reduce((t, g) => t + g.poids, 0);
    return liste.find((g) => (n -= g.poids) < 0) ?? liste[0];
  }

  // Bord droit de la zone vide à gauche de la fille (en px du fond) : suit la place réelle du dessin
  function zoneGauche() {
    const r = dessin.getBoundingClientRect(), f = fond.getBoundingClientRect();
    return Math.max(fond.clientWidth * 0.22, r.left - f.left + r.width * 0.15);
  }

  // gauche = true : un groupe de méduses (ou l'essaim) qui monte dans la zone vide à gauche
  function creature(avance = 0, gauche = false) {
    const occupe = (nom) => fond.querySelector(`.creature--${nom}`);
    let g;
    if (gauche) {
      if (fond.querySelectorAll(".creature--a-gauche").length >= MAX_GAUCHE) return;
      // le nom est tiré UNE fois avant la recherche (sinon un nouveau tirage par groupe testé : parfois aucun ne correspond)
      const de = Math.random();
      const nom = de < 0.4 && !occupe("colonne") ? "colonne" : de < 0.55 && !occupe("essaim") ? "essaim" : "meduses";
      g = GROUPES.find((x) => x.nom === nom);
    } else {
      if (fond.querySelectorAll(".creature:not(.creature--a-gauche)").length >= MAX_GROUPES) return;
      g = tirer(GROUPES.filter((x) => !(x.nom === "banc" && occupe("banc")) && !(x.nom === "trio" && occupe("trio"))));
    }
    const prof = hasard(...g.prof), k = prof * echelle();
    const W = fond.clientWidth, H = fond.clientHeight;

    // Membres mis à l'échelle ; boîte englobante du groupe
    const membres = g.membres().map((m) => ({ ...m, x: m.x * k, y: m.y * k, l: m.l * k }));
    const minY = Math.min(...membres.map((m) => m.y));
    const larg = Math.max(...membres.map((m) => m.x + m.l));
    const haut = Math.max(...membres.map((m) => m.y - minY + m.l * (m.r ?? 0.6)));

    const el = document.createElement("div");
    el.className = `creature creature--${g.mouvement} creature--${g.nom}`;
    el.classList.toggle("creature--a-gauche", gauche);
    el.style.setProperty("--prof", prof.toFixed(2));
    // les lointaines s'effacent dans le bleu (les bancs, déjà pâles, un peu moins)
    el.style.opacity = (g.nom === "banc" ? 0.65 + 0.35 * prof : 0.35 + 0.65 * prof).toFixed(2);
    if (g.filtre) el.style.filter = g.filtre;
    el.style.zIndex = Math.round(prof * 10);              // les proches passent devant les lointaines
    const versGauche = Math.random() < 0.5;
    const retourne = g.mouvement === "nage" && versGauche !== (g.regarde === "gauche");

    for (const m of membres) {
      const membre = document.createElement("div");
      membre.className = "creature__membre";
      Object.assign(membre.style, { left: `${m.x}px`, top: `${m.y - minY}px`, width: `${m.l}px` });
      membre.style.setProperty("--duree-flot", `${hasard(2.5, 4.5).toFixed(1)}s`);
      const img = new Image();
      img.src = m.src;
      img.alt = "";
      // Miroir sur le membre (pas sur l'<img>) : l'animation « pulser » des méduses anime déjà le scale de l'image.
      // retourne : le poisson regarde où il va ; miroirH : méduse inversée au hasard ; miroir : banc retourné.
      membre.style.scale = `${(retourne ? -1 : 1) * (m.miroirH ? -1 : 1)} ${m.miroir ? -1 : 1}`;
      // Poissons : légère inclinaison au hasard, ils ne nagent pas tous à l'horizontale
      if (g.mouvement === "nage" && g.nom !== "banc") membre.style.rotate = `${hasard(-8, 8).toFixed(1)}deg`;
      membre.append(img);
      el.append(membre);
      // Chaque membre dérive un peu autour de sa place : le groupe « respire »
      if (membres.length > 1) {
        const a = membre.animate(
          [{ transform: "translate(0, 0)" }, { transform: `translate(${hasard(-30, 30) * k}px, ${hasard(-18, 18) * k}px)` }],
          { duration: hasard(5000, 9000), direction: "alternate", iterations: Infinity, easing: "ease-in-out" });
        if (enPause()) a.pause();
      }
    }
    fond.append(el);

    // Trajet du groupe ; les lointains vont moins vite
    const duree = (hasard(...g.duree) / (0.5 + 0.5 * prof)) * 1000;
    let images;
    if (g.mouvement === "nage") {
      const y = hasard(0.02, 0.6) * H - haut * 0.3, derive = hasard(-0.08, 0.08) * H;
      const [x0, x1] = versGauche ? [W + 20, -larg - 20] : [-larg - 20, W + 20];
      images = [{ transform: `translate(${x0}px, ${y}px)` }, { transform: `translate(${x1}px, ${y + derive}px)` }];
    } else {
      const x = gauche ? hasard(0, Math.max(10, zoneGauche() - larg)) : hasard(0, 0.9) * W;
      const derive = hasard(-0.06, 0.06) * W;
      images = [{ transform: `translate(${x}px, ${H + 20}px)` }, { transform: `translate(${x + derive}px, ${-haut - 40}px)` }];
    }
    animer(el, images, duree, avance);
  }

  /* ---------- Taches blanches irrégulières (au lieu de bulles) : elles remontent en tournant ---------- */
  // border-radius à 8 valeurs au hasard = une forme molle, jamais un cercle parfait
  const forme = () => {
    const v = () => `${Math.round(hasard(30, 70))}%`;
    return `${v()} ${v()} ${v()} ${v()} / ${v()} ${v()} ${v()} ${v()}`;
  };
  function tache(x = hasard(0, fond.clientWidth), avance = 0) {
    if (fond.querySelectorAll(".tache").length >= MAX_TACHES) return;
    const H = fond.clientHeight, taille = hasard(3, 13) * echelle();
    const el = document.createElement("span");
    el.className = "tache";
    el.style.width = `${taille}px`;
    el.style.height = `${taille * hasard(0.65, 1)}px`;
    el.style.borderRadius = forme();
    el.style.opacity = hasard(0.45, 0.95).toFixed(2);
    fond.append(el);
    const etapes = 8, amplitude = hasard(6, 18), phase = hasard(0, 6), tours = hasard(-180, 180);
    const images = Array.from({ length: etapes + 1 }, (_, i) => ({
      transform: `translate(${x + Math.sin(phase + i * 1.4) * amplitude}px, ${H + taille - ((H + 3 * taille) * i) / etapes}px) rotate(${(tours * i) / etapes}deg)`,
    }));
    animer(el, images, hasard(9, 16) * 1000 * (14 / (taille / echelle() + 6)), avance);   // les petites montent moins vite
  }

  /* ---------- Tourbillons : de petites taches montent en spirale (une hélice vue de face) ----------
     x = centre + rayon × sin(angle) : l'angle tourne pendant la montée et le rayon s'élargit (un cône).
     Petites et pâles : elles sont dans le fond. */
  function tourbillon(cx = hasard(0, zoneGauche()), avance = 0) {
    if (fond.querySelectorAll(".tache--tourbillon").length > MAX_TOURBILLON) return;
    const H = fond.clientHeight, k = echelle();
    const n = (petitEcran ? 6 : 9) + Math.floor(Math.random() * 6), tours = hasard(1.5, 3), sens = Math.random() < 0.5 ? -1 : 1;
    const duree = hasard(14, 20) * 1000, etapes = 24;
    for (let j = 0; j < n; j++) {
      const el = document.createElement("span");
      el.className = "tache tache--tourbillon";
      const taille = hasard(1.5, 5.5) * k;
      el.style.width = `${taille}px`;
      el.style.height = `${taille * hasard(0.65, 1)}px`;
      el.style.borderRadius = forme();
      el.style.opacity = hasard(0.35, 0.75).toFixed(2);
      fond.append(el);
      const phase = hasard(0, Math.PI * 2), r0 = hasard(4, 14) * k, r1 = hasard(30, 70) * k;
      const images = Array.from({ length: etapes + 1 }, (_, i) => {
        const t = i / etapes, a = phase + sens * t * tours * Math.PI * 2;
        return { transform: `translate(${cx + (r0 + r1 * t) * Math.sin(a)}px, ${H + 10 - (H + 40) * t}px)` };
      });
      const anim = el.animate(images, { duration: duree, delay: j * hasard(250, 600), easing: "linear", fill: "backwards" });
      anim.currentTime = avance * duree;
      anim.onfinish = () => el.remove();
      if (enPause()) anim.pause();
    }
  }

  /* ---------- Particules (« neige marine ») : dérivent très lentement ---------- */
  function particule(avance = 0) {
    if (fond.querySelectorAll(".particule").length >= MAX_PARTICULES) return;
    const W = fond.clientWidth, H = fond.clientHeight;
    const el = document.createElement("span");
    el.className = "particule";
    el.style.setProperty("--taille", `${hasard(1.5, 4).toFixed(1)}px`);
    el.style.borderRadius = forme();
    const o = hasard(0.3, 0.9).toFixed(2);
    fond.append(el);
    const x = hasard(0, W), y = hasard(0.1, 1) * H, dx = hasard(-60, 60), dy = hasard(-160, -60);
    animer(el, [
      { transform: `translate(${x}px, ${y}px)`, opacity: 0 },
      { opacity: o, offset: 0.2 },
      { opacity: o, offset: 0.8 },
      { transform: `translate(${x + dx}px, ${y + dy}px)`, opacity: 0 },
    ], hasard(18, 30) * 1000, avance);
  }

  /* ---------- Planification au hasard ----------
     Lancée quand le dessin est prêt (js/hero-dessin.js) : les créatures ne lui prennent ni réseau ni processeur. */
  function lancer() {
    const actif = () => visible && !enPause() && !document.hidden;
    function boucle(action, min, max) {
      setTimeout(() => { if (actif()) action(); boucle(action, min, max); }, hasard(min, max));
    }
    boucle(() => creature(), 4000, 9000);
    boucle(() => creature(0, true), 3000, 6500);   // il se passe toujours quelque chose à gauche de la fille
    boucle(() => tache(), 500, 1500);
    // Tourbillons : plutôt à gauche de la fille (avec les colonnes de méduses), parfois ailleurs
    boucle(() => tourbillon(Math.random() < 0.65 ? undefined : hasard(0, fond.clientWidth)), 5000, 10000);
    boucle(() => particule(), 500, 1200);
    // De temps en temps, un chapelet de taches qui montent ensemble
    boucle(() => {
      const x = hasard(0, fond.clientWidth);
      for (let i = 0; i < 5; i++) setTimeout(() => tache(x + hasard(-12, 12)), i * hasard(150, 350));
    }, 7000, 14000);

    // Au chargement : quelques groupes, taches et particules déjà en route
    for (let i = 0; i < (petitEcran ? 2 : 3); i++) creature(hasard(0.15, 0.6));
    creature(hasard(0.2, 0.5), true);
    tourbillon(undefined, hasard(0.2, 0.6));
    creature(hasard(0.55, 0.8), true);
    for (let i = 0; i < 8; i++) tache(undefined, hasard(0, 0.9));
    for (let i = 0; i < MAX_PARTICULES * 0.7; i++) particule(hasard(0, 0.9));
  }
  if (hero.classList.contains("est-pret")) lancer();
  else hero.addEventListener("hero-pret", lancer, { once: true });

  /* ---------- Pause, visibilité ---------- */
  new MutationObserver(() => {
    fond.getAnimations({ subtree: true }).forEach((a) => (enPause() ? a.pause() : a.play()));
  }).observe(hero, { attributes: true, attributeFilter: ["data-pause"] });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);
})();
