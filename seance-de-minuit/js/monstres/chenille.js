/* LA CHENILLE — modèle : modeles/chenille.glb. Elle pend du ciel ; les arbres s'écartent pour montrer ses pattes.
   Machine à états : arrivee → regard → inspire → aspire → regard…  puis  offre → avale → dedans → aube.
   - regard  : un œil s'ouvre, du bas vers le haut. On le ferme avec la lanterne.
   - inspire : elle vise l'endroit où se trouve le joueur. Même règle que les autres monstres : sortir du cercle rouge.
   Quand ses yeux sont fermés, elle avale le joueur ; au fond, la dernière spirale fait venir l'aube. */
import * as THREE from 'three';
import { CHENILLE as R, JOUEUR, COULEURS } from '../reglages.js';
import { encre } from '../rendu/materiaux.js';
import { Spirale } from '../rendu/spirale.js';
import { SONS } from '../son.js';

const Z = -2, CACHEE = 24;
const HAUT = 8.7;                                         // hauteur de l'attache du premier segment
const E = .008;                                           // mètres par pixel du dessin
const PIVOT = 845;                                        // colonne du dessin où le corps est accroché
/* Les yeux du dessin, du bas vers le haut : [x, y, largeur, hauteur, inclinaison] en pixels */
const YEUX = [[922, 535, 36, 44, -.3], [957, 462, 36, 46, -.25], [963, 365, 34, 60, .05], [935, 262, 42, 54, .45], [861, 148, 48, 64, .55], [778, 35, 46, 62, .4]];
const COMBAT = R.yeux;                                    // les yeux restants, plus haut, se ferment avec le dernier
const FEUILLES = 26;

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const borne = t => Math.max(0, Math.min(1, t));
const adouci = t => t * t * (3 - 2 * t);
const melange = (a, b, t) => a + (b - a) * t;

/* Bords du corps dans le dessin, tous les 100 pixels de hauteur : les pattes commencent là */
const BORDS = { gauche: [700, 710, 780, 856, 872, 852, 830], droite: [985, 1008, 1014, 1027, 1040, 1010, 975] };

/* Pour chaque point du dessin des pattes : sa distance au corps, son retard dans l'onde, sa souplesse */
function articuler(forme) {
  const g = forme.clone(), p = g.attributes.position, patte = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / E + PIVOT, y = Math.max(0, Math.min(599, -p.getY(i) / E)), k = Math.floor(y / 100), t = y / 100 - k;
    const g1 = melange(BORDS.gauche[k], BORDS.gauche[k + 1], t), d1 = melange(BORDS.droite[k], BORDS.droite[k + 1], t);
    patte[i * 3] = (x < g1 ? x - g1 : x > d1 ? x - d1 : 0) * E;
    patte[i * 3 + 1] = y * .0085 + (x > d1 ? 1.7 : 0);     // l'onde descend le long du corps, décalée d'un côté à l'autre
    patte[i * 3 + 2] = 1 - .7 * borne((y - 400) / 90);     // la bouche cache l'attache des plus basses : elles bougent moins
  }
  g.setAttribute('patte', new THREE.BufferAttribute(patte, 3));
  return g;
}

/* Copie d'une forme sans les triangles situés sous une hauteur donnée */
function raccourcir(forme, yMin) {
  const g = forme.clone(), y = g.attributes.position, i = g.index.array, garde = [];
  for (let k = 0; k < i.length; k += 3) if (Math.min(y.getY(i[k]), y.getY(i[k + 1]), y.getY(i[k + 2])) > yMin) garde.push(i[k], i[k + 1], i[k + 2]);
  g.setIndex(garde);
  return g;
}

