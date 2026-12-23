/**
 * Hero : dessin (l'apparition est en CSS, l'ondulation est un filtre SVG, voir index.html).
 * Ce script ajoute :
 *  0. l'attente : l'animation ne part que quand tous les calques sont prêts (classe .est-pret) ;
 *  1. le bouton pause (WCAG 2.2.2 : ce qui bouge plus de 5 s doit pouvoir s'arrêter) ;
 *  2. la parallaxe : le dessin suit la souris, selon sa profondeur (--prof) ;
 *     sans souris (téléphone, tablette) : léger mouvement automatique, seulement quand le hero est visible ;
 *  3. l'ondulation des cheveux (filtre #liquide), à cadence réduite.
 * « Réduire les animations » activé : rien ne démarre (le CSS affiche le dessin immobile).
 */
(() => {
  const hero = document.querySelector(".hero");
  const dessin = document.querySelector(".hero__dessin");
  const bouton = document.querySelector(".hero__pause");
  if (!hero || !dessin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Ondulation du filtre SVG #liquide : le bruit (feTurbulence) change de fréquence sur un cycle de 16 s.
  // Recalculer ce bruit sur tout le dessin est très coûteux : au lieu de 60 fois par seconde (ancienne
  // animation SMIL), on le met à jour 20 fois par seconde sur ordinateur et 10 sur téléphone.
  // Le mouvement est lent, la différence ne se voit pas ; le processeur, lui, est soulagé.
  const bruit = document.querySelector("#liquide feTurbulence");
  const CADENCE = matchMedia("(max-width: 47.99em)").matches ? 100 : 50;   // ms entre deux mises à jour
  let minuteur = 0;
  let arrive = false;     // vrai quand le dessin a fini de monter : pas d'ondulation pendant l'arrivée (trop de calculs)
  function onduler() {
    const c = Math.cos((performance.now() / 16000) * Math.PI * 2);
    bruit.setAttribute("baseFrequency", `${(0.0075 - 0.0015 * c).toFixed(5)} ${(0.0075 + 0.0015 * c).toFixed(5)}`);
  }
  function majOndulation() {
    const actif = bruit && arrive && visible && !enPause() && !document.hidden;
    if (actif && !minuteur) minuteur = setInterval(onduler, CADENCE);
    if (!actif && minuteur) { clearInterval(minuteur); minuteur = 0; }
  }
  document.addEventListener("visibilitychange", () => majOndulation());

  const aLaSouris = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const cibleVar = aLaSouris ? dessin.parentElement : dessin;
  const cible = { x: 0, y: 0 };   // où les calques doivent aller (-1 à 1)
  const pos = { x: 0, y: 0 };     // où ils sont : ils rattrapent la cible en douceur
  let raf = 0;
  let visible = true;

  const enPause = () => hero.hasAttribute("data-pause");
  const demarrer = () => { if (!raf && visible && !enPause()) raf = requestAnimationFrame(frame); };

  function frame(t) {
    raf = 0;
    if (!aLaSouris) {             // mouvement automatique lent (une « respiration »)
      cible.x = Math.sin(t / 4200) * 0.7;
      cible.y = Math.cos(t / 5600) * 0.5;
    }
    // Interpolation linéaire (lerp) : on parcourt 6 % de la distance à chaque image
    pos.x += (cible.x - pos.x) * 0.06;
    pos.y += (cible.y - pos.y) * 0.06;
    // À la souris : écrites sur le parent (.hero__media), le dessin ET le fond marin s'en servent.
    // Sans souris (mouvement automatique à chaque image) : sur le dessin seulement. Une variable
    // changée sur le parent oblige le navigateur à recalculer le style de toutes les créatures
    // du fond, 60 fois par seconde : c'était la principale cause de lenteur sur téléphone.
    cibleVar.style.setProperty("--mx", pos.x.toFixed(3));
    cibleVar.style.setProperty("--my", pos.y.toFixed(3));

    const enPlace = Math.abs(cible.x - pos.x) < 0.001 && Math.abs(cible.y - pos.y) < 0.001;
    if (!aLaSouris || !enPlace) demarrer();
  }

  // 1. Souris : position dans le hero, ramenée entre -1 et 1 (0 = centre)
  if (aLaSouris) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      cible.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      cible.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      demarrer();
    });
    hero.addEventListener("pointerleave", () => { cible.x = 0; cible.y = 0; demarrer(); });
  }

  // 2. Hors de l'écran : on arrête la boucle (économie de batterie)
  // .est-hors-vue fige aussi les animations CSS (rayons, créatures) : elles tournaient même hors de l'écran
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    hero.classList.toggle("est-hors-vue", !visible);
    demarrer();
    majOndulation();
  }).observe(hero);

  // 3. Bouton pause : l'attribut data-pause fige les animations CSS (animation-play-state)
  if (bouton) {
    const label = bouton.querySelector(".hero__pause-label");
    bouton.addEventListener("click", () => {
      const pause = hero.toggleAttribute("data-pause");
      bouton.setAttribute("aria-pressed", String(pause));
      label.textContent = pause ? "Play animation" : "Pause animation";
      demarrer();
      majOndulation();
    });
  }

  // 0. Départ : decode() attend que l'image soit chargée ET prête à être affichée.
  // Une image en erreur ne bloque pas les autres (allSettled), et au bout de 8 s on démarre quand même.
  const calques = [...dessin.querySelectorAll("img")].map((img) => img.decode());
  const delaiMax = new Promise((fin) => setTimeout(fin, 8000));
  Promise.race([Promise.allSettled(calques), delaiMax]).then(() => {
    hero.classList.add("est-pret");
    hero.dispatchEvent(new Event("hero-pret"));      // le fond marin (js/hero-fond.js) démarre à ce moment-là
    if (bouton) bouton.hidden = false;               // rien à mettre en pause avant
    demarrer();
    setTimeout(() => { arrive = true; majOndulation(); }, 1700);   // durée de « emerger » (CSS) + 0,1 s
  });
})();
