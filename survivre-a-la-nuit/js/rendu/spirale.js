/* SPIRALE — point faible : ton dessin d'origine, sur une tache de papier. Le trait se déroule quand on l'éclaire. */
import * as THREE from 'three';
import { COULEURS } from '../reglages.js';
import { BRUIT } from './materiaux.js';

const forme = new THREE.PlaneGeometry(1.4, 1.4);

/* oeil : inclinaison de l'œil. La tache de papier devient alors une amande, qui s'ouvre et se ferme comme des paupières. */
export class Spirale {
  constructor(dessin, oeil = null) {
    this.oeil = oeil;
    this.objet = new THREE.Group();
    this.feuille = new THREE.Mesh(forme, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, side: THREE.DoubleSide,
      uniforms: { uDessin: { value: dessin }, uProgres: { value: 0 }, uTour: { value: 0 }, uOuverture: { value: oeil === null ? -1 : 0 }, uTrait: { value: new THREE.Color(COULEURS.spirale) }, uPapier: { value: new THREE.Color(COULEURS.halo) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform sampler2D uDessin; uniform float uProgres, uTour, uOuverture; uniform vec3 uTrait, uPapier;
        varying vec2 vUv;
        ${BRUIT}
        const float PAS = 0.075, TOURS = 5.2;          // écart entre deux tours du dessin, nombre de tours
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p), angle = fract(atan(p.y, p.x) / 6.28318);
          float bord = 0.45 + (bruit(vUv * 9.0) - 0.5) * 0.05 + (bruit(vUv * 70.0) - 0.5) * 0.03;
          float papier = 1.0 - smoothstep(bord - 0.004, bord + 0.004, r);
          float trait = texture2D(uDessin, p + vec2(0.46, 0.43)).a;
          /* Position le long de la spirale, de l'extérieur (0) vers le centre : c'est elle qu'on efface */
          float tour = angle + floor((0.433 - r) / PAS - angle + 0.5);
          trait *= step(uProgres * TOURS, tour + 0.6);
          if (uOuverture < 0.0) { gl_FragColor = vec4(mix(uPapier, uTrait, trait), max(papier, trait)); return; }
          /* Œil : la feuille tourne, pas les paupières. On annule donc la rotation pour les dessiner. */
          vec2 q = mat2(cos(uTour), sin(uTour), -sin(uTour), cos(uTour)) * p;
          float amande = 0.36 * (1.0 - pow(abs(q.y) / 0.47, 2.0)) + (bruit(q * 60.0) - 0.5) * 0.02;
          float dansOeil = 1.0 - smoothstep(-0.004, 0.004, abs(q.x) - amande);
          float ouvert = 1.0 - smoothstep(-0.004, 0.004, abs(q.x) - amande * uOuverture + 0.02);
          gl_FragColor = vec4(mix(uPapier, uTrait, trait) * ouvert, dansOeil);
        }`
    }));
    this.feuille.renderOrder = 30;
    this.objet.add(this.feuille);
    this.reinitialiser();
  }
  reinitialiser() { this.progres = 0; this.ouverte = false; this.defaite = false; this.taille = 0; this.objet.scale.setScalar(.001); }

  /* Renvoie true à l'instant où la spirale se défait */
  avancer(dt, eclairee, duree, oubli, camera) {
    this.taille += ((this.ouverte && !this.defaite ? 1 : 0) - this.taille) * Math.min(1, dt * 14);
    if (this.ouverte && !this.defaite) this.progres = Math.max(0, this.progres + (eclairee ? dt / duree : -dt * oubli));
    this.objet.visible = this.taille > .02;
    this.objet.scale.setScalar(this.oeil === null ? Math.max(.001, this.taille) : 1);
    this.objet.quaternion.copy(camera.quaternion);             // toujours face au joueur
    this.feuille.rotation.z -= dt * (eclairee ? 7 : 1.2);
    if (this.oeil !== null) {
      /* Plus on l'éclaire, plus l'œil se plisse, en tremblant */
      this.age = (this.age ?? 0) + dt;
      const plisse = this.progres * .75 + (eclairee ? .06 + Math.sin(this.age * 34) * .05 : 0);
      this.feuille.material.uniforms.uOuverture.value = this.taille * Math.max(.06, 1 - plisse);
      this.feuille.material.uniforms.uTour.value = this.feuille.rotation.z - this.oeil;
    }
    this.feuille.material.uniforms.uProgres.value = Math.min(1, this.progres) * 1.1;
    if (this.progres >= 1 && !this.defaite) { this.defaite = true; return true; }
    return false;
  }
}
