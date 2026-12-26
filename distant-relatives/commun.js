"use strict";

/* Outils et décor partagés par les deux pages. */
const $ = (id) => document.getElementById(id);
const nombre = (n) => n.toLocaleString("en-GB");

function svg(tag, attributs = {}, parent = null, texte) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [cle, valeur] of Object.entries(attributs)) element.setAttribute(cle, valeur);
  if (texte !== undefined) element.textContent = texte;
  if (parent) parent.append(element);
  return element;
}

/* Hasard reproductible : le décor ne change pas d'un chargement à l'autre. */
function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

const grandEcran = matchMedia("(min-width: 60rem)");
const rad = Math.PI / 180;
