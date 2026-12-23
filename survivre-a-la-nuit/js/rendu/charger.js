/* CHARGEMENT — images et modèles Blender (.glb). */
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const images = new THREE.TextureLoader(), modeles = new GLTFLoader();
export const chargerImage = async adresse => {
  const t = await images.loadAsync(adresse);
  t.anisotropy = 4;
  return t;
};
export const chargerModele = async adresse => (await modeles.loadAsync(adresse)).scene;
