/**
 * Hero : dessin (l'apparition est en CSS, l'ondulation est un filtre SVG, voir index.html).
 * Ce script ajoute :
 *  1. le bouton pause (WCAG 2.2.2 : ce qui bouge plus de 5 s doit pouvoir s'arrêter) ;
 *  2. la parallaxe : le dessin suit la souris, selon sa profondeur (--prof) ;
 *     sans souris (téléphone, tablette) : léger mouvement automatique, seulement quand le hero est visible ;
 *  3. le lancement et la pause de l'ondulation (filtre #liquide).
 * « Réduire les animations » activé : rien ne démarre (le CSS affiche le dessin immobile).
 */
(() => {
  const hero = document.querySelector(".hero");
  const dessin = document.querySelector(".hero__dessin");
  const bouton = document.querySelector(".hero__pause");
  if (!hero || !dessin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Ondulation du filtre SVG #liquide (animation SMIL <animate>, lancée ici et pas avant :
  // ainsi elle ne démarre jamais si « Réduire les animations » est activé)
  const filtre = document.querySelector(".filtre-svg");
  filtre?.querySelectorAll("animate").forEach((a) => a.beginElement());   // les 2 filtres démarrent ensemble : même ondulation

  const aLaSouris = matchMedia("(hover: hover) and (pointer: fine)").matches;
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
    // écrites sur le parent (.hero__media) : le dessin ET le fond marin s'en servent
    dessin.parentElement.style.setProperty("--mx", pos.x.toFixed(3));
    dessin.parentElement.style.setProperty("--my", pos.y.toFixed(3));

    const arrive = Math.abs(cible.x - pos.x) < 0.001 && Math.abs(cible.y - pos.y) < 0.001;
    if (!aLaSouris || !arrive) demarrer();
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
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    demarrer();
  }).observe(hero);

  // 3. Bouton pause : l'attribut data-pause fige les animations CSS (animation-play-state)
  if (bouton) {
    const label = bouton.querySelector(".hero__pause-label");
    bouton.hidden = false;
    bouton.addEventListener("click", () => {
      const pause = hero.toggleAttribute("data-pause");
      bouton.setAttribute("aria-pressed", String(pause));
      label.textContent = pause ? "Play animation" : "Pause animation";
      if (filtre) pause ? filtre.pauseAnimations() : filtre.unpauseAnimations();
      demarrer();
    });
  }

  demarrer();
})();
