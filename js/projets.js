/* =========================================================
   PAGE PROJECTS
   1. Filtres par discipline + réorganisation animée (FLIP)
   2. Visuels animés : lettres de Loose Letters, extrait vidéo OXXO
   3. Easter egg : tampons
   ========================================================= */

const grille = document.querySelector(".tiles");
const mouvementOk = !matchMedia("(prefers-reduced-motion: reduce)").matches;

if (grille) {
  const projets = [...grille.querySelectorAll(".tile")];
  const boutons = [...document.querySelectorAll(".filter")];
  const statut = document.querySelector("[data-statut]");

  // Ordre d'origine (celui du HTML), pour le retrouver avec « All »
  projets.forEach((p, i) => (p.dataset.ordre = i));

  const correspond = (projet, filtre) =>
    filtre === "all" || projet.dataset.disciplines.split(" ").includes(filtre);

  /* 1. FILTRER ------------------------------------------------
     Technique FLIP : First (mesurer avant), Last (changer l'ordre, mesurer après),
     Invert (décaler chaque carte à son ancienne place), Play (animer vers zéro). */
  function filtrer(filtre) {
    const avant = new Map(projets.map((p) => [p, p.getBoundingClientRect()]));

    // Les projets retenus passent devant, les autres restent visibles derrière, estompés.
    const tries = [...projets].sort((a, b) => {
      const diff = correspond(b, filtre) - correspond(a, filtre);
      return diff || a.dataset.ordre - b.dataset.ordre;
    });
    tries.forEach((p) => {
      const garde = correspond(p, filtre);
      p.classList.toggle("is-out", !garde);
      p.inert = !garde;            // inert : ni focus clavier, ni clic, ni lecteur d'écran
      grille.append(p);            // déplacer dans le DOM = l'ordre de tabulation suit l'ordre visuel
    });

    if (mouvementOk) {
      projets.forEach((p) => {
        const a = avant.get(p);
        const b = p.getBoundingClientRect();
        const dx = a.left - b.left;
        const dy = a.top - b.top;
        if (!dx && !dy) return;
        p.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
          { duration: 600, easing: "cubic-bezier(.2, .7, .2, 1)" }
        );
      });
    }

    const n = projets.filter((p) => correspond(p, filtre)).length;
    statut.textContent = `${n} of ${projets.length} projects shown`;
  }

  boutons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.getAttribute("aria-pressed") === "true") return;
      boutons.forEach((b) => b.setAttribute("aria-pressed", b === btn));
      filtrer(btn.dataset.filter);
    });
  });

  /* 2. VISUELS ANIMÉS ---------------------------------------- */

  // Loose Letters : au survol, chaque lettre tombe et pivote au hasard (variables lues par le CSS)
  grille.querySelectorAll(".tile__lettres b").forEach((lettre) => {
    lettre.style.setProperty("--dy", `${(Math.random() * 0.5 + 0.15).toFixed(2)}em`);
    lettre.style.setProperty("--rot", `${Math.round(Math.random() * 60 - 30)}deg`);
  });

  // OXXO : l'extrait tourne en boucle, seulement quand la carte est à l'écran
  if (mouvementOk) {
    grille.querySelectorAll(".tile__video").forEach((video) => {
      const debut = Number(video.dataset.debut) || 0;
      const fin = Number(video.dataset.fin) || Infinity;

      // Démarrer au début de l'extrait (le #t=24 de l'URL n'est pas respecté partout)
      video.addEventListener("loadedmetadata", () => (video.currentTime = debut));

      // Boucle maison : l'attribut loop reviendrait au début du fichier, pas au début de l'extrait
      video.addEventListener("timeupdate", () => {
        if (video.currentTime >= fin) video.currentTime = debut;
      });

      // IntersectionObserver : lecture quand la carte entre à l'écran, pause quand elle sort
      new IntersectionObserver(([entree]) => {
        if (entree.isIntersecting) video.play().catch(() => {});
        else video.pause();
      }).observe(video);
    });
  }
}

/* 3. EASTER EGG : TAMPONS ------------------------------------
   Un clic dans une zone vide de la page pose le logo étoile, comme un tampon encreur.
   Purement décoratif (aria-hidden), limité à 15 tampons : le plus ancien disparaît. */
const page = document.querySelector(".projects-page");

if (page) {
  const calque = document.createElement("div");
  calque.className = "stamps";
  calque.setAttribute("aria-hidden", "true");
  page.prepend(calque);

  const encres = ["var(--indigo)", "var(--nuit)", "var(--lavande)"];
  // Le tampon = l'étoile du haut du logo (img/logo.svg) ; viewBox = son cadre dans le sprite
  const etoile = '<use href="img/logo.svg#etoile-haut"/>';

  page.addEventListener("click", (e) => {
    // Pas de tampon sur un lien, un bouton ou un projet actif
    if (e.target.closest("a, button, .tile:not(.is-out)")) return;

    const zone = page.getBoundingClientRect();
    const tampon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    tampon.setAttribute("viewBox", "445 101 256 274");
    tampon.classList.add("stamp");
    tampon.innerHTML = etoile;
    tampon.style.left = `${e.clientX - zone.left}px`;
    tampon.style.top = `${e.clientY - zone.top}px`;
    tampon.style.setProperty("--rot", `${Math.round(Math.random() * 90 - 45)}deg`);
    tampon.style.setProperty("--c", encres[Math.floor(Math.random() * encres.length)]);
    calque.append(tampon);

    if (calque.children.length > 15) calque.firstElementChild.remove();
  });
}
