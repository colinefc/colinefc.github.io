/* L'ARAIGNÉE — modèle : modeles/araignee.glb, posé et animé ici.
   Machine à états : descente → pliee → annonce → frappe → recup → posee → pliee…
   Deux fins : « mort » (elle tombe et se recroqueville) ou « morsure » (elle bondit sur le joueur).
   Les spirales ne s'ouvrent que pattes posées. Les 2 défaites, il reste le fil à brûler.
   Première partie : une leçon met le combat en attente tant que le bon geste n'est pas fait. */
import * as THREE from 'three';
import { ARAIGNEE as R, JOUEUR, COULEURS, IMAGES_PAR_SECONDE } from '../reglages.js';
import { encre } from '../rendu/materiaux.js';
import { tendre } from '../rendu/tendre.js';
import { Spirale } from '../rendu/spirale.js';
import { SONS } from '../son.js';

const Z = -2;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
/* Quel trait du dessin pour quelle patte (de l'intérieur vers l'extérieur) */
const TRAITS = { '-1': ['e', 'b', 'f', 'a'], 1: ['b', 'e', 'a', 'f'] };
const EPAISSEUR = .21;
const CACHEE = 24;            // hauteur de départ, hors de l'écran même sur un téléphone
const adouci = t => t * t * (3 - 2 * t);

