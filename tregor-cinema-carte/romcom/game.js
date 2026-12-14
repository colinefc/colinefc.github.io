// ===== Réglages du jeu =====
const COUPLES = ["couple1", "couple2", "couple3"]; // un couple différent à chaque réussite
const VICTOIRES = COUPLES.length; // nombre de réussites pour gagner (un par couple)
const VIES = 3;                // nombre d'erreurs permises
const VITESSE_HOMME = 0.5;     // en largeurs de scène par seconde
const VITESSE_CHUTE = 0.14;    // la femme tombe doucement (en hauteurs de scène par seconde)
const ACCELERATION = 0.03;     // vitesse ajoutée à chaque couple (femme et obstacles)
const VITESSE_CIEL = 0.3;      // obstacles qui tombent du ciel (hauteurs/s)
const VITESSE_SOL = 0.35;      // obstacles qui glissent au sol (largeurs/s)
const DELAI_OBSTACLE = 1.8;    // secondes entre deux obstacles (de moins en moins)
const SAUT = 1.5;              // force du saut (flèche ↑)
const GRAVITE = 4.5;           // ce qui fait redescendre l'homme
const DUREE_REACTION = 1000;   // durée (en ms) de la tête contente ou déçue
const DUREE_INTERTITRE = 1800; // durée (en ms) du carton "Acte I…"
const IMAGES_PAR_SECONDE = 8;  // le tremblement "papier découpé" change 8 fois par seconde
const CHANCE_BONUS = 0.2;      // 1 chance sur 5 qu'un objet soit un bonus (s'il manque une vie)

// Carton façon film muet affiché avant chaque couple (même ordre que COUPLES)
const ACTES = [
  ["Acte I", "Le grand plongeon"],
  ["Acte II", "Coup de foudre en noir et blanc"],
  ["Acte III", "Amour à la française"],
];

// Obstacles de chaque couple (dans assets/coupleX/elements/) :
// "ciel" = ils tombent, on les esquive avec ← →
// "sol"  = ils arrivent par la droite au ras du sol, on saute par-dessus avec ↑
const OBSTACLES = [
  { ciel: ["iceberg-rochers", "ours-glacon"], sol: ["iceberg-bloc"] },
  { ciel: ["clap", "ticket-cinema"], sol: ["popcorn"] },
  { ciel: ["kepi", "telephone"], sol: ["2cv", "valises"] },
];

// Bonus à attraper pour chaque couple : +1 vie
const BONUS = ["bouee-main", "coquelicot", "couronne"];

// ===== Récupération des éléments HTML =====
let dossier = "";              // dossier du couple en cours, ex. "assets/couple1/"
const scene = document.getElementById("scene");
const fond = document.getElementById("fond");
const homme = document.getElementById("homme");
const femme = document.getElementById("femme");
const intertitre = document.getElementById("intertitre");
const compteur = document.getElementById("compteur");
const affichageVies = document.getElementById("vies");
const accueil = document.getElementById("accueil");
const fin = document.getElementById("fin");
const perdu = document.getElementById("perdu");

// ===== Changer de couple : décor, homme et femme =====
function chargerCouple(numero) {
  dossier = `assets/${COUPLES[numero]}/`;
  scene.dataset.couple = COUPLES[numero]; // la taille du décor est réglée dans le CSS
  fond.src = dossier + "fond.webp";
  homme.src = dossier + "homme.webp";
  femme.src = dossier + "femme.webp";
}
chargerCouple(0);

// Écran de fin : on affiche tous les couples, et on précharge toutes les images
COUPLES.forEach((nom, i) => {
  const img = document.createElement("img");
  img.src = `assets/${nom}/couple.webp`;
  img.alt = "Couple réuni";
  document.getElementById("couples").append(img);
  ["fond", "homme", "femme", "homme-content", "homme-decu"].forEach(
    (image) => (new Image().src = `assets/${nom}/${image}.webp`)
  );
  [...OBSTACLES[i].ciel, ...OBSTACLES[i].sol, BONUS[i]].forEach(
    (image) => (new Image().src = `assets/${nom}/elements/${image}.webp`)
  );
});

