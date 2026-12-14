// =========================================================
//  Flèche « retour à l'accueil »
//  Ajoutée en haut à droite de chaque mini-jeu avec une seule ligne :
//  <script src="../accueil/retour.js"></script>
//  Elle ne touche pas au code des jeux.
// =========================================================

(() => {
  const style = document.createElement("style");
  style.textContent = `
    .retour-accueil {
      position: fixed;
      top: 12px;
      right: 12px;
      z-index: 99999;
      display: block;
      width: 40px;
      height: 40px;
      color: #fcd033; /* jaune Trégor Cinéma */
      filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.6));
      transition: transform 0.2s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .retour-accueil:hover,
    .retour-accueil:focus-visible { transform: scale(1.15) rotate(-8deg); }
    .retour-accueil:focus-visible { outline: 2px solid #fcd033; outline-offset: 3px; border-radius: 50%; }
    .retour-accueil svg { display: block; width: 100%; height: 100%; }

    /* Jeu d'action : le bouton SON se décale à gauche de la flèche */
    #bouton-son { right: 62px !important; }
  `;
  document.head.append(style);

  const lien = document.createElement("a");
  lien.className = "retour-accueil";
  lien.href = "../index.html";
  lien.title = "Retour à l'accueil";
  lien.setAttribute("aria-label", "Retour à l'accueil");
  lien.innerHTML = `
    <svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="4.5"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M8 36 C 22 37, 34 28, 30 9"/>
      <path d="M22 15 L 30 8 L 36 17"/>
    </svg>`;

  // Le clic sur la flèche ne doit pas déclencher d'action dans le jeu
  lien.addEventListener("pointerdown", (e) => e.stopPropagation());

  document.body.append(lien);
})();