export class Araignee {
  static fichier = 'modeles/araignee.glb';
  constructor(scene, modele, dessinSpirale) {
    this.consigneDepart = 'leconLumiere'; this.ecranDefaite = 'perdu'; this.salut = 'posee';
    this.groupe = new THREE.Group();
    scene.add(this.groupe);
    /* Le modèle est une marionnette en pièces détachées : tete, corps, cuisse, tibia_a, pied_a… */
    const habiller = m => {
      const dessin = m.material.map;
      dessin.colorSpace = THREE.NoColorSpace; dessin.anisotropy = 4;
      const mode = { 'encre-tete': 'dessin', 'encre-volume': 'volume', 'encre-trait': 'decoupe' }[m.material.name];
      if (!mode) throw new Error(`Matériau inconnu dans araignee.glb : ${m.material.name}`);
      m.material = matieres[mode] ??= encre(COULEURS.noir, { dessin, mode });
      m.renderOrder = mode === 'decoupe' ? 10 : 0;
      m.frustumCulled = false;
    };
    const matieres = {};
    modele.traverse(m => { if (m.isMesh) habiller(m); });
    const piece = nom => {
      const p = modele.getObjectByName(nom);
      if (!p) throw new Error(`Pièce absente de araignee.glb : ${nom}`);
      return p;
    };
    const noir = encre(COULEURS.noir), rouge = encre(COULEURS.ciel);
    this.corps = piece('corps'); this.tete = piece('tete');
    this.machoire = piece('machoire'); this.gorge = piece('gorge');
    this.charniere = this.machoire.position.y;
    this.encreTete = matieres.dessin;
    this.fil = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5), noir);
    /* Marque au sol : indique où la patte va tomber */
    this.marque = new THREE.Mesh(new THREE.RingGeometry(.55, .8, 24), rouge);
    this.marque.rotation.x = -Math.PI / 2;
    this.groupe.add(this.corps, this.tete, this.fil, this.marque);

    const rotule = new THREE.SphereGeometry(1, 8, 6);
    this.pattes = [];
    for (const cote of [-1, 1]) for (let rang = 0; rang < 4; rang++) {
      const trait = TRAITS[cote][rang];
      const p = {
        cote, rang, molle: 0, coupee: false,
        genou: v(0, 0, 0), pied: v(0, 0, 0), milieu: v(0, 0, 0), hanche: v(0, 0, 0),
        os: ['cuisse', `tibia_${trait}`, `pied_${trait}`].map(nom => piece(nom).clone()),
        joints: [0, 1].map(() => new THREE.Mesh(rotule, noir)),
        spirale: rang === 0 ? new Spirale(dessinSpirale) : null   // 2 pattes fragiles, une de chaque côté
      };
      this.groupe.add(...p.os, ...p.joints);
      if (p.spirale) this.groupe.add(p.spirale.objet);
      this.pattes.push(p);
    }
    this.spiraleFil = new Spirale(dessinSpirale);
    this.spiraleLecon = new Spirale(dessinSpirale);
    this.spiraleLecon.objet.position.set(0, 3.6, 0);
    this.groupe.add(this.spiraleFil.objet, this.spiraleLecon.objet);
    this.total = this.pattes.filter(p => p.spirale).length;
    this.oeil = v(0, 0, 0); this.arrivee = v(0, 0, 0);
    this.groupe.visible = false;                          // cachée tant que la partie n'a pas commencé
  }

  reinitialiser(lecon = false) {
    this.groupe.visible = true;
    this.lecon = lecon;
    this.temps = 0; this.depuisImage = 1; this.pose = 0; this.hauteur = CACHEE; this.x = 0;
    this.defaites = 0; this.phaseFil = false; this.sursaut = 0; this.menace = -1; this.cote = 1;
    this.gueule = 0; this.groupe.position.set(0, 0, 0); this.encreTete.uniforms.uVie.value = 1;
    this.chute = 0; this.morte = false;
    this.pattes.forEach(p => { p.molle = 0; p.coupee = false; p.spirale?.reinitialiser(); });
    this.spiraleFil.reinitialiser();
    this.fil.visible = true;
    this.spiraleLecon.reinitialiser();
    this.spiraleLecon.ouverte = lecon;
    this.aller(lecon ? 'lecon' : 'descente');
    if (!lecon) SONS.descente();
  }
  cacher() { this.groupe.visible = false; }
  aller(etat) { this.etat = etat; this.chrono = 0; }
  duree(nom) { return R[nom] * Math.pow(1 - R.acceleration, this.defaites); }
  get finie() { return this.etat === 'mort' || this.etat === 'morsure'; }
  get spirales() { return [...this.pattes.filter(p => p.spirale).map(p => p.spirale), this.spiraleFil, this.spiraleLecon]; }
  get spiralesOuvertes() { return this.spirales.filter(s => s.ouverte && !s.defaite); }

  /* Défaite du joueur : elle se jette sur lui */
  mordre() {
    this.spirales.forEach(s => { s.ouverte = false; });
    this.menace = -1; this.aller('morsure'); SONS.morsure();
  }

  annoncer(joueur, ui) {
    this.menace = joueur.position;                        // la cible est verrouillée ici : bouger ensuite suffit
    this.cote = this.menace === 1 ? -this.cote : Math.sign(this.menace - 1);
    this.aller('annonce'); SONS.annonce(this.menace - 1);
    if (this.lecon) ui.consigne('leconEsquive');
  }

  /* Renvoie 'touche' (joueur blessé), 'vaincue', 'devore' ou null */
  avancer(dt, joueur, eclaire, camera, ui) {
    this.temps += dt; this.chrono += dt;
    this.sursaut = Math.max(0, this.sursaut - dt * 2.5);
    let evenement = null;
    const fini = nom => this.chrono >= this.duree(nom);

    switch (this.etat) {
      case 'lecon': break;                                // on attend que la spirale d'essai soit déroulée
      case 'descente': if (fini('descente')) this.aller('pliee'); break;
      case 'pliee': if (fini('pliee')) this.annoncer(joueur, ui); break;
      case 'annonce':
        /* Leçon : la patte reste en l'air tant que le joueur n'a pas bougé */
        if (this.lecon && joueur.position === this.menace) this.chrono = Math.min(this.chrono, this.duree('annonce') * .6);
        if (fini('annonce')) { this.aller('frappe'); SONS.frappe(this.menace - 1); }
        break;
      case 'frappe':
        if (this.chrono >= R.frappe) {
          if (joueur.position === this.menace && joueur.blesser()) evenement = 'touche';
          this.menace = -1; this.aller('recup');
        }
        break;
      case 'recup':
        if (fini('recup')) {
          this.aller('posee'); SONS.dents();
          if (!this.phaseFil) { this.pattes.forEach(p => { if (p.spirale) p.spirale.ouverte = true; }); SONS.ouverture(); }
          if (this.lecon) ui.consigne('leconSpirales');
        }
        break;
      case 'posee':
        if (this.lecon) this.chrono = 0;                  // leçon : les spirales restent ouvertes
        if (this.chrono >= (this.phaseFil ? R.posee * .55 : R.posee)) {
          this.pattes.forEach(p => { if (p.spirale) p.spirale.ouverte = false; });
          this.aller('pliee');
        }
        break;
      case 'morsure': if (this.chrono >= (this.calme ? .3 : R.morsure + .45)) evenement = 'devore'; break;
      case 'mort': if (this.chrono >= R.mort && !this.morte) { this.morte = true; evenement = 'vaincue'; } break;
    }

    if (this.spiraleLecon.avancer(dt, eclaire(this.spiraleLecon), R.derouler, R.oubli, camera)) {
      SONS.defaite(); ui.consigne(null); this.aller('descente'); SONS.descente();
    }
    for (const p of this.pattes) {
      if (p.spirale?.avancer(dt, eclaire(p.spirale), R.derouler, R.oubli, camera)) {
        p.coupee = true; this.defaites++; this.sursaut = 1; SONS.defaite();
        if (this.lecon) { this.lecon = false; ui.consigne(null); ui.dire('suite', 3); }
        if (this.defaites === this.total) { this.phaseFil = true; this.spiraleFil.ouverte = true; this.aller('pliee'); ui.consigne('fil'); }
      }
    }
    if (this.spiraleFil.avancer(dt, eclaire(this.spiraleFil), R.derouler * 1.3, R.oubli, camera)) {
      ui.consigne(null);
      this.menace = -1; this.coupure = this.hauteur + 3.1; this.sursaut = 1; this.aller('mort'); SONS.mort();
    }

    this.camera = camera;
    /* Animation « saccadée » : la logique tourne à 60 i/s, la pose ne change que 12 fois par seconde */
    this.depuisImage += dt;
    if (this.depuisImage >= 1 / IMAGES_PAR_SECONDE) { this.poser(Math.min(this.depuisImage, .2), joueur); this.depuisImage = 0; }
    return evenement;
  }

  /* Déplace tout le groupe pour amener la bouche devant la caméra */
  bondir(t) {
    const c = this.camera;
    c.getWorldDirection(this.arrivee).multiplyScalar(1.35).add(c.position).sub(this.tete.position);
    this.arrivee.y += .3;                                  // vise la bouche, pas les yeux
    this.groupe.position.copy(this.arrivee).multiplyScalar(t * t);
  }

  ouvrirGueule(vers, bond) {
    let but = this.sursaut * .9;
    if (this.etat === 'annonce') but = .15 + .35 * Math.min(1, this.chrono / this.duree('annonce'));
    if (this.etat === 'frappe') but = .9;
    if (this.etat === 'posee') but = Math.max(but, Math.abs(Math.sin(this.temps * 13)) * .1);   // elle claque des dents
    if (this.etat === 'mort') but = this.chrono < .8 ? 1 : .35;
    this.gueule = bond ? bond * 1.15 : vers(this.gueule, but, 14);
    this.machoire.rotation.x = this.gueule * .08;
    this.machoire.position.y = this.charniere - this.gueule * .32;
    this.gorge.scale.set(1.15, 1 + this.gueule * .6, 1);
  }

  poser(dt, joueur) {
    const vers = (a, b, vitesse) => a + (b - a) * (1 - Math.exp(-dt * vitesse));
    const auSol = this.etat === 'posee' && !this.phaseFil;
    this.pose = vers(this.pose, auSol ? 1 : 0, 9);

    /* Le bond se fait en 7 saccades, comme dans le jeu 2D */
    const bond = this.etat === 'morsure' && !this.calme ? Math.ceil(Math.min(1, this.chrono / R.morsure) * 7) / 7 : 0;
    if (bond) this.bondir(bond);
    this.oeil.subVectors(this.camera.position, this.groupe.position);

    /* Corps : suspendu, il balance et imite la position du joueur */
    const mort = this.etat === 'mort';
    let but = this.phaseFil ? 3 : auSol ? 3.5 : 4.5 + Math.sin(this.temps * 1.8) * .25;
    if (this.etat === 'lecon') but = CACHEE;
    if (this.etat === 'descente') but = CACHEE + (4.5 - CACHEE) * adouci(Math.min(1, this.chrono / R.descente));
    if (mort) { this.chute += dt * 22; this.hauteur = Math.max(.45, this.hauteur - this.chute * dt); }
    else if (!bond) this.hauteur = this.etat === 'descente' ? but : vers(this.hauteur, but, 7);
    if (!mort && !bond) this.x = vers(this.x, (joueur.position - 1) * .9 + Math.sin(this.temps * 1.1) * .35, 2.2);
    const y = this.hauteur, x = this.x + Math.sin(this.temps * 60) * .12 * this.sursaut;

    this.corps.position.set(x, y + .35, Z - .4);
    this.tete.position.set(x, y - .1, Z + .3);
    this.tete.rotation.set(.1, (joueur.x - x) * .08, (mort ? .7 : Math.sin(this.temps * .9) * .22 + (joueur.position - 1) * -.16) - .1);   // -0,1 : redresse la tête, dessinée penchée
    this.ouvrirGueule(vers, bond);

    /* Fil : une fois brûlé, il remonte depuis la coupure */
    const bas = mort ? this.coupure + this.chrono * this.chrono * 30 : y + .5;
    this.fil.visible = bas < 31;
    if (this.fil.visible) tendre(this.fil, v(x * .4, 32, Z - .4), v(x, bas, Z - .4), .022, this.oeil);
    /* Mort : les pattes traînent en l'air pendant la chute, puis se referment ; les yeux s'éteignent en vacillant */
    const repli = mort ? adouci(Math.min(1, Math.max(0, this.chrono - .5) / .8)) : 0;
    if (mort) this.encreTete.uniforms.uVie.value = Math.max(0, Math.min(1, (2.1 - this.chrono) / .7)) * (this.chrono > 1.4 ? .7 + .3 * Math.sin(this.temps * 9) : 1);
    this.marque.visible = this.menace >= 0;
    if (this.marque.visible) {
      this.marque.position.set(JOUEUR.positions[this.menace], .02, 2.2);
      this.marque.scale.setScalar(1.7 - .8 * Math.min(1, this.chrono / this.duree('annonce')));   // se resserre jusqu'à l'impact
    }
    this.spiraleFil.objet.position.set(x * .8, y + 3.1, Z + .4);

    for (const p of this.pattes) {
      const { cote: c, rang: r } = p, tremble = Math.sin(this.temps * 2 + r * 1.7 + c) * .1;
      p.molle = vers(p.molle, p.coupee || mort ? 1 : 0, 6);
      const m = (a, b, t) => a + (b - a) * t;
      /* Pose repliée → pose au sol (t = 0 → 1), comme tes deux dessins « pliée » et « posée » */
      const t = this.pose;
      const genouVise = v(x + c * m(.7 + r * .42, .95 + r * .66, t), y + m(1.5 - r * .1, 2 - r * .26, t) + tremble, Z + (1.5 - r) * .5);
      const piedVise = v(x + c * m(.35 + r * .42, 1.1 + r * .92, t), m(y - 2.7 + r * .25, 0, t) + tremble * (1 - t), Z + (1.7 - r) * .7);
      /* Patte coupée : elle pend le long du corps */
      genouVise.lerp(v(x + c * (.7 + r * .25), y - .3, genouVise.z), p.molle);
      piedVise.lerp(v(x + c * (.45 + r * .2), Math.max(.05, y - 2.1), piedVise.z), p.molle);

      if (mort) {
        const spasme = this.chrono > 1.5 && this.chrono < 1.75 ? .25 : 0;
        genouVise.set(x + c * (.9 + r * .3), y + .5, Z + (1.5 - r) * .5).lerp(v(x + c * (1.35 + r * .3 + spasme), y + 1.25 - r * .22, Z + (1.5 - r) * .35), repli);
        piedVise.set(x + c * (.8 + r * .5), y + 2.4, Z + (1.5 - r) * .5).lerp(v(x + c * (.2 + r * .28 + spasme), y + 2.5 - r * .3 + spasme, Z + (1.5 - r) * .2), repli);
      }
      const attaque = r === 1 && c === this.cote && !p.coupee;
      if (attaque && this.etat === 'annonce') {
        const cx = JOUEUR.positions[this.menace];
        genouVise.set(x + c * 1.4, y + 2.6, Z + 1.4);
        piedVise.set(cx, 5.6 + Math.sin(this.temps * 30) * .06, 1.4);
      } else if (attaque && (this.etat === 'frappe' || this.etat === 'recup')) {
        const cx = this.impact ?? 0;
        genouVise.set(m(x, cx, .5), y + 1.4, .8);
        piedVise.set(cx, 0, 2.2);
      }
      if (attaque && this.menace >= 0) this.impact = JOUEUR.positions[this.menace];

      const vite = attaque && this.etat === 'frappe' ? 40 : 11;
      p.genou.lerp(genouVise, 1 - Math.exp(-dt * vite));
      p.pied.lerp(piedVise, 1 - Math.exp(-dt * vite));
      p.hanche.set(x + c * .3, y + .4, Z - .3);
      p.milieu.lerpVectors(p.genou, p.pied, .5); p.milieu.x += c * .22;
      tendre(p.os[0], p.hanche, p.genou, EPAISSEUR, this.oeil, c);
      tendre(p.os[1], p.milieu, p.genou, EPAISSEUR, this.oeil, c);
      tendre(p.os[2], p.pied, p.milieu, EPAISSEUR, this.oeil, c);
      p.joints[0].position.copy(p.genou); p.joints[0].scale.setScalar(.1);
      p.joints[1].position.copy(p.milieu); p.joints[1].scale.setScalar(.07);
      p.spirale?.objet.position.set(p.genou.x, p.genou.y, p.genou.z + .3);
    }
  }
}