// ===== État du jeu =====
let etat = "accueil";  // "accueil", "intertitre", "chute", "pause" ou "fin"
let score = 0;
let vies = VIES;
let hommeX = 0.08;     // position de l'homme (0 = gauche, 1 = droite)
let hommeY = 0;        // hauteur du saut (0 = au sol)
let vitesseY = 0;      // vitesse verticale pendant le saut
let femmeX = 0;        // position horizontale de la femme (0 à 1)
let femmeY = 0;        // position verticale de la femme (0 = haut, 1 = bas)
let femmeDepart = 0;   // la femme se balance autour de cette position
let objets = [];       // obstacles et bonus à l'écran : { el, x, y, type, bonus }
let minuteur = 0;      // temps avant le prochain obstacle
let tempsChute = 0;    // sert aux balancements et rotations
let tempsImage = 0;    // temps depuis le dernier tremblement
let secousses = [0, 0, 0]; // angles de tremblement : homme, femme, obstacles au sol
let dernierTemps = 0;
const touches = { gauche: false, droite: false, haut: false };

// ===== Petits outils =====
const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
const limiter = (valeur, min, max) => Math.min(Math.max(valeur, min), max);

// Rectangle d'un élément, réduit d'une marge (les PNG ont du vide autour du dessin)
function zone(el, marge) {
  const r = el.getBoundingClientRect();
  const mx = r.width * marge;
  const my = r.height * marge;
  return { gauche: r.left + mx, droite: r.right - mx, haut: r.top + my, bas: r.bottom - my };
}
const seTouchent = (a, b) =>
  a.gauche < b.droite && a.droite > b.gauche && a.haut < b.bas && a.bas > b.haut;

// ===== Afficher les vies : ♥ = vie restante, ♡ = vie perdue =====
function afficherVies() {
  affichageVies.textContent = "♥".repeat(vies) + "♡".repeat(VIES - vies);
}

// ===== Petit rebond de l'homme (bonus ou femme attrapée) =====
function rebond() {
  homme.classList.remove("rebond");
  void homme.offsetWidth; // astuce pour relancer l'animation CSS
  homme.classList.add("rebond");
}

// ===== Lancer une partie =====
function jouer() {
  score = 0;
  vies = VIES;
  hommeX = 0.08; // l'homme repart à gauche
  compteur.textContent = `❤ 0/${VICTOIRES}`;
  afficherVies();
  [accueil, fin, perdu].forEach((ecran) => ecran.classList.remove("visible"));
  lancerCouple();
}

// ===== Nouveau couple : carton "Acte…", puis la femme tombe =====
function lancerCouple() {
  chargerCouple(score); // 0 réussite → couple1, 1 → couple2, 2 → couple3
  document.getElementById("acte").textContent = ACTES[score][0];
  document.getElementById("titre-acte").textContent = ACTES[score][1];
  intertitre.classList.add("visible");
  etat = "intertitre";
  setTimeout(() => {
    intertitre.classList.remove("visible");
    nouvelleFemme();
  }, DUREE_INTERTITRE);
}

// ===== Faire apparaître une nouvelle femme en haut =====
function nouvelleFemme() {
  const largeurFemme = femme.offsetWidth / scene.clientWidth;
  femmeDepart = 0.12 + Math.random() * (1 - largeurFemme - 0.24);
  femmeX = femmeDepart;
  femmeY = -femme.offsetHeight / scene.clientHeight; // juste au-dessus de la scène
  tempsChute = 0;
  minuteur = 1; // premier obstacle au bout d'une seconde
  femme.style.visibility = "visible";
  dessiner();
  etat = "chute";
}