export class Chenille {
  constructor(scene, modele, dessinSpirale, decor) {
    this.consigneDepart = null; this.ecranDefaite = 'perduChenille'; this.salut = 'regard'; this.annonce = 'passageForet';
    this.decor = decor;
    this.groupe = new THREE.Group();
    scene.add(this.groupe);
    const piece = nom => {
      const p = modele.getObjectByName(nom);
      if (!p) throw new Error(`Pièce absente de chenille.glb : ${nom}`);
      return p;
    };
    const corps = piece('corps');
    this.bouche = piece('bouche');
    this.attache = this.bouche.position.clone();          // place de la bouche au bout du corps
    const dessin = corps.material.map;
    dessin.colorSpace = THREE.NoColorSpace; dessin.anisotropy = 4;
    const matiere = encre(COULEURS.noir, { dessin, mode: 'relief' }), noir = encre(COULEURS.noir);
    modele.traverse(m => { if (m.isMesh) { m.material = matiere; m.frustumCulled = false; } });
    this.encreBouche = this.bouche.material = encre(COULEURS.noir, { dessin, mode: 'relief' });   // à part : ses dents s'éteignent à l'aube

    /* Les pattes : un seul dessin, animé en continu par la carte graphique */
    this.encrePattes = encre(COULEURS.noir, { dessin, mode: 'relief', pattes: true });
    const pattes = corps.getObjectByName('pattes_1');
    corps.getObjectByName('pattes_2').visible = false;
    pattes.geometry = articuler(pattes.geometry); pattes.material = this.encrePattes;

    /* Paupières : deux bords noirs qui se rejoignent. Fermées, il reste un trait rouge et des cils. */
    const volet = new THREE.PlaneGeometry(2, 2);
    const poserPaupieres = segment => YEUX.map(([x, y, l, h, angle]) => {
      const p = new THREE.Mesh(volet, new THREE.ShaderMaterial({
        transparent: true, uniforms: { uFerme: { value: 1 }, uTrait: { value: new THREE.Color(COULEURS.ciel) } },
        vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform float uFerme; uniform vec3 uTrait; varying vec2 q;
          void main() {
            float arc = 1.0 - q.y * q.y, milieu = 0.3 * arc;                     // la ligne où les paupières se touchent
            float bord = mix(1.25 * arc + 0.25, 0.0, uFerme), ecart = abs(q.x - milieu * uFerme);
            float net = fwidth(q.x) * 1.2, noir = smoothstep(bord - net, bord + net, ecart);
            float ferme = smoothstep(0.75, 1.0, uFerme) * step(abs(q.y), 0.8);
            float trait = 1.0 - smoothstep(0.09 * arc, 0.09 * arc + net, ecart);
            float cils = (1.0 - smoothstep(0.05, 0.05 + net, abs(fract(q.y * 3.0) - 0.5) / 3.0)) * step(milieu, q.x) * step(q.x, milieu + 0.34 * arc);
            float rouge = max(trait, cils) * ferme;
            float dedans = 1.0 - smoothstep(0.9, 1.0, length(q));
            gl_FragColor = vec4(uTrait * rouge, max(noir, rouge) * dedans);
          }`
      }));
      p.position.set((x - PIVOT) * E, -y * E, .56); p.rotation.z = angle; p.scale.set(l * E * 1.15, h * E * 1.15, 1); p.renderOrder = 5;
      segment.add(p);
      return p;
    });
    /* Deux segments : le second, plus gros, est une copie accrochée au-dessus. La houle passe de l'un à l'autre. */
    const second = corps.clone();
    ['pattes_1', 'pattes_2'].forEach(n => { second.getObjectByName(n).visible = false; });   // un seul jeu de pattes, comme dans le dessin
    second.geometry = raccourcir(corps.geometry, -470 * E);   // sa pointe dépasserait à côté du premier
    this.segments = [corps, second].map(s => ({ corps: s, paupieres: poserPaupieres(s) }));
    second.scale.setScalar(1.6);

    this.oeil = new Spirale(dessinSpirale, 0);
    this.nid = new THREE.Group(); this.nid.scale.setScalar(.72); this.nid.add(this.oeil.objet);
    this.geante = new Spirale(dessinSpirale);
    this.geante.rayon = 170;                              // plus grande : on peut viser plus large
    this.fond = new THREE.Group(); this.fond.add(this.geante.objet);

    const anneau = new THREE.RingGeometry(.55, .8, 24);
    this.marque = new THREE.Mesh(anneau, Object.assign(encre(COULEURS.ciel), { transparent: true, depthTest: false }));
    this.marque.rotation.x = -Math.PI / 2; this.marque.renderOrder = 25;
    const feuille = new THREE.CircleGeometry(1, 3);
    this.feuilles = Array.from({ length: FEUILLES }, (_, i) => ({ objet: new THREE.Mesh(feuille, noir), phase: i / FEUILLES, depart: v((Math.random() - .5) * 2.4, Math.random() * 1.5, 1.5 + Math.random() * 2) }));
    this.groupe.add(corps, second, this.bouche, this.nid, this.fond, this.marque, ...this.feuilles.map(f => f.objet));
    this.creux = v(0, 0, 0); this.devant = v(0, 0, 0); this.depuis = v(0, 0, 0); this.sens = v(0, 0, 0); this.droit = new THREE.Quaternion(); this.incline = new THREE.Quaternion();
    this.reinitialiser();
    this.cacher();
  }

  reinitialiser(lecon = false) {
    this.groupe.visible = true;
    this.lecon = lecon; this.temps = 0; this.sursaut = 0; this.menace = -1; this.cible = 1;
    this.fermes = 0; this.souffle = 0; this.attraction = 0; this.hauteur = CACHEE;
    this.fermeture = YEUX.map(() => 1); this.repli = 1.15; this.onde = 0; this.morte = false;
    this.segments.forEach(s => { s.corps.visible = true; });
    this.encreBouche.uniforms.uVie.value = 1;
    this.oeil.reinitialiser(); this.geante.reinitialiser();
    this.decor.dedans(false); this.decor.aube(0); this.decor.agiter(0); this.decor.ecarter(1);
    this.aller('arrivee'); SONS.arbres();
  }
  cacher() {
    this.groupe.visible = false;
    this.decor.dedans(false); this.decor.aube(0); this.decor.agiter(0); this.decor.ecarter(1);
  }
  aller(etat) { this.etat = etat; this.chrono = 0; }
  duree(nom) { return R[nom] * Math.pow(1 - R.acceleration, this.fermes); }
  get finie() { return ['avale', 'aube', 'morsure'].includes(this.etat); }
  get spiralesOuvertes() { return [this.oeil, this.geante].filter(s => s.ouverte && !s.defaite); }

  inspirer(joueur) {
    this.menace = this.cible = joueur.position;
    this.oeil.ouverte = false;
    this.aller('inspire'); SONS.inspirer(R.inspire);
  }
  mordre() {
    this.oeil.ouverte = false; this.menace = -1;
    this.bouche.getWorldPosition(this.depuis);
    this.aller('morsure'); SONS.morsure(); SONS.aspirer(false);
  }

  /* Renvoie 'touche' (joueur blessé), 'vaincue', 'devore' ou null */
  avancer(dt, joueur, eclaire, camera, ui) {
    this.temps += dt; this.chrono += dt;
    this.sursaut = Math.max(0, this.sursaut - dt * 2);
    this.camera = camera;
    let evenement = null;

    switch (this.etat) {
      case 'arrivee':
        if (this.chrono >= R.arrivee) { this.ouvrirOeil(); if (this.lecon) ui.consigne('leconOeil'); }
        break;
      case 'regard':
        if (this.lecon) this.chrono = 0;                  // leçon : l'œil reste ouvert
        if (this.chrono >= R.regard) this.inspirer(joueur);
        break;
      case 'inspire':
        /* Leçon : elle retient son souffle tant que le joueur n'est pas sorti du cercle */
        if (this.lecon && joueur.position === this.menace) this.chrono = Math.min(this.chrono, this.duree('inspire') * .6);
        if (this.chrono >= this.duree('inspire')) { this.aller('aspire'); SONS.aspirer(true); }
        break;
      case 'aspire':
        if (joueur.position === this.menace && joueur.blesser()) evenement = 'touche';
        if (this.chrono >= R.aspire) {
          SONS.aspirer(false); this.menace = -1;
          if (this.lecon) { this.lecon = false; ui.consigne(null); ui.dire('suiteChenille', 3); }
          this.ouvrirOeil();
        }
        break;
      case 'offre': if (this.chrono >= R.offre) { this.bouche.getWorldPosition(this.depuis); this.aller('avale'); SONS.avaler(); } break;
      case 'avale':
        if (this.chrono >= R.avale) {
          this.aller('dedans'); this.decor.dedans(true); this.geante.ouverte = true;
          this.segments.forEach(s => { s.corps.visible = false; });
          ui.consigne('geante');
        }
        break;
      case 'dedans': joueur.position = 1; break;
      case 'morsure': if (this.chrono >= (this.calme ? .3 : R.morsure + .45)) evenement = 'devore'; break;
      case 'aube': if (this.chrono >= R.aube && !this.morte) { this.morte = true; evenement = 'vaincue'; } break;
    }

    if (this.oeil.avancer(dt, eclaire(this.oeil), R.derouler, R.oubli, camera)) {
      this.fermes++; this.sursaut = 1; SONS.defaite();
      if (this.fermes === COMBAT) { this.oeil.ouverte = false; this.menace = -1; this.aller('offre'); ui.consigne('offre'); }
      else {
        if (this.lecon) ui.consigne('leconSouffle');
        this.inspirer(joueur);
      }
    }
    if (this.geante.avancer(dt, eclaire(this.geante), R.geante, 0, camera)) {
      ui.consigne(null);
      this.segments.forEach(s => { s.corps.visible = true; });
      this.decor.dedans(false);
      this.aller('aube'); SONS.aube();
    }

    this.poser(Math.min(dt, .05));                       // à chaque image, contrairement aux deux autres : ses pattes doivent couler
    return evenement;
  }
  ouvrirOeil() {
    const garde = this.oeil.defaite ? 0 : this.oeil.progres;   // un œil entamé garde sa progression
    this.oeil.reinitialiser(); this.oeil.progres = garde; this.oeil.ouverte = true;
    this.menace = -1; this.aller('regard'); SONS.ouverture();
  }

  poser(dt) {
    const vers = (a, b, vitesse) => a + (b - a) * (1 - Math.exp(-dt * vitesse));
    const e = this.etat, dedans = e === 'dedans', aube = e === 'aube', calme = this.calme;
    const vent = e === 'inspire' ? borne(this.chrono / this.duree('inspire')) * .45 : e === 'aspire' ? 1 : 0;
    this.souffle = vers(this.souffle, vent, 9);
    this.attraction = calme ? 0 : this.souffle;           // main.js s'en sert pour tirer la caméra vers la bouche

    /* Corps : descend au début, remonte à l'aube */
    if (e === 'arrivee') this.hauteur = melange(CACHEE, HAUT, adouci(borne((this.chrono - R.arrivee * .4) / (R.arrivee * .6))));
    else if (aube) this.hauteur = HAUT + Math.pow(borne((this.chrono - .3) / (R.aube - .9)), 2) * 16;
    else this.hauteur = vers(this.hauteur, HAUT - (e === 'aspire' ? .35 : 0), 7);
    const houle = Math.sin(this.temps * 1.1), secousse = Math.sin(this.temps * 60) * .1 * this.sursaut;
    const [bas, haut] = this.segments;
    haut.corps.position.set(-1.28 + houle * .15, this.hauteur + 6.1, Z - .5);
    haut.corps.rotation.z = Math.sin(this.temps * 1.1 - .9) * .035;
    bas.corps.position.set(houle * .35 + secousse, this.hauteur, Z);
    bas.corps.rotation.z = Math.sin(this.temps * 1.1 + .7) * .07;
    /* Pattes : serrées contre le corps à l'arrivée, elles se déplient ; elles se crispent quand elle inspire ou qu'un œil se ferme */
    const crispe = e === 'arrivee' ? 1.15 * (1 - adouci(borne(this.chrono / R.arrivee * 1.6 - .6))) : e === 'inspire' || e === 'aspire' ? .42 * this.souffle : aube ? -.25 : 0;
    this.repli = vers(this.repli, crispe + this.sursaut * .35, 7);
    this.onde += dt * (aube ? .4 : 1 + this.sursaut * 3 + this.souffle * .8);
    const u = this.encrePattes.uniforms;
    u.uTemps.value = this.onde; u.uRepli.value = this.repli; u.uAmpleur.value = calme ? .35 : 1 + this.sursaut * .5;

    /* Yeux : ils s'ouvrent l'un après l'autre à l'arrivée, clignent en cascade, puis se ferment pour de bon */
    this.fermeture = this.fermeture.map((f, i) => {
      const endormi = e === 'arrivee' && this.chrono < R.arrivee * (.55 + i * .06);
      return vers(f, endormi || i < this.fermes || this.fermes === COMBAT ? 1 : 0, 9 / (1 + i * .25));
    });
    const clin = i => { const t = (this.temps + 20 - i * .11) % 2.9; return t < .3 ? Math.sin(t / .3 * Math.PI) : 0; };
    this.segments.forEach((s, n) => s.paupieres.forEach((p, i) => {
      const vise = n === 0 && this.oeil.ouverte && i === this.fermes;      // l'œil visé est redessiné par la spirale
      const f = vise ? 1 : Math.max(this.fermeture[n ? COMBAT : i], clin(i + n * 5));
      p.visible = f > .02; p.material.uniforms.uFerme.value = f;
    }));
    bas.corps.updateMatrixWorld();
    const [ox, oy, , , inclinaison] = YEUX[Math.min(this.fermes, COMBAT - 1)];
    this.oeil.oeil = inclinaison + bas.corps.rotation.z;
    if (this.oeil.ouverte) this.nid.position.set((ox - PIVOT) * E, -oy * E, .85).applyMatrix4(bas.corps.matrixWorld);

    this.poserBouche(bas.corps, e);
    if (aube) this.encreBouche.uniforms.uVie.value = borne(1 - this.chrono / 1.2);

    /* Cercle rouge, et feuilles arrachées à cet endroit */
    this.marque.visible = this.menace >= 0;
    this.marque.position.set(JOUEUR.positions[this.cible], .03, 2.2);
    this.marque.scale.setScalar(1.7 - .8 * (e === 'inspire' ? borne(this.chrono / this.duree('inspire')) : 1));
    for (const f of this.feuilles) {
      f.phase += dt * (.35 + this.souffle * 1.5);
      if (f.phase >= 1) f.phase -= 1;
      f.objet.visible = this.souffle > .08 && !dedans;
      f.objet.position.copy(f.depart); f.objet.position.x += JOUEUR.positions[this.cible];
      f.objet.position.lerp(this.creux, f.phase * f.phase);
      f.objet.rotation.set(this.temps * 5 + f.phase * 9, this.temps * 4, f.phase * 12);
      f.objet.scale.set(.05 + .05 * this.souffle, .16 * (1 - f.phase * .7), 1);
    }
    /* La forêt tremble quand elle arrive et se penche quand elle aspire */
    const tremble = e === 'arrivee' ? Math.sin(this.temps * 38) * .09 * (1 - borne(this.chrono / R.arrivee)) : Math.sin(this.temps * 50) * .05 * (e === 'aspire' ? 1 : 0);
    this.decor.agiter(calme ? 0 : tremble);
    this.decor.ecarter(1 + .22 * (e === 'arrivee' ? adouci(borne(this.chrono / R.arrivee)) : 1));
    this.decor.aube(aube ? adouci(borne((this.chrono - .2) / (R.aube - 1))) : 0);
  }

  poserBouche(corps, e) {
    /* Place normale : au bout du corps */
    this.creux.copy(this.attache).applyMatrix4(corps.matrixWorld);
    if (e === 'avale' || e === 'dedans' || e === 'morsure') {
      /* La bouche vient se placer devant la caméra : son creux noir remplit l'écran, les dents forment le cadre */
      const c = this.camera, saut = e === 'morsure';
      const duree = saut ? R.morsure : R.avale;
      let t = e === 'dedans' ? 1 : borne(this.chrono / duree);
      t = this.calme ? (e === 'dedans' ? 1 : 0) : saut ? Math.ceil(t * 7) / 7 : t;   // la morsure reste saccadée, l'avalement glisse
      const pulse = e === 'dedans' ? 1 + Math.sin(this.temps * 2.4) * .04 : 1;
      c.getWorldDirection(this.devant).multiplyScalar(saut ? 2.7 : 3.6).add(c.position);
      this.bouche.position.lerpVectors(this.depuis, this.devant, t * t);
      this.droit.identity(); this.bouche.quaternion.copy(this.droit.slerp(c.quaternion, t));
      this.bouche.scale.setScalar(melange(1.1, saut ? 1 : 1.9 * Math.max(1, c.aspect * .8), t * t) * pulse);
      this.fond.position.copy(this.devant).addScaledVector(c.getWorldDirection(this.sens), -.9);
      this.fond.scale.setScalar(.85);
      return;
    }
    this.bouche.position.copy(this.creux);
    corps.getWorldQuaternion(this.incline); this.bouche.quaternion.copy(this.incline);
    this.bouche.rotateZ(Math.sin(this.temps * 1.6) * .05);
    const machonne = 1 + Math.sin(this.temps * 5) * .025;
    this.bouche.scale.set(machonne + this.souffle * .22, 2 - machonne + this.souffle * .22, 1);
  }
}
