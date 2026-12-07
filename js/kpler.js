/**
 * PAGE KPLER (project-kpler.html).
 *  1. Affiches à deux versions : la version claire apparaît au survol, ou avec le bouton.
 *  2. Carrousel LinkedIn : flèches, compteur et flèches du clavier sur un défilement natif.
 * Concepts : état XOR (le survol inverse l'état choisi au bouton), aria-pressed,
 * scroll-snap + scrollTo, prefers-reduced-motion.
 */

/* ---------- 1. DEUX VERSIONS (sombre / claire) ---------- */
document.querySelectorAll(".kpler-2v").forEach((bloc) => {
  const fig = bloc.querySelector(".work");
  const sombre = fig.querySelector("img");               // 1re image : version sombre
  const claire = fig.querySelector(".kpler-2v__b");
  const desc = fig.querySelector(".work__desc");
  const btn = bloc.querySelector(".kpler-2v__btn");
  let presse = false;
  let survol = false;

  const maj = () => {
    const alt = presse !== survol;                      // survol pendant que le bouton est actif = retour au sombre
    bloc.classList.toggle("is-alt", alt);
    btn.setAttribute("aria-pressed", String(presse));
    desc.textContent = alt ? "Light version" : "Dark version";
    // La 2e image est cachée aux lecteurs d'écran : la 1re prend la description de la version affichée
    if (!sombre.dataset.altSombre) sombre.dataset.altSombre = sombre.alt;
    sombre.alt = alt ? claire.alt : sombre.dataset.altSombre;
  };

  fig.addEventListener("mouseenter", () => { survol = true; maj(); });
  fig.addEventListener("mouseleave", () => { survol = false; maj(); });
  btn.addEventListener("click", () => { presse = !presse; maj(); });
});

/* ---------- 2. CARROUSEL ---------- */
document.querySelectorAll(".kpler-car").forEach((car) => {
  const piste = car.querySelector(".kpler-car__piste");
  const slides = [...piste.children];
  const compteur = car.querySelector(".kpler-car__compteur");
  const nav = car.querySelector(".kpler-car__nav");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const n = slides.length;
  let courant = 0;

  nav.hidden = false;                                    // sans JS, les flèches restent cachées

  // On boucle : après la dernière diapositive, on revient à la première
  const aller = (i) => {
    const cible = (i + n) % n;
    piste.scrollTo({ left: cible * piste.clientWidth, behavior: calme ? "auto" : "smooth" });
  };

  nav.querySelectorAll("[data-pas]").forEach((b) => {
    b.addEventListener("click", () => aller(courant + Number(b.dataset.pas)));
  });

  piste.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    aller(courant + (e.key === "ArrowRight" ? 1 : -1));
  });

  // La position de défilement donne la diapositive affichée (marche aussi au doigt)
  piste.addEventListener("scroll", () => {
    courant = Math.round(piste.scrollLeft / piste.clientWidth);
    compteur.textContent = `${courant + 1} / ${n}`;
  }, { passive: true });
});
