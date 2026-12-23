/* SURVIVE THE NIGHT — trois monstres, puis l'aube et les vœux.
   main.js relie les modules : états du jeu (accueil, jeu, pause, passage, morsure, perdu, gagne, generique), caméra et boucle. */
import * as THREE from 'three';
import { JOUEUR } from './reglages.js';
import { Joueur } from './joueur.js';
import { Araignee } from './monstres/araignee.js';
import { Taupe } from './monstres/taupe.js';
import { Chenille } from './monstres/chenille.js';
import { creerDecor } from './rendu/decor.js';
import { faisceau } from './rendu/materiaux.js';
import { chargerImage, chargerModele } from './rendu/charger.js';
import { demarrerSon, suspendreSon, SONS } from './son.js';
import * as ui from './interface.js';
import { ouvrirGenerique, fermerGenerique, cibleGenerique } from './generique.js';

/* Couleurs brutes : le rouge affiché est exactement celui du code hexadécimal */
THREE.ColorManagement.enabled = false;

/* L'ordre du tableau est l'ordre de la nuit. Tous les monstres ont les mêmes méthodes : le moteur les traite pareil. */
const NUIT = [Araignee, Taupe, Chenille];
const canvas = document.querySelector('#scene');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
canvas.tabIndex = -1;

let rendu;
ui.traduire();
try {
  rendu = new THREE.WebGLRenderer({ canvas, antialias: true });
  rendu.outputColorSpace = THREE.LinearSRGBColorSpace;
  await lancer();
} catch (erreur) {
  console.error(erreur);
  ui.montrerEcran('erreur');
}

