/**
 * MODALE D'IMAGE (lightbox) avec zoom.
 *
 * Fonctionne sur toutes les <figure class="work"> du site (accueil, Gallery, futures pages projet) :
 *   <figure class="work">
 *     <img src="…" alt="…" data-full="version-HD.jpg (facultatif)">
 *     <figcaption><span class="work__title">Titre</span><span class="work__desc">Description</span></figcaption>
 *   </figure>
 * Les œuvres d'une même liste [data-lightbox-group] s'enchaînent avec les flèches.
 *
 * Commandes : clic sur l'image pour zoomer à cet endroit (re-clic pour revenir),
 * pincer (trackpad ou doigts), Ctrl + molette, ou + / − pour zoomer ;
 * glisser ou défiler à deux doigts pour se déplacer, flèches pour se déplacer quand l'image est zoomée ;
 * ← → pour changer d'image (hors zoom), 0 pour revenir à 1:1, Échap pour fermer.
 *
 * Concepts : <dialog> + showModal() (le navigateur gère le focus piégé, Échap et l'arrière-plan inerte),
 * Pointer Events (souris, doigt et stylet avec le même code), transform translate + scale.
 */
(() => {
  const oeuvres = document.querySelectorAll("figure.work");
  if (!oeuvres.length) return;

  /* ---------- 1. Chaque image devient un bouton (accessible au clavier) ---------- */
  function preparer(fig) {
    const img = fig.querySelector("img");
    if (!img || fig.querySelector(".work__btn")) return;
    const titre = fig.querySelector(".work__title")?.textContent.trim() || img.alt || "image";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "work__btn";
    btn.setAttribute("aria-label", `Enlarge: ${titre}`);
    img.replaceWith(btn);
    btn.append(img);
    btn.addEventListener("click", () => ouvrir(fig));
  }
  oeuvres.forEach(preparer);
  // Œuvres ajoutées plus tard (aperçu aléatoire de l'accueil, js/galerie-apercu.js)
  document.addEventListener("oeuvres-ajoutees", () => document.querySelectorAll("figure.work").forEach(preparer));

  /* ---------- 2. La modale, créée une seule fois ---------- */
  const icone = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.setAttribute("aria-label", "Image viewer");
  dlg.innerHTML = `
    <div class="lightbox__stage"><img class="lightbox__img" alt=""></div>
    <div class="lightbox__bar">
      <span class="lightbox__count" aria-live="polite"></span>
      <div class="lightbox__tools">
        <button class="lightbox__btn" type="button" data-action="out" aria-label="Zoom out">${icone("M3 8h10")}</button>
        <button class="lightbox__btn" type="button" data-action="reset" aria-label="Reset zoom">1:1</button>
        <button class="lightbox__btn" type="button" data-action="in" aria-label="Zoom in">${icone("M3 8h10M8 3v10")}</button>
        <button class="lightbox__btn" type="button" data-action="close" aria-label="Close">${icone("M3.5 3.5l9 9M12.5 3.5l-9 9")}</button>
      </div>
    </div>
    <button class="lightbox__btn lightbox__nav lightbox__nav--prev" type="button" data-action="prev" aria-label="Previous image">${icone("M10 3 5 8l5 5")}</button>
    <button class="lightbox__btn lightbox__nav lightbox__nav--next" type="button" data-action="next" aria-label="Next image">${icone("M6 3l5 5-5 5")}</button>
    <div class="lightbox__caption"></div>`;
  document.body.append(dlg);

  const scene = dlg.querySelector(".lightbox__stage");
  const grande = dlg.querySelector(".lightbox__img");
  const compteur = dlg.querySelector(".lightbox__count");
  const legende = dlg.querySelector(".lightbox__caption");
  const btnPrev = dlg.querySelector('[data-action="prev"]');
  const btnNext = dlg.querySelector('[data-action="next"]');

  let groupe = [], index = 0, declencheur = null;
  let s = 1, x = 0, y = 0;                       // zoom et décalage actuels
  const MIN = 1, MAX = 6;

  /* ---------- 3. Ouvrir, fermer, changer d'image ---------- */
  function ouvrir(fig) {
    const liste = fig.closest("[data-lightbox-group]");
    groupe = liste ? [...liste.querySelectorAll("figure.work")] : [fig];
    index = groupe.indexOf(fig);
    declencheur = fig.querySelector(".work__btn");
    afficher();
    dlg.showModal();
  }

  function afficher() {
    const fig = groupe[index];
    const img = fig.querySelector("img");
    declencheur = fig.querySelector(".work__btn");   // à la fermeture, le focus revient sur la dernière image vue
    reinitialiser(false);
    grande.style.opacity = 0;
    grande.onload = () => { grande.style.opacity = 1; };
    grande.src = img.dataset.full || img.currentSrc || img.src;
    grande.alt = img.alt;
    const cap = fig.querySelector("figcaption");
    legende.innerHTML = cap ? cap.innerHTML : "";
    compteur.textContent = groupe.length > 1 ? `${index + 1} / ${groupe.length}` : "";
    btnPrev.hidden = btnNext.hidden = groupe.length < 2;
  }

  const changer = (pas) => {
    if (groupe.length < 2) return;
    index = (index + pas + groupe.length) % groupe.length;
    afficher();
  };

  dlg.addEventListener("close", () => {
    grande.removeAttribute("src");
    declencheur?.focus();
  });

  /* ---------- 4. Zoom et déplacement ----------
     anime = true pour les gestes « par paliers » (boutons, clavier, clic) : l'image glisse en douceur.
     anime = false pour les gestes continus (molette, pincer, glisser) : l'image suit le doigt sans retard,
     sinon la transition CSS est relancée à chaque événement et le mouvement saccade. */
  function appliquer(anime = false) {
    scene.classList.toggle("is-direct", !anime);
    // Bornes : l'image agrandie peut glisser tant que ses bords ne dépassent pas ceux de l'écran.
    // Si elle est plus petite que l'écran dans un sens, elle reste centrée dans ce sens.
    const mx = Math.max(0, (grande.offsetWidth * s - scene.clientWidth) / 2);
    const my = Math.max(0, (grande.offsetHeight * s - scene.clientHeight) / 2);
    x = Math.max(-mx, Math.min(mx, x));
    y = Math.max(-my, Math.min(my, y));
    grande.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    scene.classList.toggle("is-zoomed", s > 1);
  }

  function reinitialiser(anime = true) {
    s = 1; x = 0; y = 0;
    appliquer(anime);
  }

  /** Zoome vers un point (px, py) de l'écran, pour que ce point reste sous le curseur. */
  function zoomer(nouveau, px, py, anime = false) {
    nouveau = Math.max(MIN, Math.min(MAX, nouveau));
    const r = scene.getBoundingClientRect();
    const cx = (px ?? r.left + r.width / 2) - (r.left + r.width / 2);
    const cy = (py ?? r.top + r.height / 2) - (r.top + r.height / 2);
    x = cx - (cx - x) * (nouveau / s);
    y = cy - (cy - y) * (nouveau / s);
    s = nouveau;
    appliquer(anime);
  }

  function deplacer(dx, dy, anime = false) {
    x += dx;
    y += dy;
    appliquer(anime);
  }

  // Boutons
  dlg.addEventListener("click", (e) => {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "in") zoomer(s * 1.5, undefined, undefined, true);
    if (action === "out") zoomer(s / 1.5, undefined, undefined, true);
    if (action === "reset") reinitialiser();
    if (action === "close") dlg.close();
    if (action === "prev") changer(-1);
    if (action === "next") changer(1);
  });

  // Clavier (Échap est géré par <dialog>).
  // Image zoomée : les flèches la déplacent. Sinon : ← → changent d'image.
  const PAS = 80;
  dlg.addEventListener("keydown", (e) => {
    if (e.target.closest("button") && (e.key === "Enter" || e.key === " ")) return;
    const fleches = { ArrowLeft: [PAS, 0], ArrowRight: [-PAS, 0], ArrowUp: [0, PAS], ArrowDown: [0, -PAS] };
    if (fleches[e.key] && s > 1) { e.preventDefault(); deplacer(...fleches[e.key], true); }
    else if (e.key === "ArrowLeft") changer(-1);
    else if (e.key === "ArrowRight") changer(1);
    else if (e.key === "+" || e.key === "=") zoomer(s * 1.5, undefined, undefined, true);
    else if (e.key === "-") zoomer(s / 1.5, undefined, undefined, true);
    else if (e.key === "0") reinitialiser();
  });

  // Molette / pavé tactile.
  // Pincer sur un trackpad (ou Ctrl + molette) envoie un « wheel » avec ctrlKey : on zoome.
  // Glisser à deux doigts (ou molette seule) : on se déplace si l'image est zoomée, sinon on zoome.
  scene.addEventListener("wheel", (e) => {
    e.preventDefault();
    const unite = e.deltaMode === 1 ? 16 : 1;          // Firefox compte parfois en lignes
    const dx = e.deltaX * unite, dy = e.deltaY * unite;
    if (e.ctrlKey || e.metaKey) zoomer(s * Math.exp(-dy * 0.01), e.clientX, e.clientY);
    else if (s > 1) deplacer(-dx, -dy);
    else zoomer(s * Math.exp(-dy * 0.0025), e.clientX, e.clientY);
  }, { passive: false });

  // Clic / tap, glisser (1 doigt ou souris) et pincer (2 doigts)
  const pointeurs = new Map();
  let depart = null, aBouge = false, origine = null, cibleDepart = null;

  scene.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;                       // clic gauche / doigt / stylet seulement
    scene.setPointerCapture(e.pointerId);
    pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointeurs.size === 1) {
      aBouge = false;
      origine = { x: e.clientX, y: e.clientY };
      cibleDepart = e.target;                         // mémorisé ici : avec la capture, la cible de pointerup est toujours la scène
    }
    if (pointeurs.size === 2) {
      aBouge = true;                                  // un pincement n'est jamais un clic
      const [a, b] = [...pointeurs.values()];
      depart = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, s };
    }
  });

  scene.addEventListener("pointermove", (e) => {
    const avant = pointeurs.get(e.pointerId);
    if (!avant) return;
    const apres = { x: e.clientX, y: e.clientY };
    pointeurs.set(e.pointerId, apres);
    // Seuil de 5 px depuis le point de départ : un clic un peu tremblant reste un clic
    if (!aBouge && Math.hypot(apres.x - origine.x, apres.y - origine.y) > 5) aBouge = true;

    if (pointeurs.size === 2 && depart) {                  // pincer
      const [a, b] = [...pointeurs.values()];
      zoomer(depart.s * (Math.hypot(a.x - b.x, a.y - b.y) / depart.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (pointeurs.size === 1 && s > 1 && aBouge) {  // glisser
      scene.classList.add("is-dragging");
      deplacer(apres.x - avant.x, apres.y - avant.y);
    }
  });

  const relacher = (e) => {
    pointeurs.delete(e.pointerId);
    if (pointeurs.size < 2) depart = null;
    if (!pointeurs.size) scene.classList.remove("is-dragging");
  };
  scene.addEventListener("pointerup", (e) => {
    if (!pointeurs.has(e.pointerId)) return;
    const simpleClic = !aBouge && pointeurs.size === 1;
    relacher(e);
    if (!simpleClic) return;
    // Clic sans glisser : sur l'image, il alterne zoom ×2,5 (à cet endroit) / taille normale ;
    // sur le fond, il ferme la modale (seulement hors zoom, pour ne pas la fermer par erreur).
    if (s > 1) reinitialiser();
    else if (cibleDepart === grande) zoomer(2.5, e.clientX, e.clientY, true);
    else dlg.close();
  });
  scene.addEventListener("pointercancel", relacher);
})();
