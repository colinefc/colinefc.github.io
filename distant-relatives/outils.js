"use strict";

/* Un seul côté de la famille à la fois : ?side=father (par défaut) ou ?side=mother. */
window.COTE = new URLSearchParams(location.search).get("side") === "mother" ? "maternel" : "paternel";
for (const e of document.querySelectorAll("[data-pour]")) if (e.dataset.pour !== window.COTE) e.remove();
for (const a of document.querySelectorAll(".barre .pages a")) if (a.dataset.cote === window.COTE) a.setAttribute("aria-current", "page");

/* Portraits : une gravure si le fond de la photo est uni, sinon la vraie photo. */
const PORTRAITS = new Set(window.FAMILLE.portraits);
const vraiePhoto = (n) => !window.FAMILLE.graves.includes(n);
const imagePortrait = (n, grand = false) => `images/gravures/${n}${vraiePhoto(n) ? ".jpg" : grand ? "-grand.svg" : ".svg"}`;
const altPortrait = (n) => `${vraiePhoto(n) ? "Photo" : "Engraved portrait"} of ${window.FAMILLE.noms[n]}`;
for (const e of document.querySelectorAll("[data-portrait]")) {
  const n = Number.parseInt(e.dataset.portrait, 10);
  const cadre = Object.assign(document.createElement("span"), { className: "visage" });
  cadre.append(Object.assign(new Image(), { src: imagePortrait(n), alt: altPortrait(n), decoding: "async" }));
  e.prepend(cadre);
}

/* Barre du haut : elle se cache en descendant et revient dès qu'on remonte. */
const barre = document.querySelector(".barre");
const volet = barre.querySelector(".volet");
volet.addEventListener("click", (e) => { if (e.target.closest("a")) volet.open = false; });
addEventListener("keydown", (e) => { if (e.key === "Escape" && volet.open) { volet.open = false; volet.firstElementChild.focus(); } });
document.addEventListener("click", (e) => { if (volet.open && !volet.contains(e.target)) volet.open = false; });
let hautAvant = scrollY;
addEventListener("scroll", () => {
  const ecart = scrollY - hautAvant;
  if (Math.abs(ecart) < 6 || volet.open) return; // un tremblement du doigt ne compte pas
  barre.classList.toggle("cachee", ecart > 0 && scrollY > 120 && !barre.contains(document.activeElement));
  hautAvant = scrollY;
}, { passive: true });
barre.addEventListener("focusin", () => barre.classList.remove("cachee"));