// ===== Créer un obstacle (ou un bonus) =====
function creerObjet() {
  const bonus = vies < VIES && Math.random() < CHANCE_BONUS;
  const type = bonus || Math.random() < 0.6 ? "ciel" : "sol"; // les bonus tombent du ciel
  const el = document.createElement("img");
  el.src = `${dossier}elements/${bonus ? BONUS[score] : hasard(OBSTACLES[score][type])}.webp`;
  el.className = "perso obstacle";
  el.alt = "";
  scene.append(el);
  const largeur = el.offsetWidth / scene.clientWidth;
  const hauteur = el.offsetHeight / scene.clientHeight;

  let x = 1; // au sol, il arrive par la droite
  if (type === "ciel") {
    // Dans le ciel, jamais juste au-dessus de la femme : il reste esquivable
    do x = Math.random() * (1 - largeur);
    while (Math.abs(x - femmeX) < 0.2);
  }
  const objet = { el, x, y: type === "sol" ? 1 - hauteur : -hauteur, type, bonus };
  objets.push(objet);
  placer(objet);
}

// ===== Supprimer tous les obstacles =====
function viderObjets() {
  objets.forEach((o) => o.el.remove());
  objets = [];
}

// ===== Déplacer l'homme : ← → pour marcher, ↑ pour sauter =====
function deplacerHomme(dt) {
  if (touches.gauche) hommeX -= VITESSE_HOMME * dt;
  if (touches.droite) hommeX += VITESSE_HOMME * dt;
  hommeX = limiter(hommeX, 0, 1 - homme.offsetWidth / scene.clientWidth); // il reste dans l'écran

  if (touches.haut && hommeY === 0) vitesseY = SAUT; // on ne saute que depuis le sol
  vitesseY -= GRAVITE * dt;
  hommeY = Math.max(hommeY + vitesseY * dt, 0);
  if (hommeY === 0) vitesseY = 0;
}

// ===== Faire tomber la femme, bouger les obstacles, tester les collisions =====
function faireTomber(dt) {
  tempsChute += dt;
  const bonus = score * ACCELERATION;

  // La femme tombe en se balançant doucement, comme une feuille
  femmeY += (VITESSE_CHUTE + bonus) * dt;
  const maxFemme = 1 - femme.offsetWidth / scene.clientWidth;
  femmeX = limiter(femmeDepart + Math.sin(tempsChute * 1.3) * 0.12, 0, maxFemme);

  // Un nouvel obstacle de temps en temps (de plus en plus souvent)
  minuteur -= dt;
  if (minuteur <= 0) {
    creerObjet();
    minuteur = DELAI_OBSTACLE - score * 0.4;
  }

  // Obstacles : ils avancent, et on regarde s'ils touchent l'homme
  const h = zone(homme, 0.25);
  let blesse = false;
  objets = objets.filter((o) => {
    if (o.type === "sol") o.x -= (VITESSE_SOL + bonus) * dt;
    else o.y += (VITESSE_CIEL + bonus) * dt;

    if (seTouchent(zone(o.el, 0.15), h)) {
      if (o.bonus) {
        vies++; // bonus attrapé : on regagne une vie
        afficherVies();
        rebond();
      } else {
        blesse = true;
      }
      o.el.remove();
      return false;
    }
    if (o.x < -0.3 || o.y > 1.1) {
      o.el.remove(); // sorti de l'écran
      return false;
    }
    return true;
  });
  if (blesse) return reaction(false);

  // La femme arrive dans les bras (le haut de l'homme) ?
  const r = homme.getBoundingClientRect();
  const bras = { gauche: r.left + r.width * 0.25, droite: r.right - r.width * 0.25,
                 haut: r.top, bas: r.top + r.height * 0.35 };
  if (seTouchent(zone(femme, 0.2), bras)) reaction(true);
  else if (femme.getBoundingClientRect().bottom >= scene.getBoundingClientRect().bottom) {
    reaction(false); // elle touche le sol
  }
}

