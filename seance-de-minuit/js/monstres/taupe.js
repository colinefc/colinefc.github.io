/* LA TAUPE — modèle : modeles/taupe.glb (pièces emboîtées), animé ici en tournant ses articulations.
   Elle est aveugle mais sent la chaleur de la lanterne : il faut savoir l'éteindre.
   Machine à états : sortie → flaire → ouverte → tunnel → griffe → sortie…
   - flaire  : gueule fermée. Une lumière qui dure la fait plonger tout de suite.
   - ouverte : la spirale est au fond de la gorge, c'est le moment d'éclairer.
   - tunnel  : elle creuse vers le joueur. Lanterne allumée, elle le suit ; éteinte, elle garde sa première cible.
   Fins : « mort » (elle s'enfonce) ou « morsure » (elle jaillit sur le joueur). */
import * as THREE from 'three';
import { TAUPE as R, JOUEUR, COULEURS, IMAGES_PAR_SECONDE } from '../reglages.js';
import { encre } from '../rendu/materiaux.js';
import { Spirale } from '../rendu/spirale.js';
import { SONS } from '../son.js';

const Z = -2, Z_JOUEUR = 2.2;
const ENTERREE = -7;                                      // assez bas pour que les griffes disparaissent
const GORGE = new THREE.Vector3(-.26, 4.5, .6);           // place de la spirale, dans le repère du tronc
const SORTIES = [0, -1.1, 1.1];                           // elle ne ressort jamais deux fois au même endroit
const SEGMENTS = 14, MOTTES = 10;
/* Dans l'image du modèle, le tronc bouche ouverte est à droite du tronc bouche fermée (voir construire_taupe.py) */
const ATLAS = { largeur: 1320, hauteur: 960, decalage: 340, haut: 83, levre: 165, menton: 430, fin: 575 };
const ECHELLE = .0065;                                    // mètres par pixel du dessin
/* Angles des bras : [épaule, coude, poignet]. Positif = vers le haut. */
const POSES = { repos: [0, 0, 0], flaire: [-.12, .1, -.15], ouverte: [.35, -.5, -.1], plonge: [.7, -.6, 0], mort: [.95, -.85, .1] };

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const borne = t => Math.max(0, Math.min(1, t));
const adouci = t => t * t * (3 - 2 * t);
const melange = (a, b, t) => a + (b - a) * t;

