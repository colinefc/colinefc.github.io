/* RÉGLAGES — tout ce qui s'ajuste en testant le jeu. Durées en secondes, distances en mètres. */
export const COULEURS = {
  ciel: 0xff0f35, loin: 0x333333, milieu: 0x222222, noir: 0x000000,
  aube: 0xf3e9dc, aubeLoin: 0xcfc2b4, aubeMilieu: 0x9c8f86,
  spirale: 0x2438ff, halo: 0xf3e9dc
};

export const JOUEUR = {
  vies: 3,
  positions: [-2.6, 0, 2.6],   // gauche, centre, droite
  dureePas: 0.18,              // temps pour changer de position
  invincible: 1.2              // répit après un coup reçu
};

export const LANTERNE = {
  rayon: 74                    // rayon du rond de lumière, en pixels
};

export const ARAIGNEE = {
  derouler: .8,                // temps d'éclairage pour défaire une spirale
  oubli: 0.25,                 // vitesse à laquelle une spirale entamée se reforme
  descente: 1.1,
  pliee: 0.6,                  // pattes repliées : intouchable
  annonce: 1.15,               // la patte se lève : temps pour esquiver
  frappe: 0.16,
  recup: 0.35,
  posee: 2.8,                  // pattes au sol : spirales ouvertes
  acceleration: 0.08,          // chaque spirale défaite raccourcit les durées de 8 %
  morsure: 0.9,                // bond final quand le joueur perd
  mort: 2
};

export const TAUPE = {
  spirales: 2,                 // nombre de fois où il faut brûler sa gorge
  derouler: .8,
  oubli: 0.2,
  sortie: 0.8,
  flaire: 1.2,                 // gueule fermée : rester dans le noir
  tolerance: 0.35,             // lumière tolérée avant qu'elle ne charge
  ouverte: 2.4,                // gueule ouverte : éclairer la gorge
  tunnel: 1.35,                // elle creuse : temps pour esquiver
  charge: 1,                   // la même chose, quand la lumière l'a provoquée
  verrou: 0.55,                // sa cible ne change plus pendant ce dernier instant
  griffe: 0.6,
  acceleration: 0.08,
  morsure: 0.9,
  mort: 2.1
};

export const CHENILLE = {
  yeux: 3,                     // nombre d'yeux à fermer, du bas vers le haut
  derouler: .8,                // temps pour fermer un œil
  oubli: 0.15,
  arrivee: 2.2,
  regard: 2.6,                 // œil ouvert
  inspire: 1.4,                // temps pour sortir du cercle
  aspire: 0.7,
  acceleration: 0.05,
  offre: 1.3,                  // elle n'a plus d'yeux : elle s'approche
  avale: 1.1,
  geante: 1.8,
  morsure: 0.9,
  aube: 3.4
};

export const IMAGES_PAR_SECONDE = 12;  // araignée et taupe : animation saccadée, façon papier découpé