// ===== Dessiner : les mouvements sont fluides, seul le tremblement est saccadé =====
const tremble = () => (Math.random() - 0.5) * 3; // petit angle au hasard, façon papier découpé

function placer(o) {
  o.el.style.left = o.x * 100 + "%";
  o.el.style.top = o.y * 100 + "%";
  o.el.style.rotate = (o.type === "ciel" ? tempsChute * 90 : secousses[2]) + "deg";
}

function dessiner() {
  homme.style.left = hommeX * 100 + "%";
  homme.style.bottom = hommeY * 100 + "%";
  homme.style.rotate = secousses[0] + "deg";
  femme.style.left = femmeX * 100 + "%";
  femme.style.top = femmeY * 100 + "%";
  femme.style.rotate = Math.sin(tempsChute * 3) * 15 + secousses[1] + "deg";
  objets.forEach(placer);
}

// ===== Réaction de l'homme : content ou déçu =====
function reaction(reussi) {
  etat = "pause";
  femme.style.visibility = "hidden";
  viderObjets();

  if (reussi) {
    score++;
    compteur.textContent = `❤ ${score}/${VICTOIRES}`;
    homme.src = dossier + "homme-content.webp";
    rebond();
  } else {
    vies--;
    afficherVies();
    homme.src = dossier + "homme-decu.webp";
  }

  // Après ~1 s : on gagne, on perd, on passe au couple suivant, ou on réessaie
  setTimeout(() => {
    if (vies <= 0) {
      etat = "fin";
      document.getElementById("homme-perdu").src = dossier + "homme-decu.webp";
      perdu.classList.add("visible");
      return;
    }
    homme.src = dossier + "homme.webp";
    if (score >= VICTOIRES) {
      etat = "fin";
      fin.classList.add("visible");
    } else if (reussi) {
      lancerCouple();
    } else {
      nouvelleFemme();
    }
  }, DUREE_REACTION);
}

// ===== Boucle du jeu (environ 60 fois par seconde) =====
function boucle(temps) {
  const dt = Math.min((temps - dernierTemps) / 1000, 0.05); // secondes écoulées
  dernierTemps = temps;
  if (etat === "chute" || etat === "pause") deplacerHomme(dt);
  if (etat === "chute") faireTomber(dt);

  // Clin d'œil au stop motion : le tremblement ne change que 8 fois par seconde
  tempsImage += dt;
  if (tempsImage >= 1 / IMAGES_PAR_SECONDE) {
    tempsImage = 0;
    secousses = [tremble(), tremble(), tremble()];
  }
  dessiner(); // mais les positions sont redessinées à chaque image : jeu fluide
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);

// ===== Clavier : flèches + espace pour sauter =====
const CLAVIER = { ArrowLeft: "gauche", ArrowRight: "droite", ArrowUp: "haut", " ": "haut" };
document.addEventListener("keydown", (e) => {
  if (!CLAVIER[e.key]) return;
  touches[CLAVIER[e.key]] = true;
  e.preventDefault(); // évite que la page défile
});
document.addEventListener("keyup", (e) => {
  if (CLAVIER[e.key]) touches[CLAVIER[e.key]] = false;
});

// ===== Boutons tactiles : on bouge tant que le doigt appuie =====
["gauche", "haut", "droite"].forEach((direction) => {
  const bouton = document.getElementById(direction);
  bouton.addEventListener("pointerdown", () => (touches[direction] = true));
  ["pointerup", "pointerleave", "pointercancel"].forEach((evt) =>
    bouton.addEventListener(evt, () => (touches[direction] = false))
  );
});

// ===== Boutons Jouer / Rejouer =====
["jouer", "rejouer", "rejouer-perdu"].forEach((id) =>
  document.getElementById(id).addEventListener("click", jouer)
);