async function lancer() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, .1, 80);
  const adresse = new URLSearchParams(location.search);
  /* ?monstre=2 dans l'adresse : commence directement par la taupe, pour tester */
  const premier = Math.max(0, Math.min(NUIT.length, +adresse.get('monstre') || 1) - 1);
  /* L'accueil se lit pendant le chargement. Clic trop tôt : le bouton fait patienter et la partie part toute seule. */
  let presse = false, pret = false;
  ui.montrerEcran('accueil', () => { demarrerSon(); presse = true; if (pret) commencer(premier); else ui.patienter(); });

  /* On n'attend que la forêt et le premier monstre. Les autres arrivent pendant qu'on joue. */
  const commun = Promise.all([chargerImage('textures/spirale.webp'), creerDecor(scene, chargerImage)]);
  const monstres = [], arrivees = [];
  const inviter = n => arrivees[n] ??= Promise.all([chargerModele(NUIT[n].fichier), commun])
    .then(([modele, [dessinSpirale, decor]]) => { monstres[n] = new NUIT[n](scene, modele, dessinSpirale, decor); })
    .catch(erreur => { arrivees[n] = null; throw erreur; });   // oublié : la prochaine demande réessaie
  await inviter(premier);
  const [, decor] = await commun;
  const joueur = new Joueur(canvas);
  const aApprendre = NUIT.map(() => true);                // une leçon par monstre, jouée une seule fois
  let rang = premier, monstre = monstres[rang];
  const ecran = new THREE.Vector3(), regard = new THREE.Vector3();
  let etat = 'accueil', avant = 0, secousse = 0, noirceur = 0, pouls = 0, voyage = 0;
  let visible = true, finesse = Math.min(devicePixelRatio, 2), images = 0, cumul = 0, source = [0, 0], vedette = null, entree = '', tableau = 0;                 // source : position de la lanterne à l'écran

  function dimensionner() {
    const l = innerWidth, h = innerHeight;
    rendu.setPixelRatio(finesse);                         // 2 au plus : au-delà, le coût explose sans gain visible
    rendu.setSize(l, h, false);
    camera.aspect = l / h;
    /* En portrait on élargit le champ pour garder les trois positions à l'écran */
    const largeur = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) / camera.aspect);
    camera.fov = Math.min(88, Math.max(55, THREE.MathUtils.radToDeg(largeur)));
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', dimensionner);
  dimensionner();

  /* --- États --- */
  function passer(nouveau) {
    etat = nouveau;
    joueur.actif = etat === 'jeu';
    if (etat === 'jeu') ui.cacherEcran(); else joueur.relacher();
  }
  function commencer(nouveauRang = rang) {
    demarrerSon();
    rang = nouveauRang; monstre = monstres[rang]; vedette = null;
    monstres.forEach(m => { if (m !== monstre) m.cacher(); });
    joueur.reinitialiser(); monstre.reinitialiser(aApprendre[rang]);
    secousse = noirceur = voyage = 0; ui.consigne(aApprendre[rang] ? monstre.consigneDepart : null);
    ui.afficherVies(joueur.vies, JOUEUR.vies);
    passer('jeu');
  }
  function pause() {
    if (etat !== 'jeu') return;
    passer('pause'); suspendreSon();
    ui.montrerEcran('pause', () => { demarrerSon(); passer('jeu'); }, { cle: 'passer', action: finir });
  }
  function perdre() { passer('perdu'); ui.montrerEcran(monstre.ecranDefaite, () => commencer(), { cle: 'passer', action: finir }); }   // on reprend au monstre en cours
  function vaincre() {
    if (rang + 1 === NUIT.length) return saluer();
    passer('passage'); ui.consigne(NUIT[rang + 1].annonce);
    inviter(rang + 1).catch(echouer);
  }
  function saluer() { passer('gagne'); ui.montrerEcran('gagne', () => commencer(0), { cle: 'origines', action: raconter, images: ['maman', 'alien', 'dune', 'nosferatu'] }); }
  function echouer(erreur) { console.error(erreur); passer('erreur'); suspendreSon(); ui.montrerEcran('erreur'); }
  /* Générique : la nuit revient, les bêtes entrent en scène l'une après l'autre. Le dernier tableau est la forêt seule. */
  function raconter() {
    passer('generique'); demarrerSon(); ui.basculerGenerique(true); joueur.reinitialiser(); joueur.guide = true;
    ouvrirGenerique(n => {
      monstres.forEach(m => m.cacher());
      vedette = null; tableau = n; noirceur = 1.33;
      const entrer = () => {
        if (etat !== 'generique' || tableau !== n) return;    // le joueur a déjà tourné la page
        monstre = vedette = monstres[n]; vedette.reinitialiser(false); entree = vedette.etat;
      };
      if (monstres[n]) entrer();
      else if (n < NUIT.length) inviter(n).then(entrer).catch(console.error);   // pas encore là : la forêt seule, puis la bête
    }, () => { fermerGenerique(); ui.basculerGenerique(false); joueur.guide = false; finir(); });
  }
  const spectateur = { position: 1, x: 0, lanterne: { allumee: false }, blesser: () => false };
  const muet = { consigne() {}, dire() {} };
  function saluerEnScene(dt) {
    const [x, y] = cibleGenerique(), k = 1 - Math.exp(-dt * 7);
    joueur.viseeX += (x - joueur.viseeX) * k; joueur.viseeY += (y - joueur.viseeY) * k;
    source = ui.dessinerViseur(joueur.viseeX, joueur.viseeY, true, [innerWidth / 2, innerHeight - 190]);   // lanterne posée au centre, elle ne fait que pivoter
    if (!vedette) return;
    vedette.calme = calme.matches;
    /* Son entrée finie, la bête garde la pose : aucune attaque, aucune spirale */
    if (vedette.etat !== entree) {
      if (vedette.etat !== vedette.salut) vedette.aller(vedette.salut);
      vedette.chrono = Math.min(vedette.chrono, .5);
      vedette.spiralesOuvertes.forEach(s => { s.ouverte = false; });
    }
    vedette.avancer(dt, spectateur, () => false, camera, muet);
  }
  /* « Filer jusqu'au matin » : personne ne doit rater les vœux parce que le jeu est trop difficile */
  function finir() { demarrerSon(); monstres.forEach(m => m.cacher()); decor.aube(1); noirceur = voyage = 0; saluer(); }

  document.querySelector('#pause').onclick = pause;
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  /* Clic en dehors du jeu (dans la page qui l'accueille) : les touches n'arrivent plus, donc pause */
  addEventListener('blur', pause);
  /* Hors de l'écran dans la page du portfolio : pause, et plus aucun dessin (batterie) */
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) pause(); }).observe(canvas);
  /* La carte graphique peut couper la 3D (mémoire, veille) : on le dit plutôt que de figer l'image */
  canvas.addEventListener('webglcontextlost', () => { passer('erreur'); suspendreSon(); ui.montrerEcran('erreur'); });

  /* Résolution adaptative : si deux secondes de jeu passent sous 40 images par seconde, on dessine moins de pixels */
  function surveiller(dt) {
    if (etat !== 'jeu' || document.hidden) { images = cumul = 0; return; }
    images++; cumul += dt;
    if (cumul < 2) return;
    if (images / cumul < 40 && finesse > 1.5) { finesse = 1.5; dimensionner(); }
    images = cumul = 0;
  }

  /* --- Visée --- */
  function placeEcran(spirale) {
    spirale.objet.getWorldPosition(ecran).project(camera);
    return { x: (ecran.x + 1) / 2 * innerWidth, y: (1 - ecran.y) / 2 * innerHeight };
  }
  function eclaire(spirale) {
    if (!joueur.lanterne.allumee || !spirale.ouverte || spirale.defaite) return false;
    /* Une seule spirale à la fois : la plus proche du centre du faisceau */
    const ecart = s => { const p = placeEcran(s); return Math.hypot(p.x - joueur.viseeX, p.y - joueur.viseeY); };
    const d = ecart(spirale);
    return d < (spirale.rayon ?? ui.rayonLumiere()) && monstre.spiralesOuvertes.every(s => ecart(s) >= d);
  }
  joueur.changerCible = sens => {
    const liste = monstre.spiralesOuvertes.sort((a, b) => placeEcran(a).x - placeEcran(b).x);
    if (liste.length) joueur.cible = liste[(liste.indexOf(joueur.cible) + sens + liste.length) % liste.length];
  };
  function suivreCible(dt) {
    if (joueur.cible && (joueur.cible.defaite || !joueur.cible.ouverte)) joueur.cible = null;
    /* Au clavier, une spirale seule est visée automatiquement */
    if (!joueur.cible && joueur.espace && monstre.spiralesOuvertes.length === 1) joueur.cible = monstre.spiralesOuvertes[0];
    if (!joueur.cible) return;
    const p = placeEcran(joueur.cible), k = 1 - Math.exp(-dt * 12);
    joueur.viseeX += (p.x - joueur.viseeX) * k; joueur.viseeY += (p.y - joueur.viseeY) * k;
  }

  /* --- Boucle --- */
  function simuler(dt) {
    SONS.lanterne(etat === 'jeu' && joueur.lanterne.allumee);
    SONS.gratter(etat === 'jeu' && monstre.spiralesOuvertes.some(eclaire));
    monstre.calme = calme.matches;
    if (etat === 'generique') saluerEnScene(dt);
    else ui.montrerViseur(!monstre.finie);
    if (etat === 'morsure' && monstre.avancer(dt, joueur, () => false, camera, ui) === 'devore') perdre();
    /* Entre deux monstres : fondu au noir, on change de monstre dans le noir, puis la scène revient */
    if (etat === 'passage' && (voyage += dt / 1.2) >= 1 && monstres[rang + 1]) {   // pas encore chargé : on reste dans le noir
      commencer(rang + 1); noirceur = 1.33;
    }
    if (etat === 'jeu') {
      /* Dernière vie : le cœur s'entend */
      pouls = joueur.vies === 1 ? pouls + dt : 0;
      if (pouls > .95) { pouls = 0; SONS.coeur(); }
      if (monstre.finie) joueur.relacher();
      joueur.avancer(dt);
      suivreCible(dt);
      const evenement = monstre.avancer(dt, joueur, eclaire, camera, ui);
      if (!monstre.lecon) aApprendre[rang] = false;       // apprise : on ne la rejoue pas après une défaite
      if (evenement === 'touche') {
        secousse = 1; noirceur = 1; SONS.touche(); ui.dire('touche', 1);
        ui.afficherVies(joueur.vies, JOUEUR.vies);
        if (joueur.vies <= 0) { joueur.lanterne.allumee = false; ui.consigne(null); passer('morsure'); monstre.mordre(); }
      }
      if (evenement === 'vaincue') vaincre();
      ui.dessinerPositions(joueur.position, monstre.menace);
      source = ui.dessinerViseur(joueur.viseeX, joueur.viseeY, joueur.lanterne.allumee);
    }
    secousse = Math.max(0, secousse - dt * 2.5);
    noirceur = Math.max(0, noirceur - dt * 1.6);
    ui.assombrir(Math.max(noirceur * .75, voyage * 1.4));                         // un fondu noir remplace les flashs blancs du jeu 2D
  }
  function dessiner(temps) {
    const s = calme.matches ? 0 : secousse * .16, souffle = calme.matches ? 0 : Math.sin(temps * 1.3) * .03;
    camera.position.set(joueur.x + Math.sin(temps * 70) * s, 1.7 + souffle + Math.cos(temps * 55) * s, 8 - (monstre.attraction ?? 0) * .9);
    camera.lookAt(regard.set(joueur.x * .35, etat === 'generique' && camera.aspect < 1 ? .9 : 3.1, -2));
    camera.updateMatrixWorld();
    const r = rendu.getPixelRatio(), l = joueur.lanterne;
    faisceau.uCentre.value.set(joueur.viseeX * r, (innerHeight - joueur.viseeY) * r);
    faisceau.uSource.value.set(source[0] * r, (innerHeight - source[1]) * r);
    faisceau.uRayon.value = ui.rayonLumiere() * r * (etat === 'generique' ? 1.9 : 1);
    faisceau.uForce.value += (((l.allumee && etat === 'jeu') || etat === 'generique' ? 1 : 0) - faisceau.uForce.value) * .35;
    rendu.render(scene, camera);
  }
  function boucle(ms) {
    const t = ms / 1000, dt = Math.min(.05, t - avant);   // dt plafonné : pas de saut après un ralentissement
    avant = t;
    if (visible) {
      surveiller(dt);
      if (etat !== 'pause') simuler(dt * ui.vitesse());
      dessiner(t);
    }
    requestAnimationFrame(boucle);
  }

  requestAnimationFrame(boucle);
  pret = true;
  if (presse) commencer(premier);
  /* Un par un, dans l'ordre de la nuit : le prochain monstre passe toujours en premier */
  (async () => { for (const n of NUIT.keys()) await inviter(n); })().catch(console.error);

  /* ?debug dans l'adresse : accès depuis la console pour tester une situation précise */
  if (adresse.has('debug')) window.jeu = { joueur, monstres, camera, rendu, simuler, dessiner, commencer, placeEcran, get etat() { return etat; }, get monstre() { return monstre; } };
}
