/**
 * Petits comportements de la page (script classique, chargé avec defer).
 *  1. Hero : bouton pause si le fond est une vidéo
 *  2. (About : voir js/about.js)
 *  3. Skills : accordéon + image qui change
 *  4. Apparitions en fondu au défilement
 *  5. Page projet : vidéo (pause, animations réduites)
 *  6. Page projet : flèche retour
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

/* ---------- 3. SKILLS : accordéon + visuel ----------
   Un seul panneau ouvert à la fois. aria-expanded dit aux lecteurs d'écran si le panneau
   est ouvert ; le CSS s'en sert aussi pour l'animation (pas de classe en double).
   Le cadre prend la proportion du visuel actif (--ratio) : chaque image est vue entière.
   La vidéo (Motion) ne joue que si son panneau est ouvert ; un clic la met en pause. */
(() => {
  const boutons = [...document.querySelectorAll(".skill__btn")];
  const cadre = document.querySelector(".skills__media");
  if (!boutons.length || !cadre) return;
  const visuels = [...cadre.querySelectorAll(":scope > [data-skill]")];
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ratio = (el) => el.dataset.ratio || (el.getAttribute("width") / el.getAttribute("height"));
  const montrer = (skill) => {
    visuels.forEach((v) => {
      const actif = v.dataset.skill === skill;
      v.classList.toggle("is-active", actif);
      if (actif) cadre.style.setProperty("--ratio", ratio(v));
      if (v.tagName === "VIDEO") {
        if (actif && !reduit) { v.currentTime = parseFloat(v.dataset.debut) || 0; v.play().catch(() => {}); }
        else v.pause();
      }
    });
  };

  boutons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const ouvrir = btn.getAttribute("aria-expanded") !== "true";
      boutons.forEach((b) => b.setAttribute("aria-expanded", String(b === btn && ouvrir)));
      // Le visuel suit la compétence cliquée (et reste en place si on referme le panneau)
      if (ouvrir) montrer(btn.dataset.skill);
    });
  });
  montrer(boutons.find((b) => b.getAttribute("aria-expanded") === "true")?.dataset.skill ?? boutons[0].dataset.skill);

  // Vidéo : boucle sur l'extrait data-debut → data-fin ; clic = pause / lecture
  cadre.querySelectorAll("video[data-fin]").forEach((v) => {
    const debut = parseFloat(v.dataset.debut) || 0, fin = parseFloat(v.dataset.fin);
    // (avant le chargement, le navigateur peut ignorer currentTime : on recale aussi si on est AVANT l'extrait)
    v.addEventListener("timeupdate", () => { if (v.currentTime >= fin || v.currentTime < debut - 0.5) v.currentTime = debut; });
    v.addEventListener("click", () => (v.paused ? v.play() : v.pause()));
  });
})();

/* ---------- 4. APPARITIONS AU DÉFILEMENT ----------
   IntersectionObserver prévient quand un bloc entre à l'écran : on ajoute alors .est-visible
   (fondu + légère montée, voir css). Les éléments d'une même liste arrivent en léger décalé. */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cibles = document.querySelectorAll(
    ".portrait, .about__title, .section-head, .projects__grid > li, .gallery__grid > li, .masonry > li, .skills__body, .footer__top, .case-intro, .case-row__text, .case-row__visual, .case-liens"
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

/* ---------- 4 bis. GUIRLANDE DE DANSEURS ----------
   Les danseurs ne bougent que quand la guirlande est à l'écran (.est-visible ajoutée ET retirée) :
   aucune animation ne tourne pour rien hors de la vue. */
(() => {
  const guirlande = document.querySelector(".guirlande");
  if (!guirlande) return;
  new IntersectionObserver(([e]) => guirlande.classList.toggle("est-visible", e.isIntersecting))
    .observe(guirlande);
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

/* ---------- 6. PAGE PROJET : flèche retour ----------
   Le lien mène à projects.html (sans JS, ou si on arrive d'un autre site / d'un favori).
   Si la page précédente est sur ce site, on y retourne avec l'historique :
   on retrouve la page où on était, à la même position de défilement. */
document.querySelectorAll("[data-retour]").forEach((lien) => {
  lien.addEventListener("click", (e) => {
    const depuisLeSite = document.referrer && new URL(document.referrer).origin === location.origin;
    if (depuisLeSite && history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });
});
