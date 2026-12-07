/**
 * Petits comportements de la page (script classique, chargé avec defer).
 *  1. Hero : bouton pause si le fond est une vidéo
 *  2. About : slider dessin / photo
 *  3. Skills : accordéon + image qui change
 *  4. Apparitions en fondu au défilement
 *  5. Page projet : vidéo (pause, animations réduites)
 *  6. Page projet : animation CSS (pause)
 * Chaque bloc vérifie que ses éléments existent : le même fichier sert à toutes les pages.
 */

/* ---------- 1. HERO : pause de la vidéo ----------
   Une vidéo qui bouge plus de 5 s doit pouvoir être mise en pause (WCAG 2.2.2).
   Si l'utilisateur a demandé « réduire les animations », elle démarre en pause. */
(() => {
  const video = document.querySelector(".hero__media video");
  const bouton = document.querySelector(".hero__pause");
  if (!video || !bouton) return;

  const label = bouton.querySelector(".hero__pause-label");
  const maj = () => {
    bouton.setAttribute("aria-pressed", String(video.paused));
    label.textContent = video.paused ? "Play video" : "Pause video";
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.removeAttribute("autoplay");
    video.pause();
  }

  bouton.hidden = false;
  bouton.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
  video.addEventListener("play", maj);
  video.addEventListener("pause", maj);
  maj();
})();

/* ---------- 2. ABOUT : slider dessin / photo ----------
   Le vrai contrôle est un <input type="range"> invisible posé sur l'image :
   souris, doigt ET clavier (flèches) fonctionnent sans rien coder de plus.
   Le JS se contente de recopier sa valeur dans la variable CSS --v (de 0 à 1). */
document.querySelectorAll(".reveal").forEach((reveal) => {
  const range = reveal.querySelector(".reveal__range");
  const maj = () => reveal.style.setProperty("--v", range.value / 100);
  range.addEventListener("input", maj);
  maj();
});

/* ---------- 3. SKILLS : accordéon + image ----------
   Un seul panneau ouvert à la fois. aria-expanded dit aux lecteurs d'écran si le panneau
   est ouvert ; le CSS s'en sert aussi pour l'animation (pas de classe en double). */
(() => {
  const boutons = [...document.querySelectorAll(".skill__btn")];
  const images = [...document.querySelectorAll(".skills__media img[data-skill]")];
  if (!boutons.length) return;

  boutons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const ouvrir = btn.getAttribute("aria-expanded") !== "true";
      boutons.forEach((b) => b.setAttribute("aria-expanded", String(b === btn && ouvrir)));
      // L'image suit la compétence cliquée (et reste en place si on referme le panneau)
      if (ouvrir) images.forEach((img) => img.classList.toggle("is-active", img.dataset.skill === btn.dataset.skill));
    });
  });
})();

/* ---------- 4. APPARITIONS AU DÉFILEMENT ----------
   IntersectionObserver prévient quand un bloc entre à l'écran : on ajoute alors .est-visible
   (fondu + légère montée, voir css). Les éléments d'une même liste arrivent en léger décalé. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cibles = document.querySelectorAll(
    ".about__portrait, .about__text, .section-head, .projects__grid > li, .gallery__grid > li, .masonry > li, .skills__body, .footer__top, .case-intro, .case-row__text, .case-row__visual, .case-liens"
  );
  const io = new IntersectionObserver((entrees) => {
    entrees.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("est-visible");
      io.unobserve(e.target);                    // une seule fois
    });
  }, { rootMargin: "0px 0px -8% 0px" });

  cibles.forEach((el) => {
    const rang = [...el.parentElement.children].indexOf(el);
    el.style.setProperty("--delai", `${Math.min(rang, 4) * 70}ms`);
    el.classList.add("apparait");
    io.observe(el);
  });
})();

/* ---------- 5. PAGE PROJET : vidéo ----------
   Une vidéo qui bouge plus de 5 s doit pouvoir être arrêtée (WCAG 2.2.2).
   Le bouton n'apparaît qu'avec JS ; son libellé dit l'action qu'il fera (Pause / Play).
   « Réduire les animations » activé : la vidéo ne démarre pas toute seule. */
document.querySelectorAll(".case-video").forEach((bloc) => {
  const video = bloc.querySelector("video");
  const bouton = bloc.querySelector(".case-video__toggle");
  if (!video || !bouton) return;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.removeAttribute("autoplay");
    video.pause();
  }
  // Extrait en boucle d'une vidéo plus longue : data-debut / data-fin (en secondes) sur la <video>.
  // Quand la lecture dépasse la fin, on revient au début de l'extrait et on relance
  // (l'attribut loop ne sait boucler que tout le fichier). Une pause demandée avec le bouton est respectée :
  // on n'agit que si la vidéo est en lecture.
  const debut = parseFloat(video.dataset.debut);
  const fin = parseFloat(video.dataset.fin);
  if (!isNaN(debut) && !isNaN(fin)) {
    const relancer = () => {
      video.currentTime = debut;
      video.play().catch(() => {});   // lecture refusée (économie d'énergie…) : on reste sur l'image, sans erreur
    };
    video.addEventListener("timeupdate", () => {
      if (!video.paused && (video.currentTime >= fin || video.currentTime < debut - 0.5)) relancer();
    });
    video.addEventListener("ended", relancer);   // filet de sécurité si la fin du fichier est atteinte
  }

  const maj = () => { bouton.textContent = video.paused ? "Play video" : "Pause video"; };
  bouton.hidden = false;
  bouton.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
  video.addEventListener("play", maj);
  video.addEventListener("pause", maj);
  maj();
});

/* ---------- 6. PAGE PROJET : animation CSS (Alé) ----------
   Même règle que la vidéo (WCAG 2.2.2) : l'attribut data-pause sur le bloc
   met toutes ses animations en pause (animation-play-state, voir css/ale.css).
   Animations réduites : le CSS les supprime déjà, le bouton reste donc caché. */
document.querySelectorAll(".case-anim").forEach((bloc) => {
  const bouton = bloc.querySelector(".case-anim__toggle");
  if (!bouton || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  bouton.hidden = false;
  bouton.addEventListener("click", () => {
    const enPause = bloc.toggleAttribute("data-pause");
    bouton.textContent = enPause ? "Play animation" : "Pause animation";
  });
});
