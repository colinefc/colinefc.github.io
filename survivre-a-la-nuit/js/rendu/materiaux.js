/* MATÉRIAUX — de l'encre : aplats sans éclairage (« unlit »), avec le grain des dessins d'origine.
   La lanterne est calculée en pixels d'écran, comme un projecteur : là où elle éclaire, il fait déjà jour. */
import * as THREE from 'three';
import { COULEURS } from '../reglages.js';

/* Uniforms partagés : une seule valeur à changer pour tous les matériaux */
export const faisceau = {
  uCentre: { value: new THREE.Vector2(-999, -999) },         // le rond de lumière
  uSource: { value: new THREE.Vector2(0, 0) },               // la lanterne, d'où part le rayon
  uRayon: { value: 1 },
  uForce: { value: 0 }
};

/* Bruit maison, partagé par les shaders */
export const BRUIT = `
  float hasard(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float bruit(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hasard(i), hasard(i + vec2(1, 0)), f.x), mix(hasard(i + vec2(0, 1)), hasard(i + vec2(1, 1)), f.x), f.y);
  }`;

/* Quantité de lumière reçue par un pixel : 1 dans le rond, un voile léger dans le rayon qui y mène */
export const LUMIERE = `
  uniform vec2 uCentre, uSource;
  uniform float uRayon, uForce;
  float lumiere() {
    vec2 p = gl_FragCoord.xy, axe = uCentre - uSource;
    float dechire = (bruit(p / uRayon * 14.0) - 0.5) * 0.07 + (bruit(p / uRayon * 60.0) - 0.5) * 0.03;   // bord de papier déchiré
    float net = 1.5 / uRayon;
    float rond = 1.0 - smoothstep(1.0 - net, 1.0 + net, distance(p, uCentre) / uRayon + dechire);
    float t = dot(p - uSource, axe) / max(dot(axe, axe), 1.0);
    float large = mix(0.1, 1.0, t), ecart = distance(p, uSource + axe * t) / uRayon + dechire * t;
    float rayon = (1.0 - smoothstep(large - net, large + net, ecart)) * step(0.0, t) * step(t, 1.0);
    return max(rond, rayon * 0.22) * uForce;
  }`;

/* mode : 'aplat'  couleur unie
          'decoupe' couleur unie, silhouette donnée par la transparence du dessin
          'volume' noir plein, le dessin ne sert qu'aux reflets de la lanterne
          'dessin' couleurs du dessin (la tête)
          'relief' couleurs et silhouette du dessin ; sous uLigne, bouche fermée, au-dessus, bouche ouverte (la taupe) */
/* jour : couleur prise sous la lanterne */
export function encre(couleur, { dessin = null, mode = 'aplat', repete = [1, 1], origine = [0, 0], jour = couleur, pattes = false } = {}) {
  const decoupe = mode === 'decoupe';
  return new THREE.ShaderMaterial({
    alphaToCoverage: mode === 'relief',                      // contours lissés malgré la découpe (sinon : bords en escalier)
    side: THREE.DoubleSide,
    transparent: decoupe, depthWrite: !decoupe,
    defines: { [`MODE_${mode.toUpperCase()}`]: 1, ...(pattes && { PATTES: 1 }) },
    uniforms: {
      ...faisceau,
      uCouleur: { value: new THREE.Color(couleur) },
      uJour: { value: new THREE.Color(jour) },
      uDessin: { value: dessin },
      uVie: { value: 1 },                                      // 0 = les yeux et les dents s'éteignent
      uTemps: { value: 0 }, uAmpleur: { value: 1 }, uRepli: { value: 0 },   // pattes de la chenille
      uLigne: { value: -1 }, uDecalage: { value: 0 },
      uRepete: { value: new THREE.Vector2(...repete) },
      uOrigine: { value: new THREE.Vector2(...origine) }
    },
    vertexShader: `
      uniform vec2 uRepete, uOrigine;
      varying vec2 vUv;
      #ifdef PATTES
        attribute vec3 patte;                                  // distance au corps (négative à gauche), décalage de l'onde, souplesse
        uniform float uTemps, uAmpleur, uRepli;
      #endif
      void main() {
        vUv = uv * uRepete + uOrigine;
        vec3 p = position;
        #ifdef PATTES
          /* Chaque patte tourne autour du corps, puis son bout tourne à son tour, un peu en retard : c'est ce retard qui fait souple */
          float cote = sign(patte.x), d = abs(patte.x), haut = min(d, 1.5), bout = d - haut, t = uTemps * 2.1 + patte.y;
          float epaule = (sin(t) * 0.17 * uAmpleur + uRepli) * patte.z;
          float coude = epaule + (sin(t - 1.2) * 0.34 * uAmpleur + uRepli * 0.7) * patte.z;
          p.x += cote * (haut * cos(epaule) + bout * cos(coude) - d);
          p.y += haut * sin(epaule) + bout * sin(coude);
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uCouleur, uJour;
      uniform float uVie, uLigne, uDecalage;
      uniform sampler2D uDessin;
      varying vec2 vUv;
      ${BRUIT}
      ${LUMIERE}
      void main() {
        vec3 base = uCouleur, eclaire = uJour;
        float alpha = 1.0;
        #ifdef MODE_DECOUPE
          alpha = texture2D(uDessin, vUv).a;
          /* Le haut est un reflet du dessin : on l'efface avant que la terre inversée n'apparaisse */
          alpha *= 1.0 - smoothstep(1.3, 1.5, vUv.y);
          if (alpha < 0.02) discard;
        #endif
        #ifdef MODE_VOLUME
          eclaire = mix(uJour, vec3(0.6), smoothstep(0.02, 0.35, 1.0 - texture2D(uDessin, vUv).a) * 0.6);   // les coups de pinceau ressortent
        #endif
        #ifdef MODE_DESSIN
          base = texture2D(uDessin, vUv).rgb * uVie; eclaire = base;
        #endif
        #ifdef MODE_RELIEF
          vec4 trait = texture2D(uDessin, vUv + vec2(vUv.y < uLigne ? uDecalage : 0.0, 0.0));
          alpha = clamp((trait.a - 0.45) / max(fwidth(trait.a), 0.001) + 0.5, 0.0, 1.0);
          if (alpha < 0.02) discard;
          base = trait.rgb * uVie; eclaire = base;
        #endif
        gl_FragColor = vec4(mix(base, eclaire, lumiere()), alpha);
      }`
  });
}
