/* DÉCOR — les trois couches de forêt dessinées, espacées en profondeur (parallaxe). */
import * as THREE from 'three';
import { COULEURS } from '../reglages.js';
import { encre, faisceau, BRUIT, LUMIERE } from './materiaux.js';

/* largeur : taille du dessin en mètres. sol : hauteur du bord bas du dessin. */
const COUCHES = [
  { fichier: 'foret-loin', couleur: COULEURS.loin, jour: COULEURS.aubeLoin, z: -14, largeur: 32, sol: -.6, ordre: 1 },
  { fichier: 'foret-milieu', couleur: COULEURS.milieu, jour: COULEURS.aubeMilieu, z: -7, largeur: 25, sol: -.5, ordre: 2 },
  { fichier: 'foret-proche', couleur: COULEURS.noir, jour: COULEURS.noir, z: .6, largeur: 16.5, sol: .05, ordre: 20 }
];

function brume() {
  /* Nuage de points gris au ras des collines, comme le grain de tes scènes Procreate */
  const m = new THREE.Mesh(new THREE.PlaneGeometry(80, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...faisceau },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      ${BRUIT}
      ${LUMIERE}
      void main() {
        float hauteur = pow(1.0 - vUv.y, 2.2) * 0.75 + (bruit(vUv * vec2(14.0, 3.0)) - 0.5) * 0.18;
        float grain = hasard(floor(gl_FragCoord.xy / 1.5));
        gl_FragColor = vec4(vec3(0.42, 0.33, 0.36), step(grain, hauteur) * 0.7 * (1.0 - lumiere()));
      }`
  }));
  m.position.set(0, 4.6, -15);
  return m;
}

export async function creerDecor(scene, charger) {
  const ciel = new THREE.Color(COULEURS.ciel), groupe = new THREE.Group(), encres = {}, arbresDe = {};
  scene.background = ciel;
  /* Le ciel est aussi une toile, pour que la lanterne puisse y faire passer le jour */
  const toile = new THREE.Mesh(new THREE.PlaneGeometry(160, 110), encre(COULEURS.ciel, { jour: COULEURS.aube }));
  toile.position.z = -16; toile.renderOrder = -1;
  scene.add(groupe); groupe.add(toile, brume());
  await Promise.all(COUCHES.map(async ({ fichier, couleur, jour, z, largeur, sol, ordre }) => {
    const dessin = await charger(`textures/${fichier}.webp`);
    dessin.wrapS = dessin.wrapT = THREE.MirroredRepeatWrapping;
    const hauteur = largeur * dessin.image.height / dessin.image.width;
    /* Le dessin est prolongé en miroir (3 × 2) : pas de bord coupé sur écran très large ou très haut */
    const arbres = new THREE.Mesh(new THREE.PlaneGeometry(largeur * 3, hauteur * 2),
      encre(couleur, { dessin, mode: 'decoupe', repete: [3, 2], origine: [-1, 0], jour }));
    arbres.position.set(0, sol + hauteur, z);
    const terre = new THREE.Mesh(new THREE.PlaneGeometry(largeur * 3, 6), encre(couleur, { jour }));
    terre.position.set(0, sol - 2.98, z - .02);
    arbres.renderOrder = ordre;
    groupe.add(arbres, terre);
    encres[fichier] = [arbres.material, terre.material]; arbresDe[fichier] = arbres;
  }));
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(90, 12), encre(COULEURS.noir));
  sol.rotation.x = -Math.PI / 2; sol.position.z = 4;
  groupe.add(sol);

  /* Commandes utilisées par la chenille */
  const teinte = (de, vers) => { const a = new THREE.Color(de), b = new THREE.Color(vers); return (cible, t) => cible.lerpColors(a, b, t); };
  const versCiel = teinte(COULEURS.ciel, COULEURS.aube), versLoin = teinte(COULEURS.loin, COULEURS.aubeLoin), versMilieu = teinte(COULEURS.milieu, COULEURS.aubeMilieu);
  const nuit = new THREE.Color(COULEURS.noir);
  return {
    /* 0 = nuit rouge, 1 = aube pâle : les lointains s'éclaircissent, le premier plan reste noir */
    aube(t) {
      versCiel(ciel, t); toile.material.uniforms.uCouleur.value.copy(ciel);
      encres['foret-loin'].forEach(m => versLoin(m.uniforms.uCouleur.value, t));
      encres['foret-milieu'].forEach(m => versMilieu(m.uniforms.uCouleur.value, t));
    },
    /* Les arbres s'écartent (1 = place normale) : la chenille et ses pattes se découpent sur le ciel vide */
    ecarter(k) { arbresDe['foret-proche'].scale.x = k; arbresDe['foret-milieu'].scale.x = k; },
    agiter(x) { arbresDe['foret-proche'].position.x = x; arbresDe['foret-milieu'].position.x = -x * .5; },
    dedans(oui) { groupe.visible = !oui; scene.background = oui ? nuit : ciel; }
  };
}