export class Taupe {
  static fichier = 'modeles/taupe.glb'; static annonce = 'passage';
  constructor(scene, modele, dessinSpirale) {
    this.consigneDepart = 'leconNoir'; this.ecranDefaite = 'perduTaupe'; this.salut = 'ouverte';
    this.groupe = new THREE.Group();
    scene.add(this.groupe);
    const piece = nom => {
      const p = modele.getObjectByName(nom);
      if (!p) throw new Error(`Pièce absente de taupe.glb : ${nom}`);
      return p;
    };
    this.tronc = piece('tronc'); this.machoire = piece('machoire');
    this.menton = this.machoire.position.y;
    this.bras = [-1, 1].map(cote => ({ cote, os: ['bras', 'avant', 'main'].map(n => piece(`${n}_${cote < 0 ? 'g' : 'd'}`)) }));

    const dessin = this.machoire.material.map;
    dessin.colorSpace = THREE.NoColorSpace; dessin.anisotropy = 4;
    this.encre = encre(COULEURS.noir, { dessin, mode: 'relief' });
    this.encreTronc = encre(COULEURS.noir, { dessin, mode: 'relief' });
    this.encreTronc.uniforms.uDecalage.value = ATLAS.decalage / ATLAS.largeur;
    modele.traverse(m => { if (m.isMesh) { m.material = m === this.tronc ? this.encreTronc : this.encre; m.frustumCulled = false; } });

    /* Griffe qui jaillit devant le joueur : une copie de sa main */
    this.griffe = piece('main_g').clone();
    this.griffe.scale.setScalar(1.55);

    const noir = encre(COULEURS.noir);
    this.bosse = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8));
    this.marque = new THREE.Mesh(new THREE.RingGeometry(.55, .8, 24));
    this.marque.rotation.x = -Math.PI / 2;
    /* Fissure : une bande en zigzag, redessinée à chaque pose entre la taupe et sa cible */
    const bande = new THREE.BufferGeometry(), index = [];
    bande.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3));
    bande.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 4), 2));
    for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    bande.setIndex(index);
    /* Dessinées après la forêt du premier plan, qui sinon les cacherait */
    const parDessus = couleur => Object.assign(encre(couleur), { transparent: true, depthTest: false });
    this.fissure = new THREE.Mesh(bande, parDessus(COULEURS.ciel)); this.fissure.renderOrder = 24;
    this.bosse.material = parDessus(COULEURS.noir); this.bosse.renderOrder = 23;
    this.marque.material = parDessus(COULEURS.ciel); this.marque.renderOrder = 25;
    this.fissure.frustumCulled = false;
    /* Mottes de terre projetées */
    const motte = new THREE.IcosahedronGeometry(1, 0);
    this.mottes = Array.from({ length: MOTTES }, () => ({ objet: new THREE.Mesh(motte, noir), vitesse: v(0, 0, 0) }));

    this.spirale = new Spirale(dessinSpirale);
    this.nid = new THREE.Group();                         // réduit la spirale pour qu'elle tienne dans la gorge
    this.nid.scale.setScalar(.85); this.nid.add(this.spirale.objet);
    this.groupe.add(this.tronc, this.griffe, this.bosse, this.marque, this.fissure, this.nid, ...this.mottes.map(m => m.objet));
    this.depart = v(0, 0, 0); this.arrivee = v(0, 0, 0);
    this.groupe.visible = false;
  }

  reinitialiser(lecon = false) {
    this.groupe.visible = true;
    this.lecon = lecon;
    this.temps = 0; this.depuisImage = 1; this.defaites = 0; this.sursaut = 0; this.menace = -1; this.cible = 1;
    this.chaleur = 0; this.gueule = 0; this.x = 0; this.y = ENTERREE; this.passage = 0; this.morte = false;
    this.angles = [...POSES.repos]; this.griffeY = ENTERREE;
    this.tronc.rotation.set(0, 0, 0);
    this.encre.uniforms.uVie.value = this.encreTronc.uniforms.uVie.value = 1;
    this.mottes.forEach(m => { m.objet.visible = false; });
    this.spirale.reinitialiser();
    this.sortir();
  }
  cacher() { this.groupe.visible = false; }
  aller(etat) { this.etat = etat; this.chrono = 0; }
  duree(nom) { return R[nom] * Math.pow(1 - R.acceleration, this.defaites); }
  get finie() { return this.etat === 'mort' || this.etat === 'morsure'; }
  get spiralesOuvertes() { return this.spirale.ouverte && !this.spirale.defaite ? [this.spirale] : []; }

  sortir() {
    this.x = SORTIES[this.passage++ % SORTIES.length];
    this.aller('sortie'); SONS.fouiller(false); SONS.jaillir(this.x);
    this.projeter(this.x, Z + .4, 1.3);
  }
  plonger(joueur, provoquee) {
    this.spirale.ouverte = false; this.chaleur = 0;
    this.provoquee = provoquee;
    this.menace = this.cible = joueur.position;
    this.projeter(this.x, Z + .4, 1);
    this.aller('tunnel'); SONS.plonger(); SONS.fouiller(true);
  }
  mordre() {
    this.spirale.ouverte = false; this.menace = -1;
    this.depart.set(JOUEUR.positions[this.cible], ENTERREE, 0);
    SONS.fouiller(false); this.aller('morsure'); SONS.morsure();
  }
  projeter(x, z, force) {
    this.mottes.forEach((m, i) => {
      const a = i / MOTTES * Math.PI * 2, r = Math.random();
      m.objet.visible = true;
      m.objet.position.set(x + Math.cos(a) * .5, .1, z + Math.sin(a) * .3);
      m.objet.scale.setScalar(.06 + r * .12);
      m.vitesse.set(Math.cos(a) * (1 + r) * force, (3.5 + r * 4) * force, Math.sin(a) * force);
    });
  }

  /* Renvoie 'touche' (joueur blessé), 'vaincue', 'devore' ou null */
  avancer(dt, joueur, eclaire, camera, ui) {
    this.temps += dt; this.chrono += dt;
    this.sursaut = Math.max(0, this.sursaut - dt * 2);
    this.camera = camera;
    const lumiere = joueur.lanterne.allumee;
    let evenement = null;

    switch (this.etat) {
      case 'sortie':
        if (this.chrono >= this.duree('sortie')) { this.aller('flaire'); SONS.renifler(); }
        break;
      case 'flaire':
        /* Une étincelle passe inaperçue, une lumière qui dure non */
        this.chaleur = Math.max(0, this.chaleur + (lumiere ? dt : -dt * 2));
        if (this.chaleur > R.tolerance) { ui.dire('sentie', 1.6); this.plonger(joueur, true); }
        else if (this.chrono >= this.duree('flaire')) {
          this.aller('ouverte'); this.spirale.ouverte = true; SONS.hurler();
          if (this.lecon) ui.consigne('leconGorge');
        }
        break;
      case 'ouverte':
        if (this.lecon) this.chrono = 0;                  // leçon : la gueule reste ouverte
        if (this.chrono >= R.ouverte) this.plonger(joueur, false);
        break;
      case 'tunnel': {
        const duree = this.duree(this.provoquee ? 'charge' : 'tunnel');
        /* Elle suit la chaleur, mais fixe sa cible un peu avant de frapper : l'esquive reste possible */
        if (lumiere && this.chrono < duree - R.verrou) this.menace = this.cible = joueur.position;
        if (this.chrono >= duree) {
          this.aller('griffe'); this.frappe = false; SONS.fouiller(false); SONS.frappe(this.cible - 1);
          this.projeter(JOUEUR.positions[this.cible], Z_JOUEUR - .6, .8);
        }
        break;
      }
      case 'griffe':
        if (!this.frappe && this.chrono >= .08) {
          this.frappe = true; this.menace = -1;
          if (joueur.position === this.cible && joueur.blesser()) evenement = 'touche';
        }
        if (this.chrono >= R.griffe) this.sortir();
        break;
      case 'morsure': if (this.chrono >= (this.calme ? .3 : R.morsure + .45)) evenement = 'devore'; break;
      case 'mort': if (this.chrono >= R.mort && !this.morte) { this.morte = true; evenement = 'vaincue'; } break;
    }

    if (this.spirale.avancer(dt, eclaire(this.spirale), R.derouler, R.oubli, camera)) {
      this.defaites++; this.sursaut = 1; ui.consigne(null);
      if (this.defaites === R.spirales) { this.menace = -1; this.aller('mort'); SONS.mourirTaupe(); }
      else {
        SONS.defaite();
        if (this.lecon) { this.lecon = false; ui.dire('suiteTaupe', 3.5); }
        this.spirale.reinitialiser();
        this.plonger(joueur, false);
      }
    }

    this.depuisImage += dt;
    if (this.depuisImage >= 1 / IMAGES_PAR_SECONDE) { this.poser(Math.min(this.depuisImage, .2)); this.depuisImage = 0; }
    return evenement;
  }

  poser(dt) {
    const vers = (a, b, vitesse) => a + (b - a) * (1 - Math.exp(-dt * vitesse));
    const e = this.etat, mort = e === 'mort', dehors = e === 'flaire' || e === 'ouverte';
    const bond = e === 'morsure' && !this.calme ? Math.ceil(borne(this.chrono / R.morsure) * 7) / 7 : 0;

    /* Gueule */
    let but = 0;
    if (e === 'ouverte') but = !this.lecon && this.chrono > R.ouverte - .4 ? .6 : 1;   // elle commence à se refermer : dernier avertissement
    if (mort) but = 1;
    this.gueule = bond ? Math.min(1, bond * 1.4) : vers(this.gueule, but, 13);
    this.ouvrirGueule(this.gueule);

    /* Corps : il sort de terre, flaire, s'enfonce */
    if (e === 'sortie') this.y = ENTERREE * (1 - adouci(borne(this.chrono / this.duree('sortie'))));
    else if (dehors) this.y = 0;
    else if (mort) this.y = ENTERREE * 1.3 * Math.pow(borne((this.chrono - .5) / (R.mort - .7)), 1.6);
    else if (!bond) this.y = vers(this.y, ENTERREE, 7);
    const tremble = mort ? .1 : this.sursaut * .12 + (e === 'ouverte' ? .02 : 0);
    this.tronc.position.set(this.x + Math.sin(this.temps * 60) * tremble, this.y, Z);
    this.tronc.rotation.z = e === 'flaire' ? Math.sin(this.temps * 2.6) * .06 : vers(this.tronc.rotation.z, 0, 8);
    this.tronc.rotation.y = e === 'flaire' ? Math.sin(this.temps * 1.7) * .3 : vers(this.tronc.rotation.y, 0, 10);
    if (bond) this.bondir(bond);

    /* Bras */
    const pose = POSES[mort ? 'mort' : e === 'morsure' ? 'ouverte' : dehors ? e : 'plonge'];
    this.angles = this.angles.map((a, i) => vers(a, pose[i], mort ? 3 : 9));
    for (const { cote, os } of this.bras) os.forEach((o, i) => {
      o.rotation.z = cote * (this.angles[i] + Math.sin(this.temps * (2.1 + i) + cote + i * 1.4) * (mort ? .1 : .05));
    });
    /* Tout près de la caméra et vu de biais, le relief des griffes ferait des marches : on l'aplatit pendant le bond */
    this.bras.forEach(({ os }) => { os[0].scale.z = bond ? .1 : 1; });
    const vie = mort ? borne((R.mort - .5 - this.chrono) / .8) : 1;
    this.encre.uniforms.uVie.value = this.encreTronc.uniforms.uVie.value = vie;

    /* Spirale au fond de la gorge */
    this.tronc.updateMatrixWorld();
    this.nid.position.copy(GORGE).applyMatrix4(this.tronc.matrixWorld);

    /* Attaque souterraine */
    const tunnel = e === 'tunnel';
    const duree = this.duree(this.provoquee ? 'charge' : 'tunnel');
    const trajet = tunnel ? borne((this.chrono - .15) / (duree - .15)) : 1;
    this.marque.visible = this.menace >= 0;
    this.marque.position.set(JOUEUR.positions[this.cible], .03, Z_JOUEUR);
    this.marque.scale.setScalar(1.7 - .8 * trajet);
    this.fissure.visible = tunnel;
    this.bosse.visible = tunnel && trajet > 0;
    if (this.fissure.visible) this.tracer(trajet);
    this.griffeY = e === 'griffe' && this.chrono < R.griffe - .2 ? 0 : vers(this.griffeY, ENTERREE, 9);
    this.griffe.visible = this.griffeY > ENTERREE * .8 && !bond;
    this.griffe.position.set(JOUEUR.positions[this.cible], .2 + this.griffeY, Z_JOUEUR - .7);
    this.griffe.rotation.z = Math.sin(this.temps * 40) * .04;

    for (const m of this.mottes) if (m.objet.visible) {
      m.vitesse.y -= 16 * dt; m.objet.position.addScaledVector(m.vitesse, dt);
      if (m.objet.position.y < -.2) m.objet.visible = false;
    }
  }

  /* 0 = fermée, 1 = grande ouverte : une ligne descend et révèle le dessin bouche ouverte */
  ouvrirGueule(g) {
    const ligne = g > .96 ? ATLAS.fin : g < .02 ? 0 : melange(ATLAS.levre, ATLAS.menton, g);
    this.encreTronc.uniforms.uLigne.value = (ligne - ATLAS.haut) / ATLAS.hauteur;
    this.machoire.visible = g > .05;
    this.machoire.position.y = this.menton + (1 - g) * (ATLAS.menton - ATLAS.levre) * ECHELLE;
    this.machoire.scale.y = Math.min(1, .25 + g);
  }

  tracer(t) {
    const p = this.fissure.geometry.attributes.position, but = JOUEUR.positions[this.cible];
    let x = this.x, z = Z;
    for (let i = 0; i <= SEGMENTS; i++) {
      const k = i / SEGMENTS * t;
      const zigzag = i === 0 ? 0 : (i % 2 ? 1 : -1) * (.26 + .12 * Math.sin(i * 5.3));
      x = melange(this.x, but, k) + zigzag; z = melange(Z, Z_JOUEUR, k);
      const l = .03 + .1 * (1 - i / SEGMENTS) * (i ? 1 : .3);
      p.setXYZ(i * 2, x - l, .025, z); p.setXYZ(i * 2 + 1, x + l, .025, z);
    }
    p.needsUpdate = true;
    this.bosse.position.set(x, 0, z);
    this.bosse.scale.set(.9, melange(.85, .22, t) + Math.sin(this.temps * 30) * .06, .7);   // basse en arrivant, pour ne pas cacher la fissure
  }

  /* Elle jaillit du sol et amène sa gorge devant la caméra */
  bondir(t) {
    const c = this.camera;
    c.getWorldDirection(this.arrivee).multiplyScalar(2.6).add(c.position).sub(GORGE);
    this.tronc.position.lerpVectors(this.depart, this.arrivee, 1 - (1 - t) * (1 - t));
    this.tronc.rotation.set(0, 0, 0);
  }
}
