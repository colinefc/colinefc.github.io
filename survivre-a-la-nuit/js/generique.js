/* LE GÉNÉRIQUE — après les vœux, chaque bête revient, sans attaquer, entourée des œuvres qui l'ont inspirée.
   Tout est lisible sans rien faire. À la souris, la lanterne éclaire la fiche survolée. */
import { REFERENCES } from './references.js';
import { langue } from './textes.js';

const $ = s => document.querySelector(s);
const zone = $('#generique'), liste = $('#generique-oeuvres'), note = $('#generique-note');
const precedent = $('#generique-precedent'), suivant = $('#generique-suivant'), retour = $('#generique-retour');
const large = matchMedia('(min-width: 64rem) and (min-height: 40rem)');   // même seuil que dans jeu.css
let rang = 0, survolee = null, auChangement = () => {};

function element(nom, texte) { const e = document.createElement(nom); e.textContent = texte; return e; }

function montrer(nouveau) {
  rang = nouveau; survolee = null;
  const t = REFERENCES[langue], tableau = t.tableaux[rang];
  $('#generique-titre').textContent = tableau.titre;
  $('#generique-texte').textContent = tableau.texte;
  note.textContent = tableau.note ?? ''; note.hidden = !tableau.note;
  liste.replaceChildren(...tableau.oeuvres.map(([image, titre, auteur, texte]) => {
    const li = document.createElement('li'), img = new Image(320, 200), bloc = document.createElement('div');
    img.src = `img/references/${image}.webp`; img.alt = '';                // décorative : le texte à côté dit tout
    bloc.append(element('h3', titre), element('p', auteur), element('p', texte));
    li.append(img, bloc);
    li.onpointerenter = () => { survolee = li; };
    li.onpointerleave = () => { if (survolee === li) survolee = null; };
    return li;
  }));
  precedent.textContent = t.precedent; suivant.textContent = t.suivant; retour.textContent = t.retour;
  precedent.disabled = rang === 0; suivant.disabled = rang === t.tableaux.length - 1;
  zone.scrollTop = 0;
  auChangement(rang);
}

/* changement(rang) : prévient main.js de faire entrer une autre bête. fin() : retour aux vœux. */
export function ouvrirGenerique(changement, fin) {
  auChangement = changement;
  precedent.onclick = () => { montrer(rang - 1); (precedent.disabled ? suivant : precedent).focus(); };
  suivant.onclick = () => { montrer(rang + 1); (suivant.disabled ? retour : suivant).focus(); };
  retour.onclick = fin;
  zone.hidden = false;
  montrer(0);
  suivant.focus({ preventScroll: true });
}
export function fermerGenerique() { zone.hidden = true; }

/* Où pointe la lanterne : la fiche survolée, sinon la bête */
export function cibleGenerique() {
  if (survolee && large.matches) {
    const r = survolee.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  return [innerWidth / 2, innerHeight * (large.matches ? .42 : .34)];
}
