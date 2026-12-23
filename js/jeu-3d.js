/* JEU 3D (project-tregor-cinema.html) — « façade » : une affiche légère, le jeu ne se charge qu'au clic.
   Sans JavaScript, l'affiche reste un lien normal vers le jeu en plein écran. */
document.querySelectorAll("[data-jeu-3d]").forEach((affiche) => {
  affiche.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;   // ouvrir dans un nouvel onglet reste possible
    e.preventDefault();
    const cadre = document.createElement("iframe");
    cadre.src = affiche.href;
    cadre.title = affiche.dataset.titre;
    affiche.replaceWith(cadre);
    cadre.focus();                                       // les touches du clavier vont tout de suite au jeu
  });
});
