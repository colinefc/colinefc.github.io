/**
 * ABOUT (index.html) : portrait en calques + texte qui s'écrit.
 *  1. Loupe : suit la souris (--mx, --my) ; le bouton dévoile toute la photo (clavier, doigt).
 *  2. Écriture : quand la section arrive à l'écran, « Hey there, I'm Coline! » s'écrit lettre par lettre
 *     (chaque <path> est découvert de gauche à droite), puis le texte apparaît caractère par caractère.
 *  3. Pendant ce temps, la bouche « parle » (5 dessins tirés au hasard), les boucles d'oreilles se balancent ;
 *     elle se ferme sur la ponctuation (petite pause, comme une respiration) et finit sur un sourire.
 *  4. Visage vivant : clignements irréguliers, clin d'œil, réaction au survol, tête qui suit la souris.
 * Un clic sur le texte termine tout de suite l'animation. « Réduire les animations » : tout est affiché d'emblée.
 */
(() => {
  const portrait = document.querySelector(".portrait");
  const texte = document.querySelector(".about__text");
  if (!portrait || !texte) return;

  /* ---------- 1. LOUPE ---------- */
  const bouton = portrait.querySelector(".portrait__bouton");
  portrait.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = portrait.getBoundingClientRect();
    portrait.style.setProperty("--mx", `${e.clientX - r.left}px`);
    portrait.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
  bouton.addEventListener("click", () => {
    const ouvert = portrait.classList.toggle("est-revele");
    bouton.setAttribute("aria-pressed", String(ouvert));
  });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  /* ---------- 1 bis. UN VISAGE VIVANT ----------
     data-yeux : « ouverts », « fermes » (clignement) ou « clin » (l'œil droit seul, voir le CSS) */
  const yeux = (etat) => { portrait.dataset.yeux = etat; };
  // Clignements à intervalle irrégulier (2,5 à 6 s), parfois doublés : un rythme fixe ferait mécanique
  (function cligner() {
    setTimeout(() => {
      if (portrait.dataset.yeux === "ouverts") {
        yeux("fermes");
        setTimeout(() => yeux("ouverts"), 120);
        if (Math.random() < 0.25) setTimeout(() => { yeux("fermes"); setTimeout(() => yeux("ouverts"), 110); }, 260);
      }
      cligner();
    }, 2500 + Math.random() * 3500);
  })();
  function clin() {
    yeux("clin");
    if (!portrait.classList.contains("parle")) portrait.dataset.bouche = "4";
    setTimeout(() => yeux("ouverts"), 480);
  }

  // Réaction au survol : sourcils levés + bouche en « o », puis sourire (et parfois un clin d'œil) en partant.
  // Pendant que je « parle », seule l'expression des sourcils change (la bouche est occupée).
  let surprise;
  portrait.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    portrait.classList.add("surpris");
    if (!portrait.classList.contains("parle")) {
      portrait.dataset.bouche = "2";
      clearTimeout(surprise);
      surprise = setTimeout(() => { if (!portrait.classList.contains("parle")) portrait.dataset.bouche = "1"; }, 700);
    }
  });
  portrait.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    portrait.classList.remove("surpris");
    clearTimeout(surprise);
    if (!portrait.classList.contains("parle")) {
      portrait.dataset.bouche = "4";
      if (Math.random() < 0.5) setTimeout(clin, 250);
    }
  });

  // La tête suit la souris (où qu'elle soit dans la page) : légère rotation et décalage.
  // requestAnimationFrame : un seul calcul par image, même si la souris envoie plus d'évènements.
  // Seulement quand le portrait est à l'écran : ailleurs dans la page, aucun calcul.
  let attente = false, portraitVisible = false;
  new IntersectionObserver(([e]) => {
    portraitVisible = e.isIntersecting;
    portrait.classList.toggle("est-hors-vue", !portraitVisible);
  }).observe(portrait);
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || attente || !portraitVisible) return;
    attente = true;
    requestAnimationFrame(() => {
      attente = false;
      const r = portrait.getBoundingClientRect();
      // Écart entre la souris et le centre du portrait, ramené entre -1 et 1
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
      portrait.style.setProperty("--rot", `${(dx * 5).toFixed(2)}deg`);
      portrait.style.setProperty("--tx", `${(dx * 2).toFixed(2)}%`);
      portrait.style.setProperty("--ty", `${(dy * 1.5).toFixed(2)}%`);
    });
  });

  /* ---------- 2. PRÉPARATION : lettres et caractères cachés ---------- */
  const lettres = [...texte.querySelectorAll(".ecriture path")];
  const corps = texte.querySelector("[data-ecrit]");

  // Chaque caractère du texte dans un <span class="car"> (les <br> sont gardés tels quels).
  // Le texte reste dans la page : les lecteurs d'écran le lisent en entier, même caché.
  const caracteres = [];
  const marcheur = document.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
  const noeuds = [];
  // Seulement le texte DANS les paragraphes : les blancs entre deux <p> deviendraient des <span>
  // qui casseraient le sélecteur « p + p » (marge entre paragraphes)
  while (marcheur.nextNode()) if (marcheur.currentNode.parentNode !== corps) noeuds.push(marcheur.currentNode);
  noeuds.forEach((noeud) => {
    const frag = document.createDocumentFragment();
    for (const c of noeud.textContent) {
      const span = document.createElement("span");
      span.className = "car";
      span.textContent = c;
      frag.append(span);
      caracteres.push(span);
    }
    noeud.replaceWith(frag);
  });
  texte.classList.add("js-ecrit");

  /* ---------- 3. LA BOUCHE ---------- */
  const PARLE = ["1", "2", "5", "1", "3", "2"];   // 3 = bouche fermée, glissée de temps en temps
  let minuterie;
  function parler() {
    portrait.classList.add("parle");
    const suivante = () => {
      portrait.dataset.bouche = PARLE[Math.floor(Math.random() * PARLE.length)];
      minuterie = setTimeout(suivante, 90 + Math.random() * 90);
    };
    clearTimeout(minuterie);
    suivante();
  }
  function seTaire(bouche = "3") {
    clearTimeout(minuterie);
    portrait.dataset.bouche = bouche;
    portrait.classList.remove("parle");
  }
  const VITESSE = 230;                            // caractères par seconde pour le texte
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /* ---------- 4. L'ANIMATION ---------- */
  let fini = false;
  function toutAfficher() {
    if (fini) return;
    fini = true;
    lettres.forEach((l) => { l.getAnimations().forEach((a) => a.finish()); l.style.clipPath = "none"; l.style.opacity = 1; });
    caracteres.forEach((c) => c.classList.add("vu"));
    portrait.classList.remove("leve-sourcils");
    seTaire("4");                                 // sourire final…
    setTimeout(clin, 600);                        // …et un clin d'œil
  }

  async function ecrire() {
    // a) L'écriture manuscrite, pour qu'elle ait l'air tracée à la main :
    //    - chaque lettre a son propre geste : de gauche à droite pour les lettres, de haut en bas pour
    //      les traits verticaux (l, I, !), et les points / accents « tombent » d'un coup (pointe du stylo) ;
    //    - la vitesse varie un peu au hasard (±15 %) : une main n'est jamais régulière ;
    //    - dans un mot, la lettre suivante démarre avant la fin de la précédente (écriture liée) ;
    //    - entre deux mots, le stylo se lève : pause un peu plus longue, variable.
    portrait.classList.add("leve-sourcils");
    parler();
    let finPrec = 0;
    const hasard = (min, max) => min + Math.random() * (max - min);
    for (const lettre of lettres) {
      if (fini) return;
      const b = lettre.getBBox();
      const nouveauMot = b.x - finPrec > 25;
      if (nouveauMot) await attendre(hasard(70, 130));
      if (b.x > 300) portrait.classList.remove("leve-sourcils");   // après « Hey there »
      const petit = b.width < 30 && b.height < 30;
      const vertical = !petit && b.height > b.width * 2.2;
      let images, duree;
      if (petit) {
        images = [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }];
        duree = 80;
        lettre.style.clipPath = "none";
        lettre.style.transformBox = "fill-box";
        lettre.style.transformOrigin = "center";
      } else if (vertical) {
        images = [{ clipPath: "inset(-10% -10% 100% -10%)" }, { clipPath: "inset(-10% -10% -2% -10%)" }];
        duree = (35 + b.height * 1.3) * hasard(0.85, 1.15);
      } else {
        images = [{ clipPath: "inset(-10% 100% -10% 0)" }, { clipPath: "inset(-10% -2% -10% 0)" }];
        duree = (35 + (b.width + b.height * 0.4) * 1.5) * hasard(0.85, 1.15);
      }
      const anim = lettre.animate(images,
        { duration: duree, easing: "cubic-bezier(.45, .05, .55, .95)", fill: "forwards" });
      // Écriture liée : on enchaîne à 85 % de la lettre (sauf pour un point, posé d'un coup)
      await (petit ? anim.finished : attendre(duree * 0.85));
      finPrec = b.x + b.width;
    }
    await attendre(60);
    seTaire("4");
    await attendre(250);

    // b) Le texte, vite : VITESSE caractères par seconde, pause et bouche fermée sur la ponctuation
    parler();
    let i = 0;
    let t0 = performance.now();
    while (i < caracteres.length && !fini) {
      await new Promise(requestAnimationFrame);
      const n = Math.floor(((performance.now() - t0) / 1000) * VITESSE);
      while (i < Math.min(n, caracteres.length)) {
        const c = caracteres[i++];
        c.classList.add("vu");
        if (/[.!—]/.test(c.textContent) && i < caracteres.length) {
          seTaire();
          await attendre(180);
          if (fini) return;
          parler();
          t0 = performance.now() - (i / VITESSE) * 1000;   // on reprend là où on s'était arrêté
          break;
        }
      }
    }
    toutAfficher();
  }

  // Un clic sur le texte : on saute l'animation (WCAG 2.2.2 : pouvoir arrêter ce qui bouge)
  texte.addEventListener("click", toutAfficher);

  // Départ quand la moitié de la section est à l'écran, une seule fois
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    ecrire();
  }, { threshold: 0.45 });
  io.observe(texte);
})();
