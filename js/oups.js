/* =========================================================
   PAGE PROJET : OuPS! Céramique (voir css/oups.css)
   ========================================================= */

/* ---------- 1. HERO : les pots arrivent au chargement ----------
   On ne cache les pots qu'avec JS (.js-anim) : sans JS ils restent visibles.
   Animations réduites : rien à faire, ils sont affichés immobiles. */
(() => {
  const scene = document.querySelector(".oups-scene");
  if (!scene || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  scene.classList.add("js-anim");
  // Les pots sont des SVG lourds (texture intégrée) : sans attendre, l'animation partait avant leur
  // décodage → un pot apparaissait grisé, seul, puis les autres surgissaient d'un coup.
  // img.decode() promet que l'image est prête à s'afficher ; délai max 2,5 s pour ne jamais rester vide.
  const prets = [...scene.querySelectorAll("img")].map((img) => img.decode().catch(() => {}));
  const delaiMax = new Promise((ok) => setTimeout(ok, 2500));
  Promise.race([Promise.all(prets), delaiMax]).then(() =>
    requestAnimationFrame(() => scene.classList.add("est-visible"))
  );

  // Écrans tactiles (pas de survol) : un toucher fait vaciller le pot
  scene.querySelectorAll(".oups-pot").forEach((pot) => {
    pot.addEventListener("click", () => pot.classList.add("vacille"));
    pot.addEventListener("animationend", (e) => {
      if (e.animationName === "oups-vacille") pot.classList.remove("vacille");
    });
  });
})();

/* ---------- 2. CARTE DE FIDÉLITÉ À TAMPONNER ----------
   Bouton « bascule » : aria-pressed dit au lecteur d'écran si le pot est tamponné.
   3 tampons sont déjà imprimés sur la carte, d'où le compte sur 8. */
(() => {
  const carte = document.querySelector(".oups-carte");
  if (!carte) return;
  const cases = [...carte.querySelectorAll(".oups-case")];
  const statut = document.querySelector(".oups-carte__statut");
  const reset = document.querySelector(".oups-carte__reset");
  const DEJA = 3;
  const TOTAL = DEJA + cases.length;

  const estTamponne = (c) => c.getAttribute("aria-pressed") === "true";

  const maj = () => {
    const n = cases.filter(estTamponne).length;
    const complete = n === cases.length;
    statut.textContent = complete
      ? "Card complete: one free workshop!"
      : `${DEJA + n} / ${TOTAL} stamps`;
    carte.classList.toggle("est-complete", complete);
    reset.hidden = n === 0;
  };

  cases.forEach((c) => {
    c.hidden = false;                            // boutons visibles seulement avec JS
    c.addEventListener("click", () => {
      const tamponne = !estTamponne(c);
      // Angle au hasard entre -20° et 20° : chaque tampon est posé un peu de travers, comme à la main
      if (tamponne) c.style.setProperty("--rot", `${Math.round(Math.random() * 40 - 20)}deg`);
      c.setAttribute("aria-pressed", String(tamponne));
      maj();
    });
  });

  reset.addEventListener("click", () => {
    cases.forEach((c) => c.setAttribute("aria-pressed", "false"));
    maj();
    cases[0].focus();                            // le bouton disparaît : on garde le focus sur la carte
  });

  maj();
})();

/* ---------- 3. LA CARTE EN 3D : glisser ou bouton pour la retourner ----------
   ry = rotation gauche-droite en degrés (0 = recto, 180 = verso, 360 = recto…), rx = légère bascule.
   Au lâcher, la carte se pose sur la face la plus proche (multiple de 180°).
   Concepts : Pointer Events (souris, doigt et stylet avec le même code), setPointerCapture. */
(() => {
  const zone = document.querySelector(".oups-3d");
  if (!zone) return;
  const carte = zone.querySelector(".oups-3d__carte");
  const recto = zone.querySelector(".oups-3d__face--recto");
  const verso = zone.querySelector(".oups-3d__face--verso");
  const bouton = document.querySelector(".oups-flip");
  let ry = 0;
  let rx = 0;

  zone.classList.add("est-3d");
  bouton.hidden = false;
  document.querySelector(".oups-3d__aide").hidden = false;

  const appliquer = () => {
    carte.style.setProperty("--ry", `${ry}deg`);
    carte.style.setProperty("--rx", `${rx}deg`);
  };

  // Quelle face est devant ? On ramène l'angle entre 0 et 360.
  // La face de dos devient inert : ni clic, ni clavier, ni lecteur d'écran.
  const majFaces = () => {
    const angle = ((ry % 360) + 360) % 360;
    const versoDevant = angle > 90 && angle < 270;
    recto.inert = versoDevant;
    verso.inert = !versoDevant;
    bouton.textContent = versoDevant ? "Show the front" : "Turn the card over";
  };

  const poser = (cible) => {
    ry = cible;
    rx = 0;
    appliquer();
    majFaces();
  };

  bouton.addEventListener("click", () => poser(Math.round(ry / 180) * 180 + 180));

  // Glisser : on ne « prend » la carte qu'après 6 px à l'horizontale,
  // sinon un simple clic doit rester un clic (pour tamponner le verso).
  let depart = null;
  let vientDeGlisser = false;

  zone.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    depart = { x: e.clientX, y: e.clientY, ry, glisse: false };
  });

  zone.addEventListener("pointermove", (e) => {
    if (!depart) return;
    const dx = e.clientX - depart.x;
    const dy = e.clientY - depart.y;
    if (!depart.glisse) {
      if (Math.abs(dx) < 6) return;
      depart.glisse = true;
      zone.setPointerCapture(e.pointerId);   // la carte suit le pointeur même s'il sort de la zone
      zone.classList.add("est-tenue");
    }
    ry = depart.ry + dx * 0.5;
    rx = Math.max(-15, Math.min(15, -dy * 0.12));
    appliquer();
  });

  const lacher = () => {
    if (!depart) return;
    const { glisse, ry: ryDepart } = depart;
    depart = null;
    if (!glisse) return;
    zone.classList.remove("est-tenue");
    vientDeGlisser = true;
    setTimeout(() => { vientDeGlisser = false; });
    // Un geste de plus de 40° suffit à retourner la carte dans le sens du geste
    const delta = ry - ryDepart;
    const tours = Math.max(1, Math.round(Math.abs(delta) / 180));
    poser(Math.abs(delta) > 40 ? ryDepart + Math.sign(delta) * 180 * tours : ryDepart);
  };
  zone.addEventListener("pointerup", lacher);
  zone.addEventListener("pointercancel", lacher);

  // Le clic qui suit un glisser ne doit pas tamponner un pot
  zone.addEventListener("click", (e) => {
    if (vientDeGlisser) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  majFaces();
})();
