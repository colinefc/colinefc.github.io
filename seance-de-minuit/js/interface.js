/* INTERFACE — tout ce qui est en HTML par-dessus la 3D : écrans, vies, viseur, messages. */
import { TEXTES, langue, changerLangue } from './textes.js';
import { LANTERNE } from './reglages.js';
import { basculerSon, sonActif } from './son.js';

const $ = s => document.querySelector(s);
const jeu = $('#jeu'), hud = $('#hud'), ecran = $('#ecran'), viseur = $('#viseur'), voile = $('#voile');
const lanterne = $('#lanterne'), message = $('#message'), cases = [...document.querySelectorAll('#positions li')];
const SPIRALE = 'M12 12c0-2 3-2 3 0 0 4-6 4-6 0 0-6 9-6 9 0 0 8-12 8-12 0C6 2 21 2 21 12';
const tactile = matchMedia('(pointer: coarse)');
let patience = false;                                     // le joueur a cliqué avant la fin du chargement
let lent = false;                                         // vitesse ralentie, au choix du joueur
let minuterie = 0, consigneActuelle = null;

/* Écrit la page dans la langue choisie : ce qui n'est pas dans un écran */
export function traduire() {
  document.documentElement.lang = langue;
  document.title = TEXTES.accueil.titre;
  $('#scene').setAttribute('aria-label', TEXTES.scene);
  $('#pause').textContent = TEXTES.boutonPause;
  $('.pas--gauche').textContent = TEXTES.gauche; $('.pas--droite').textContent = TEXTES.droite;
}
function bouton(texte, action, classe = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = classe; b.textContent = texte();
  b.onclick = () => { action(); b.textContent = texte(); };   // le texte suit l'état : son coupé, vitesse…
  return b;
}
/* Grand bouton illustré, pour donner envie d'ouvrir les références */
function invitation({ cle, action, images }) {
  const b = bouton(() => '', action, 'invitation'), bande = document.createElement('span');
  b.textContent = '';
  images.forEach(n => { const i = new Image(320, 200); i.src = `img/references/${n}.webp`; i.alt = ''; bande.append(i); });
  const [accroche, appel] = TEXTES[cle].map((t, i) => { const e = document.createElement(i ? 'span' : 'strong'); e.textContent = t; return e; });
  b.append(bande, accroche, appel);
  return b;
}
/* second : deuxième bouton facultatif, { cle du texte, action } */
export function montrerEcran(cle, action, second) {
  const t = TEXTES[cle];
  $('#ecran-titre').textContent = t.titre;
  $('#ecran-texte').innerHTML = t.texte;
  const zone = $('#ecran-actions'), reglages = $('#ecran-reglages');
  zone.replaceChildren(); reglages.replaceChildren();
  if (t.action) {
    const jouer = bouton(() => patience ? TEXTES.patience : t.action, action, 'principal');
    zone.append(jouer);
    if (second?.images) zone.prepend(invitation(second));
    else if (second) zone.append(bouton(() => TEXTES[second.cle], second.action));
    const autre = bouton(() => TEXTES.autreLangue, () => { changerLangue(); traduire(); montrerEcran(cle, action, second); reglages.lastChild.focus(); });
    autre.lang = langue === 'fr' ? 'en' : 'fr';
    reglages.append(
      bouton(() => TEXTES.son[sonActif() ? 0 : 1], basculerSon),
      bouton(() => TEXTES.allure[lent ? 1 : 0], () => { lent = !lent; }),
      autre);
  }
  jeu.classList.toggle('aube', cle === 'gagne');
  ecran.hidden = false; hud.hidden = true; jeu.classList.remove('en-jeu');
  zone.firstChild?.focus({ preventScroll: true });       // une fois l'écran visible : un élément caché refuse le focus
}
/* Le générique remplace l'écran, mais garde la lanterne */
export function basculerGenerique(oui) {
  jeu.classList.toggle('generique', oui); jeu.classList.remove('aube');
  if (oui) { ecran.hidden = true; montrerViseur(true); }
}
export function vitesse() { return lent ? .7 : 1; }
export function patienter() { patience = true; }
export function cacherEcran() {
  patience = false;
  ecran.hidden = true; hud.hidden = false; jeu.classList.add('en-jeu');
  $('#scene').focus({ preventScroll: true });
}

export function afficherVies(n, total) {
  const zone = $('#vies');
  zone.setAttribute('aria-label', TEXTES.vies(n));
  zone.innerHTML = Array.from({ length: total }, (_, i) =>
    `<svg viewBox="0 0 24 24" class="${i < n ? '' : 'perdue'}" aria-hidden="true"><path d="${i < n ? SPIRALE : 'M4 12h16'}"/></svg>`).join('');
}
function ecrire(cle) {
  const t = cle ? TEXTES.aides[cle] : '';
  message.textContent = Array.isArray(t) ? t[tactile.matches ? 1 : 0] : t;
}
/* Consigne : reste affichée jusqu'à la suivante. Message : passager, puis la consigne revient. */
export function consigne(cle) { clearTimeout(minuterie); consigneActuelle = cle; ecrire(cle); }
export function dire(cle, duree = 2.5) {
  clearTimeout(minuterie);
  ecrire(cle);
  minuterie = setTimeout(() => ecrire(consigneActuelle), duree * 1000);
}
/* Plus petit sur téléphone, sinon le rond couvrirait deux spirales à la fois */
export const rayonLumiere = () => Math.min(LANTERNE.rayon, Math.max(50, innerWidth * .14));
/* Renvoie la position de la lanterne : c'est de là que part le rayon */
export function dessinerViseur(x, y, allumee, posee = null) {
  viseur.style.transform = `translate(${x}px, ${y}px) scale(${rayonLumiere() / LANTERNE.rayon})`;
  jeu.classList.toggle('allume', allumee);
  const portrait = innerWidth < innerHeight;
  const lx = posee ? posee[0] : innerWidth * (portrait ? .5 : .74) + (x / innerWidth - .5) * 40, ly = posee ? posee[1] : innerHeight - (portrait ? 150 : 92);
  lanterne.style.transform = `translate(${lx}px, ${ly}px) rotate(${(x - lx) / innerWidth * 22}deg)`;
  return [lx, ly];
}
export function montrerViseur(oui) { viseur.toggleAttribute('hidden', !oui); lanterne.toggleAttribute('hidden', !oui); }
export function dessinerPositions(ici, danger) {
  cases.forEach((c, i) => { c.classList.toggle('ici', i === ici); c.classList.toggle('danger', [].concat(danger).includes(i)); });
}
export function assombrir(force) { voile.style.opacity = force; }
