/**
 * Accueil : aperçu de la galerie, 4 œuvres au hasard à chaque chargement.
 * La liste vient de gallery.html (fetch + DOMParser) : ajouter une image là-bas suffit, rien à recopier ici.
 *  - 3 créations de Coline + 1 inspiration (.work__type), mélangées ;
 *  - formats portrait seulement : les 4 colonnes gardent des hauteurs proches ;
 *  - les 4 images de la visite précédente sont écartées (sessionStorage) : ça change vraiment à chaque fois.
 * Si le chargement échoue, les 4 œuvres écrites dans index.html restent en place.
 */
(async () => {
  const liste = document.querySelector("[data-apercu]");
  if (!liste) return;

  // Mélange de Fisher-Yates : chaque ordre a la même probabilité
  const melanger = (t) => {
    for (let i = t.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  };
  const source = (fig) => fig.querySelector("img").getAttribute("src");

  try {
    const reponse = await fetch("gallery.html");
    if (!reponse.ok) return;
    const page = new DOMParser().parseFromString(await reponse.text(), "text/html");

    let vues = [];
    try { vues = JSON.parse(sessionStorage.getItem("apercu")) || []; } catch { /* stockage bloqué : tant pis */ }

    const figures = [...page.querySelectorAll(".masonry figure.work")].filter((fig) => {
      const img = fig.querySelector("img");
      return +img.getAttribute("height") > +img.getAttribute("width") && !vues.includes(source(fig));
    });
    const inspiration = (fig) => !!fig.querySelector(".work__type");
    const choix = melanger([
      ...melanger(figures.filter((f) => !inspiration(f))).slice(0, 3),
      ...melanger(figures.filter(inspiration)).slice(0, 1),
    ]);
    if (choix.length < 4) return;

    [...liste.children].forEach((li, i) => li.replaceChildren(document.importNode(choix[i], true)));
    document.dispatchEvent(new Event("oeuvres-ajoutees"));   // la modale prépare les nouvelles images
    try { sessionStorage.setItem("apercu", JSON.stringify(choix.map(source))); } catch { /* idem */ }
  } catch { /* hors ligne : on garde les œuvres du HTML */ }
})();
