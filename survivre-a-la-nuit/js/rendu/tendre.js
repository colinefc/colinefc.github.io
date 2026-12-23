import * as THREE from 'three';

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _base = new THREE.Matrix4();

/* Étire une pièce du point A (bas) au point B (haut), en gardant sa face tournée vers le joueur.
   Sans cette rotation, un trait découpé vu par la tranche disparaîtrait (« billboard » axial). */
export function tendre(objet, a, b, epaisseur, oeil, miroir = 1) {
  _y.subVectors(b, a);
  const longueur = _y.length() || .001;
  _y.divideScalar(longueur);
  objet.position.addVectors(a, b).multiplyScalar(.5);
  _z.subVectors(oeil, objet.position);
  _x.crossVectors(_y, _z);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize();
  _z.crossVectors(_x, _y);
  objet.quaternion.setFromRotationMatrix(_base.makeBasis(_x, _y, _z));
  objet.scale.set(epaisseur * miroir, longueur * 1.05, epaisseur);   // +5 % : les traits se chevauchent aux articulations
}
