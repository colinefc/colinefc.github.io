/* =========================================================
   La Course au Scénario – Vœux 2027 Trégor Cinéma
   Jeu complet (étapes 1 à 7)

   Plan du fichier :
     1.  Canvas
     2.  Couleurs
     3.  Réglages du jeu
     4.  Petites fonctions utiles
     5.  Dessins en pixel art (personnage, obstacles, objets)
     6.  Le personnage
     7.  Les variables de la partie
     8.  Le décor (étoiles, villes, toits) -> ÉTAPE 2
     9.  Les sons 8-bit (Web Audio API)   -> ÉTAPE 7
    10.  Le clavier et le tactile          -> ÉTAPES 1 et 6
    11.  Obstacles, pages et bobines       -> ÉTAPES 3 et 4
    12.  Particules et textes flottants    -> ÉTAPE 7
    13.  Mise à jour (logique du jeu)
    14.  Dessin (ce qu'on voit à l'écran)
    15.  Écran de fin                      -> ÉTAPE 5
    16.  Boucle de jeu
   ========================================================= */


/* =========================================================
   1. CANVAS
   ========================================================= */

const canvas = document.getElementById("jeu");
const ctx = canvas.getContext("2d");   // "ctx" = le pinceau qui dessine dans le canvas

const LARGEUR = canvas.width;   // 320
const HAUTEUR = canvas.height;  // 180

ctx.imageSmoothingEnabled = false;   // pixels bien carrés


/* =========================================================
   2. COULEURS
   Les 3 couleurs du logo + des nuances sombres pour la nuit
   ========================================================= */

const COULEURS = {
    jaune: "#fcd033",
    jauneClair: "#fde58a",
    noir: "#0b0b0b",
    rouge: "#e22332",
    rougeFonce: "#8a1520",

    cielHaut: "#0e0e15",
    nuit: "#14141c",
    cielBas: "#1c1826",
    villeLointaine: "#262435",
    villeProche: "#121119",

    gris: "#2a2a36",
    grisClair: "#3a3a4a",
    acier: "#5a5a6e"
};


/* =========================================================
   3. RÉGLAGES DU JEU
   ========================================================= */

const HAUTEUR_SOL = 150;      // position Y du haut des toits
const GRAVITE = 900;          // pixels par seconde² : ce qui fait retomber
const FORCE_SAUT = -300;      // vitesse de départ du saut (négatif = vers le haut)
const CHUTE_RAPIDE = 350;     // vitesse de descente quand on appuie sur ↓ en l'air

const DUREE_COURSE = 45;      // 45 secondes : de 23:59:15 à 00:00:00
const VITESSE_DEPART = 90;    // vitesse du décor au début (pixels par seconde)
const VITESSE_FIN = 125;      // vitesse du décor à la fin (ça accélère un peu)

// À quel moment (en secondes) apparaît chaque bobine, et quel chiffre elle porte
const MOMENTS_BOBINES = [7, 17, 27, 36];
const CHIFFRES_BOBINES = [2, 0, 2, 7];

// Sur téléphone ou tablette, on adapte les textes d'aide
const ESTTACTILE = window.matchMedia("(pointer: coarse)").matches;


/* =========================================================
   4. PETITES FONCTIONS UTILES
   ========================================================= */

// Nombre à virgule au hasard entre min et max
function hasard(min, max) {
    return min + Math.random() * (max - min);
}

// Nombre entier au hasard entre min et max (inclus)
function entier(min, max) {
    return Math.floor(hasard(min, max + 1));
}

// Bloque une valeur entre un minimum et un maximum
function limiter(valeur, min, max) {
    return Math.max(min, Math.min(max, valeur));
}

// Est-ce que deux rectangles se touchent ? (collision "AABB")
// Chaque rectangle = { x, y, l (largeur), h (hauteur) }
function seTouchent(a, b) {
    return a.x < b.x + b.l &&
           a.x + a.l > b.x &&
           a.y < b.y + b.h &&
           a.y + a.h > b.y;
}

// Écrit un texte en Press Start 2P avec une petite ombre noire
function ecrireTexte(texte, x, y, couleur, taille = 8, alignement = "left") {
    ctx.font = taille + "px 'Press Start 2P'";
    ctx.textAlign = alignement;
    ctx.textBaseline = "top";
    ctx.fillStyle = COULEURS.noir;
    ctx.fillText(texte, Math.round(x) + 1, Math.round(y) + 1);   // ombre
    ctx.fillStyle = couleur;
    ctx.fillText(texte, Math.round(x), Math.round(y));
}

// Dessine un disque pixel par pixel (lune, bobines)
function dessinerDisque(centreX, centreY, rayon, couleur) {
    ctx.fillStyle = couleur;
    for (let dy = -rayon; dy <= rayon; dy++) {
        for (let dx = -rayon; dx <= rayon; dx++) {
            if (dx * dx + dy * dy <= rayon * rayon) {
                ctx.fillRect(centreX + dx, centreY + dy, 1, 1);
            }
        }
    }
}


/* =========================================================
   5. DESSINS EN PIXEL ART
   Chaque image est une grille de lettres : une lettre = un pixel.
     .  transparent           N  noir
     P  jaune clair           J  jaune
     R  rouge                 F  rouge foncé
     G  gris                  C  gris acier
   ========================================================= */

const COULEUR_DES_LETTRES = {
    N: COULEURS.noir,
    P: COULEURS.jauneClair,
    J: COULEURS.jaune,
    R: COULEURS.rouge,
    F: COULEURS.rougeFonce,
    G: COULEURS.gris,
    C: COULEURS.acier
};

// Dessine une image "grille de lettres" à la position (x, y)
function dessinerImagePixel(image, x, y) {
    for (let ligne = 0; ligne < image.length; ligne++) {
        for (let colonne = 0; colonne < image[ligne].length; colonne++) {
            const lettre = image[ligne][colonne];
            if (lettre !== ".") {
                ctx.fillStyle = COULEUR_DES_LETTRES[lettre];
                ctx.fillRect(Math.round(x) + colonne, Math.round(y) + ligne, 1, 1);
            }
        }
    }
}

// --- La scénariste (12 x 16) : sweat rouge, dossier jaune sous le bras ---

const IMAGE_COURSE_1 = [
    "....NNNN....",
    "...NNNNNN...",
    "..NNNPPPPP..",
    ".NNNPPPNPP..",
    ".N..PPPPPP..",
    "...RRRRR....",
    "..RRRRRRR...",
    "..RRRRRRJJ..",
    "..RRRRRRJJ..",
    "...RRRRR....",
    "...GGGGG....",
    "..GGG.GGG...",
    ".GG.....GG..",
    ".G.......G..",
    "NN.......NN.",
    "............"
];

const IMAGE_COURSE_2 = [
    "....NNNN....",
    "...NNNNNN...",
    "..NNNPPPPP..",
    ".NNNPPPNPP..",
    "N...PPPPPP..",
    "...RRRRR....",
    "..RRRRRRR...",
    "..RRRRRRJJ..",
    "..RRRRRRJJ..",
    "...RRRRR....",
    "...GGGGG....",
    "....GGG.....",
    "....GG.G....",
    "....G..G....",
    "...NN..NN...",
    "............"
];

const IMAGE_SAUT = [
    "....NNNN....",
    "...NNNNNN...",
    "..NNNPPPPP..",
    "NNNNPPPNPP..",
    "....PPPPPP..",
    "...RRRRR....",
    "..RRRRRRR...",
    "..RRRRRRJJ..",
    "..RRRRRRJJ..",
    "...RRRRR....",
    "...GGGGG....",
    "..GGGGGGG...",
    "..GG...GG...",
    ".NN.....NN..",
    "............",
    "............"
];

// Glissade (14 x 8) : couchée en arrière, les pieds devant
const IMAGE_GLISSADE = [
    "..NNNN........",
    ".NNPPPP.......",
    "NNPPPNP.......",
    "..RRRRRJJ.....",
    "..RRRRRRRRGGG.",
    "...RRRRGGGGGGN",
    "....GGG.....NN",
    ".............."
];

// Vue de dos, assise dans la salle de cinéma (8 x 7)
const IMAGE_DE_DOS = [
    "..NNNN..",
    ".NNNNNN.",
    ".NNNNNN.",
    "..NNNN..",
    ".RRRRRR.",
    "RRRRRRRR",
    "RRRRRRRR"
];

// --- Obstacles ---

// Mouette (11 x 7), 2 images pour battre des ailes. Elle vole vers la gauche.
const IMAGE_MOUETTE_1 = [
    "..N.....N..",
    "...PP.PP...",
    "....PPP....",
    "JPNPPPPPC..",
    ".PPPPPPPCC.",
    "...PPPPP...",
    "..........."
];

const IMAGE_MOUETTE_2 = [
    "...........",
    "...........",
    "....PPP....",
    "JPNPPPPPC..",
    ".PPPPPPPCC.",
    "...PP.PP...",
    "..N.....N.."
];

// Caméra de cinéma sur trépied (12 x 14), objectif tourné vers la joueuse
const IMAGE_CAMERA = [
    "...CCC..CCC.",
    "...CJC..CJC.",
    "...CCC..CCC.",
    "....R....R..",
    "...RRRRRRRRR",
    ".JJRRRRRRRRR",
    "JJJRRRRRRNRR",
    ".JJRRRRRRRRR",
    "...RRRRRRRRR",
    "......CC....",
    ".....C..C...",
    "....C....C..",
    "...C......C.",
    "..C........C"
];

// --- Objets à ramasser ---

// Page de scénario (7 x 8)
const IMAGE_PAGE = [
    "PPPPP..",
    "PPPPPC.",
    "PNNNNPP",
    "PPPPPPP",
    "PNNNNNP",
    "PPPPPPP",
    "PNNNNPP",
    "PPPPPPP"
];


/* =========================================================
   6. LE PERSONNAGE
   ========================================================= */

const personnage = {
    x: 50,               // position horizontale (le décor bouge, pas elle)
    y: HAUTEUR_SOL - 16, // position verticale du haut de l'image
    largeur: 12,
    hauteur: 16,
    vitesseY: 0,         // vitesse verticale
    auSol: true,
    glisse: false,       // est-ce qu'elle glisse (touche ↓) ?
    tempsAnimation: 0,   // pour alterner les images de course
    invincible: 0,       // temps restant après un choc (elle clignote)
    opacite: 1           // pour la faire disparaître en entrant au cinéma
};

// Rectangle de collision de la scénariste (un peu plus petit que l'image)
function boitePersonnage() {
    if (personnage.glisse) {
        return { x: personnage.x, y: HAUTEUR_SOL - 8, l: 14, h: 8 };
    }
    return { x: personnage.x + 2, y: personnage.y + 1, l: 8, h: 15 };
}


/* =========================================================
   7. LES VARIABLES DE LA PARTIE
   "etat" dit dans quelle phase on est :
     "attente"  -> écran titre
     "course"   -> on joue
     "arrivee"  -> minuit : feux d'artifice, entrée dans le cinéma
     "salle"    -> dans la salle, l'écran s'allume
     "fin"      -> l'écran de fin HTML est affiché
   ========================================================= */

let etat = "attente";

let temps = 0;               // temps de course écoulé (0 à 45 s)
let tempsTotal = 0;          // horloge générale pour les animations
let vitesseMonde = VITESSE_DEPART;
let distance = 0;            // distance parcourue : sert à faire défiler le décor

let obstacles = [];
let objets = [];             // pages et bobines
let particules = [];
let textesFlottants = [];

let pages = 0;
let bobines = [false, false, false, false];    // bobines déjà ramassées
let animationCases = [0, 0, 0, 0];             // petit flash des cases en haut à droite
let prochaineBobine = 0;
let distanceAvantObstacle = 260;

let cinema = null;           // le bâtiment du cinéma (apparaît à minuit)
let tempsSalle = 0;
let fanfareJouee = false;

let fondu = 0;               // 0 = rien, 1 = écran noir
let flash = 0;               // flash jaune de minuit
let tremblement = 0;         // l'écran tremble après un choc
let dernierTic = -1;
let prochainFeu = 0;

// Remet tout à zéro pour une nouvelle partie
function reinitialiserPartie() {
    temps = 0;
    vitesseMonde = VITESSE_DEPART;
    distance = 0;
    obstacles = [];
    objets = [];
    particules = [];
    textesFlottants = [];
    pages = 0;
    bobines = [false, false, false, false];
    animationCases = [0, 0, 0, 0];
    prochaineBobine = 0;
    distanceAvantObstacle = 260;
    cinema = null;
    tempsSalle = 0;
    fanfareJouee = false;
    fondu = 0;
    flash = 0;
    tremblement = 0;
    dernierTic = -1;
    prochainFeu = 0;

    personnage.x = 50;
    personnage.y = HAUTEUR_SOL - personnage.hauteur;
    personnage.vitesseY = 0;
    personnage.auSol = true;
    personnage.glisse = false;
    personnage.invincible = 0;
    personnage.opacite = 1;
}


/* =========================================================
   8. LE DÉCOR (ÉTAPE 2 : PARALLAXE)
   Principe : plus une couche est loin, plus elle défile lentement.
     étoiles  x 0,02   |   ville lointaine x 0,2
     ville proche x 0,5   |   toits x 1 (vitesse réelle)
   ========================================================= */

// Les étoiles sont tirées au hasard une seule fois
const etoiles = [];
for (let i = 0; i < 60; i++) {
    etoiles.push({
        x: hasard(0, LARGEUR),
        y: hasard(0, 110),
        phase: hasard(0, 6.28),       // pour qu'elles ne scintillent pas toutes en même temps
        grande: Math.random() < 0.1
    });
}

// Crée une rangée de bâtiments (une "couche" du décor)
function creerCouche(hauteurMin, hauteurMax, largeurMin, largeurMax, espaceFenetres) {
    const batiments = [];
    let x = 0;
    while (x < 480) {
        const largeur = entier(largeurMin, largeurMax);
        const hauteur = entier(hauteurMin, hauteurMax);

        // Fenêtres allumées au hasard
        const fenetres = [];
        for (let fy = 6; fy < hauteur - 4; fy += espaceFenetres) {
            for (let fx = 3; fx < largeur - 3; fx += espaceFenetres) {
                if (Math.random() < 0.3) {
                    fenetres.push({ x: fx, y: fy });
                }
            }
        }

        batiments.push({
            x: x,
            largeur: largeur,
            hauteur: hauteur,
            pignon: Math.random() < 0.6,   // toit pointu (maison bretonne)
            fenetres: fenetres,
            type: "maison"
        });
        x = x + largeur + entier(0, 4);
    }
    // largeurTotale : la couche se répète en boucle après cette largeur
    return { batiments: batiments, largeurTotale: x };
}

const coucheLointaine = creerCouche(40, 75, 18, 34, 4);
const coucheProche = creerCouche(20, 50, 24, 40, 6);

// Deux bâtiments spéciaux : un phare (c'est le Trégor !) et un clocher
coucheLointaine.batiments[4].type = "phare";
coucheLointaine.batiments[4].hauteur = 85;
coucheProche.batiments[3].type = "clocher";
coucheProche.batiments[3].hauteur = 55;


/* =========================================================
   9. LES SONS 8-BIT (ÉTAPE 7 – Web Audio API)
   Un son = un "oscillateur" (qui fait la note) branché sur
   un "gain" (le volume) branché sur les haut-parleurs.
   ========================================================= */

let contexteAudio = null;
let sonActif = true;

// Le navigateur n'autorise le son qu'après une action de la joueuse :
// on crée donc le contexte audio au premier appui sur une touche.
function initialiserAudio() {
    if (!contexteAudio) {
        const ContexteAudio = window.AudioContext || window.webkitAudioContext;
        if (ContexteAudio) {
            contexteAudio = new ContexteAudio();
        }
    }
    if (contexteAudio && contexteAudio.state === "suspended") {
        contexteAudio.resume();
    }
}

// Joue une note.
//   frequence    : hauteur de la note en Hz (440 = la)
//   duree        : en secondes
//   forme        : "square" (carré, son de console), "triangle", "sawtooth"
//   frequenceFin : si on la donne, la note glisse jusqu'à cette fréquence
//   delai        : attendre avant de jouer (pour faire des mélodies)
function jouerNote(frequence, duree, forme = "square", frequenceFin = null, volume = 0.1, delai = 0) {
    if (!contexteAudio || !sonActif) {
        return;
    }
    const debut = contexteAudio.currentTime + delai;
    const oscillateur = contexteAudio.createOscillator();
    const gain = contexteAudio.createGain();

    oscillateur.type = forme;
    oscillateur.frequency.setValueAtTime(frequence, debut);
    if (frequenceFin) {
        oscillateur.frequency.exponentialRampToValueAtTime(frequenceFin, debut + duree);
    }

    // Le volume baisse jusqu'à 0 pour éviter un "clic" à la fin
    gain.gain.setValueAtTime(volume, debut);
    gain.gain.exponentialRampToValueAtTime(0.001, debut + duree);

    oscillateur.connect(gain);
    gain.connect(contexteAudio.destination);
    oscillateur.start(debut);
    oscillateur.stop(debut + duree);
}

// Tous les bruitages du jeu
const SONS = {
    depart: function () {
        jouerNote(392, 0.1, "square", null, 0.08);
        jouerNote(523, 0.2, "square", null, 0.08, 0.1);
    },
    saut: function () {
        jouerNote(260, 0.15, "square", 520, 0.06);
    },
    glissade: function () {
        jouerNote(400, 0.15, "triangle", 150, 0.1);
    },
    page: function () {
        jouerNote(988, 0.06, "square", null, 0.06);
        jouerNote(1319, 0.1, "square", null, 0.06, 0.06);
    },
    bobine: function () {
        const notes = [523, 659, 784, 1047];
        for (let i = 0; i < notes.length; i++) {
            jouerNote(notes[i], 0.1, "square", null, 0.07, i * 0.07);
        }
    },
    choc: function () {
        jouerNote(160, 0.25, "sawtooth", 50, 0.12);
    },
    tic: function () {
        jouerNote(1200, 0.03, "square", null, 0.04);
    },
    minuit: function () {
        const notes = [523, 659, 784, 1047, 784, 1047];
        for (let i = 0; i < notes.length; i++) {
            jouerNote(notes[i], 0.18, "square", null, 0.08, i * 0.13);
        }
    },
    feuArtifice: function () {
        jouerNote(hasard(500, 800), 0.4, "triangle", 60, 0.05);
    },
    projecteur: function () {
        jouerNote(70, 1.6, "sawtooth", 110, 0.03);
    },
    fanfare: function () {
        const notes = [392, 523, 659, 784, 659, 784, 1047];
        const durees = [0.12, 0.12, 0.12, 0.3, 0.12, 0.12, 0.5];
        let delai = 0;
        for (let i = 0; i < notes.length; i++) {
            jouerNote(notes[i], durees[i] + 0.05, "square", null, 0.07, delai);
            jouerNote(notes[i] / 2, durees[i] + 0.05, "triangle", null, 0.08, delai);
            delai = delai + durees[i];
        }
    }
};

// Bouton pour couper / remettre le son (ou touche M)
const boutonSon = document.getElementById("bouton-son");

function basculerSon() {
    sonActif = !sonActif;
    boutonSon.textContent = sonActif ? "SON : OUI" : "SON : NON";
}

boutonSon.addEventListener("click", function () {
    initialiserAudio();
    basculerSon();
    boutonSon.blur();   // sinon la touche Espace "recliquerait" sur le bouton
});


/* =========================================================
   10. LE CLAVIER ET LE TACTILE (ÉTAPES 1 ET 6)
   Le clavier ET les boutons tactiles appellent les mêmes
   4 fonctions : comme ça le jeu marche pareil partout.
   ========================================================= */

const touches = {
    haut: false,
    bas: false
};

function appuyerHaut() {
    initialiserAudio();
    if (etat === "attente") {
        demarrerCourse();
        return;
    }
    touches.haut = true;
    if (etat === "course" && personnage.auSol) {
        sauter();
    }
}

function relacherHaut() {
    touches.haut = false;
    // Saut "court" : si on lâche pendant la montée, on saute moins haut
    if (personnage.vitesseY < -100) {
        personnage.vitesseY = -100;
    }
}

function appuyerBas() {
    initialiserAudio();
    if (etat === "attente") {
        demarrerCourse();
        return;
    }
    touches.bas = true;
    // En l'air, ↓ fait redescendre plus vite
    if (etat === "course" && !personnage.auSol) {
        personnage.vitesseY = Math.max(personnage.vitesseY, CHUTE_RAPIDE);
    }
}

function relacherBas() {
    touches.bas = false;
}

function sauter() {
    personnage.vitesseY = FORCE_SAUT;
    personnage.auSol = false;
    personnage.glisse = false;
    SONS.saut();
}

// --- Clavier ---

document.addEventListener("keydown", function (evenement) {
    // Sur l'écran de fin, on laisse le clavier activer le bouton "Rejouer"
    if (etat === "fin") {
        return;
    }
    if (evenement.code === "ArrowUp" || evenement.code === "Space") {
        evenement.preventDefault();          // la page ne défile pas
        if (!evenement.repeat) {             // ignore la touche restée enfoncée
            appuyerHaut();
        }
    } else if (evenement.code === "ArrowDown") {
        evenement.preventDefault();
        if (!evenement.repeat) {
            appuyerBas();
        }
    } else if (evenement.code === "KeyM") {
        basculerSon();
    }
});

document.addEventListener("keyup", function (evenement) {
    if (evenement.code === "ArrowUp" || evenement.code === "Space") {
        relacherHaut();
    } else if (evenement.code === "ArrowDown") {
        relacherBas();
    }
});

// --- Boutons tactiles (ÉTAPE 6) ---
// "pointer" = fonctionne avec le doigt, la souris ou le stylet

function brancherBoutonTactile(idBouton, quandAppui, quandRelache) {
    const bouton = document.getElementById(idBouton);

    bouton.addEventListener("pointerdown", function (evenement) {
        evenement.preventDefault();      // pas de zoom ni de sélection
        bouton.classList.add("enfonce");
        quandAppui();
    });

    function relacher() {
        bouton.classList.remove("enfonce");
        quandRelache();
    }
    bouton.addEventListener("pointerup", relacher);
    bouton.addEventListener("pointercancel", relacher);
    bouton.addEventListener("pointerleave", relacher);

    // Empêche le menu du "appui long" sur téléphone
    bouton.addEventListener("contextmenu", function (evenement) {
        evenement.preventDefault();
    });
}

brancherBoutonTactile("bouton-haut", appuyerHaut, relacherHaut);
brancherBoutonTactile("bouton-bas", appuyerBas, relacherBas);

// Toucher l'écran de jeu = sauter (ou démarrer)
canvas.addEventListener("pointerdown", function (evenement) {
    evenement.preventDefault();
    appuyerHaut();
});
canvas.addEventListener("pointerup", relacherHaut);


/* =========================================================
   11. OBSTACLES, PAGES ET BOBINES (ÉTAPES 3 ET 4)
   ========================================================= */

// Crée un obstacle juste à droite de l'écran
function creerObstacle(type) {
    const obstacle = {
        type: type,
        x: LARGEUR + 10,
        y: 0,
        largeur: 10,
        hauteur: 14,
        vitessePropre: 0,  // la mouette vole vers nous : elle va plus vite que le décor
        vitesseY: 0,
        touche: false,     // déjà percuté ? (on ne trébuche qu'une fois par obstacle)
        temps: 0
    };

    if (type === "cheminee") {
        obstacle.largeur = 10;
        obstacle.hauteur = 14;
    } else if (type === "antenne") {
        obstacle.largeur = 9;
        obstacle.hauteur = 22;
    } else if (type === "camera") {
        obstacle.largeur = 12;
        obstacle.hauteur = 14;
    } else if (type === "mouette") {
        obstacle.largeur = 11;
        obstacle.hauteur = 7;
        obstacle.vitessePropre = 15;
    }

    // Les obstacles posés sur le toit ; la mouette vole à hauteur de tête
    if (type === "mouette") {
        obstacle.y = HAUTEUR_SOL - 17;   // il faut glisser dessous (ou sauter très haut)
    } else {
        obstacle.y = HAUTEUR_SOL - obstacle.hauteur;
    }
    return obstacle;
}

// Rectangle de collision d'un obstacle (un peu plus petit que le dessin : plus juste)
function boiteObstacle(o) {
    if (o.type === "antenne") {
        return { x: o.x + 2, y: o.y + 2, l: 5, h: o.hauteur - 2 };
    }
    return { x: o.x + 1, y: o.y + 1, l: o.largeur - 2, h: o.hauteur - 2 };
}

function ajouterPage(x, y) {
    objets.push({ type: "page", x: x, y: y, phase: hasard(0, 6.28), ramasse: false });
}

// Ajoute un obstacle, avec parfois des pages autour pour récompenser le bon geste
function ajouterObstacle() {
    // Le tout premier obstacle est toujours une cheminée (facile)
    let type = "cheminee";
    if (obstacles.length > 0 || temps > 3) {
        const choix = ["cheminee", "antenne", "camera"];
        if (temps > 5) {
            choix.push("mouette", "mouette");   // la mouette arrive après 5 s
        }
        type = choix[entier(0, choix.length - 1)];
    }

    const o = creerObstacle(type);
    obstacles.push(o);

    if (type === "mouette") {
        // Pages au ras du toit, sous la mouette : on les attrape en glissant
        for (let i = 0; i < 3; i++) {
            ajouterPage(o.x - 6 + i * 12, HAUTEUR_SOL - 9);
        }
    } else if (Math.random() < 0.6) {
        // Arc de pages au-dessus de l'obstacle : on les attrape en sautant
        for (let i = 0; i < 3; i++) {
            const hauteurArc = (i === 1) ? 46 : 40;
            ajouterPage(o.x + o.largeur / 2 - 17 + i * 14, HAUTEUR_SOL - hauteurArc);
        }
    }

    // Parfois une ligne de pages après l'obstacle
    if (Math.random() < 0.4) {
        for (let i = 0; i < 3; i++) {
            ajouterPage(o.x + 40 + i * 12, HAUTEUR_SOL - 12);
        }
    }

    // Distance avant le prochain obstacle (de plus en plus serré)
    const ecartMin = 150 - temps * 1.2;
    const ecartMax = 230 - temps * 1.5;
    distanceAvantObstacle = hasard(ecartMin, ecartMax);
}

// Ajoute une bobine de film (numéro 0 à 3)
function ajouterBobine(numero) {
    objets.push({
        type: "bobine",
        numero: numero,
        chiffre: CHIFFRES_BOBINES[numero],
        x: LARGEUR + 10,
        y: HAUTEUR_SOL - 34,
        phase: 0,
        ramasse: false
    });
    // On laisse de la place : pas d'obstacle juste à côté de la bobine
    distanceAvantObstacle = Math.max(distanceAvantObstacle, 90);
}

function boiteObjet(objet) {
    if (objet.type === "page") {
        return { x: objet.x, y: objet.y, l: 7, h: 8 };
    }
    // bobine : x et y sont le centre
    return { x: objet.x - 6, y: objet.y - 6, l: 13, h: 13 };
}

// Choc avec un obstacle : on ne perd pas, on trébuche et on ralentit
function trebucher(o) {
    o.touche = true;
    personnage.invincible = 1.2;           // 1,2 s de clignotement sans nouveau choc
    vitesseMonde = vitesseMonde * 0.45;     // gros ralentissement (on réaccélère ensuite)
    if (personnage.auSol && !personnage.glisse) {
        personnage.vitesseY = -120;         // petit bond de déséquilibre
        personnage.auSol = false;
    }
    if (o.type === "mouette") {
        o.vitesseY = -40;                   // la mouette s'envole, vexée
    }
    tremblement = 0.25;
    SONS.choc();
    ajouterParticules(personnage.x + 8, personnage.y + 4, 8,
        [COULEURS.jaune, COULEURS.rouge], 50, 60, 0.5, false);
    ajouterTexte("OUPS !", personnage.x + 6, personnage.y - 10, COULEURS.rouge, false);
}

function ramasser(objet) {
    objet.ramasse = true;
    if (objet.type === "page") {
        pages = pages + 1;
        SONS.page();
        ajouterParticules(objet.x + 3, objet.y + 4, 5, [COULEURS.jaune, COULEURS.jauneClair], 30, 0, 0.4, false);
        ajouterTexte("+1", objet.x + 3, objet.y - 6, COULEURS.jaune, false);
    } else {
        ramasserBobine(objet);
    }
}

function ramasserBobine(objet) {
    objet.ramasse = true;
    bobines[objet.numero] = true;
    animationCases[objet.numero] = 0.6;
    SONS.bobine();
    ajouterParticules(objet.x, objet.y, 16, [COULEURS.jaune, COULEURS.rouge, COULEURS.jauneClair], 60, 30, 0.7, false);
    ajouterTexte(String(objet.chiffre), objet.x, objet.y - 20, COULEURS.jaune, false, 16);
}


/* =========================================================
   12. PARTICULES ET TEXTES FLOTTANTS (ÉTAPE 7)
   Une particule = un petit point qui part dans une direction
   et qui s'efface. On s'en sert pour la poussière, la fumée,
   les étincelles et les feux d'artifice.
   ========================================================= */

// fixe = true : la particule ne défile pas avec le décor (feux d'artifice)
function ajouterParticules(x, y, nombre, couleurs, vitesse, gravite, vie, fixe) {
    for (let i = 0; i < nombre; i++) {
        const angle = Math.random() * Math.PI * 2;
        const force = hasard(0.3, 1) * vitesse;
        particules.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * force,
            vy: Math.sin(angle) * force,
            gravite: gravite,
            vie: vie,
            vieMax: vie,
            couleur: couleurs[entier(0, couleurs.length - 1)],
            fixe: fixe
        });
    }
}

function ajouterPoussiere() {
    ajouterParticules(personnage.x + 4, HAUTEUR_SOL - 1, 4, [COULEURS.acier, COULEURS.grisClair], 25, 0, 0.3, false);
}

function lancerFeuArtifice() {
    const x = hasard(30, 290);
    const y = hasard(25, 75);
    ajouterParticules(x, y, 30, [COULEURS.jaune, COULEURS.rouge, COULEURS.jauneClair], 70, 40, 1.3, true);
    SONS.feuArtifice();
}

function ajouterTexte(texte, x, y, couleur, fixe, taille = 8) {
    textesFlottants.push({ texte: texte, x: x, y: y, couleur: couleur, fixe: fixe, taille: taille, vie: 0.8 });
}


/* =========================================================
   13. MISE À JOUR (la logique du jeu, à chaque image)
   "duree" = temps écoulé depuis l'image précédente, en secondes
   ========================================================= */

function demarrerCourse() {
    reinitialiserPartie();
    etat = "course";
    SONS.depart();
}

function mettreAJour(duree) {
    tempsTotal = tempsTotal + duree;

    if (etat === "attente") {
        // Écran titre : le décor défile doucement
        vitesseMonde = 30;
        distance = distance + vitesseMonde * duree;
        mettreAJourPersonnage(duree);
    } else if (etat === "course") {
        mettreAJourCourse(duree);
    } else if (etat === "arrivee") {
        mettreAJourArrivee(duree);
    } else {
        mettreAJourSalle(duree);
    }

    mettreAJourParticules(duree);
    mettreAJourTextes(duree);

    // Les effets s'estompent petit à petit
    flash = Math.max(0, flash - duree * 1.5);
    tremblement = Math.max(0, tremblement - duree);
    for (let i = 0; i < 4; i++) {
        animationCases[i] = Math.max(0, animationCases[i] - duree);
    }
}

function mettreAJourCourse(duree) {
    temps = temps + duree;

    // La vitesse revient progressivement vers la vitesse "normale",
    // qui augmente un peu au fil de la course
    const vitesseCible = VITESSE_DEPART + (VITESSE_FIN - VITESSE_DEPART) * (temps / DUREE_COURSE);
    vitesseMonde = vitesseMonde + (vitesseCible - vitesseMonde) * Math.min(1, duree * 1.5);
    distance = distance + vitesseMonde * duree;

    mettreAJourPersonnage(duree);

    // Nouvel obstacle ? (plus aucun dans les 7 dernières secondes : arrivée tranquille)
    distanceAvantObstacle = distanceAvantObstacle - vitesseMonde * duree;
    if (distanceAvantObstacle <= 0 && temps < DUREE_COURSE - 7) {
        ajouterObstacle();
    }

    // Nouvelle bobine ?
    if (prochaineBobine < 4 && temps >= MOMENTS_BOBINES[prochaineBobine]) {
        ajouterBobine(prochaineBobine);
        prochaineBobine = prochaineBobine + 1;
    }

    deplacerMonde(duree);
    verifierCollisions();

    // Tic-tac pendant les 10 dernières secondes
    const secondesRestantes = Math.ceil(DUREE_COURSE - temps);
    if (secondesRestantes <= 10 && secondesRestantes > 0 && secondesRestantes !== dernierTic) {
        dernierTic = secondesRestantes;
        SONS.tic();
    }

    if (temps >= DUREE_COURSE) {
        passerAMinuit();
    }
}

function mettreAJourPersonnage(duree) {
    const p = personnage;

    // Glissade : seulement au sol, pendant qu'on tient ↓
    const glissaitAvant = p.glisse;
    p.glisse = touches.bas && p.auSol && etat === "course";
    if (p.glisse && !glissaitAvant) {
        SONS.glissade();
    }

    // Gravité -> vitesse -> position
    p.vitesseY = p.vitesseY + GRAVITE * duree;
    p.y = p.y + p.vitesseY * duree;

    // On ne passe pas à travers le toit
    const ySol = HAUTEUR_SOL - p.hauteur;
    if (p.y >= ySol) {
        if (!p.auSol) {
            ajouterPoussiere();   // petit nuage à l'atterrissage
        }
        p.y = ySol;
        p.vitesseY = 0;
        p.auSol = true;
    }

    // Les jambes vont plus vite quand le décor va plus vite
    p.tempsAnimation = p.tempsAnimation + duree * Math.max(vitesseMonde, 60) / VITESSE_DEPART;

    if (p.invincible > 0) {
        p.invincible = p.invincible - duree;
    }

    // Poussière pendant la glissade
    if (p.glisse && Math.random() < duree * 20) {
        ajouterParticules(p.x + 12, HAUTEUR_SOL - 1, 1, [COULEURS.acier], 15, 0, 0.3, false);
    }
}

// Fait avancer tout ce qui est "dans le monde" vers la gauche
function deplacerMonde(duree) {
    for (const o of obstacles) {
        o.x = o.x - (vitesseMonde + o.vitessePropre) * duree;
        o.temps = o.temps + duree;

        // Une mouette percutée s'envole vers le haut
        if (o.touche && o.type === "mouette") {
            o.vitesseY = o.vitesseY - 200 * duree;
            o.y = o.y + o.vitesseY * duree;
        }
        // Fumée qui sort des cheminées
        if (o.type === "cheminee" && Math.random() < duree * 4) {
            ajouterParticules(o.x + 5, o.y, 1, [COULEURS.acier, COULEURS.grisClair], 6, -12, 1.4, false);
        }
    }
    // On supprime les obstacles sortis de l'écran
    obstacles = obstacles.filter(function (o) {
        return o.x > -30 && o.y > -30;
    });

    const p = personnage;
    for (const objet of objets) {
        objet.x = objet.x - vitesseMonde * duree;

        // Les bobines sont "aimantées" quand on passe près d'elles :
        // c'est un jeu de vœux, tout le monde doit pouvoir écrire 2027 !
        if (objet.type === "bobine") {
            const dx = (p.x + 6) - objet.x;
            const dy = (p.y + 8) - objet.y;
            const ecart = Math.sqrt(dx * dx + dy * dy);
            if (ecart < 70 && ecart > 1) {
                objet.x = objet.x + (dx / ecart) * 150 * duree;
                objet.y = objet.y + (dy / ecart) * 150 * duree;
            }
            // Sécurité : si elle sort quand même de l'écran, on la compte
            if (objet.x < -10 && !objet.ramasse) {
                ramasserBobine(objet);
            }
        }
    }
    objets = objets.filter(function (objet) {
        return objet.x > -20 && !objet.ramasse;
    });

    if (cinema) {
        cinema.x = cinema.x - vitesseMonde * duree;
    }
}

function verifierCollisions() {
    const boite = boitePersonnage();

    for (const o of obstacles) {
        if (!o.touche && personnage.invincible <= 0 && seTouchent(boite, boiteObstacle(o))) {
            trebucher(o);
        }
    }
    for (const objet of objets) {
        if (!objet.ramasse && seTouchent(boite, boiteObjet(objet))) {
            ramasser(objet);
        }
    }
}

// --- ÉTAPE 5 : minuit, l'arrivée au cinéma ---

function passerAMinuit() {
    etat = "arrivee";
    flash = 1;
    SONS.minuit();

    touches.bas = false;
    personnage.glisse = false;

    // On enlève les obstacles devant elle, et on s'assure d'avoir les 4 bobines
    obstacles = obstacles.filter(function (o) {
        return o.x < personnage.x - 12;
    });
    for (let i = 0; i < 4; i++) {
        bobines[i] = true;
    }

    // Le cinéma arrive par la droite
    cinema = { x: LARGEUR + 4, porteOuverte: 0 };
    vitesseMonde = Math.max(vitesseMonde, VITESSE_DEPART);
}

function mettreAJourArrivee(duree) {
    const p = personnage;
    const xPorte = cinema.x + 22;   // position de la porte (pour le personnage)

    if (cinema.x > 170) {
        // Le cinéma est encore loin : le décor continue de défiler
        distance = distance + vitesseMonde * duree;
    } else {
        // Le décor s'arrête, c'est elle qui marche jusqu'à la porte
        vitesseMonde = 0;
        if (p.x < xPorte) {
            p.x = Math.min(xPorte, p.x + 70 * duree);
        }
    }

    // La porte s'illumine quand elle approche
    if (p.x > xPorte - 40) {
        cinema.porteOuverte = Math.min(1, cinema.porteOuverte + duree * 2);
    }

    // Arrivée devant la porte : elle disparaît dans la lumière, puis fondu au noir
    if (p.x >= xPorte && vitesseMonde === 0) {
        p.opacite = Math.max(0, p.opacite - duree * 2);
        if (p.opacite === 0) {
            fondu = fondu + duree * 1.5;
            if (fondu >= 1) {
                fondu = 1;
                etat = "salle";
                tempsSalle = 0;
                particules = [];
                SONS.projecteur();
            }
        }
    }

    mettreAJourPersonnage(duree);
    deplacerMonde(duree);
    verifierCollisions();   // on peut encore ramasser les dernières pages

    // Feux d'artifice de minuit
    prochainFeu = prochainFeu - duree;
    if (prochainFeu <= 0) {
        lancerFeuArtifice();
        prochainFeu = hasard(0.3, 0.7);
    }
}

function mettreAJourSalle(duree) {
    tempsSalle = tempsSalle + duree;
    fondu = Math.max(0, fondu - duree * 1.5);
    vitesseMonde = 0;

    // Poussière qui flotte dans le faisceau du projecteur
    if (Math.random() < duree * 6) {
        ajouterParticules(hasard(110, 210), hasard(100, 150), 1, [COULEURS.jauneClair], 4, -2, 2, true);
    }

    if (tempsSalle > 2.2 && !fanfareJouee) {
        fanfareJouee = true;
        SONS.fanfare();
    }
    if (tempsSalle >= 5 && etat === "salle") {
        afficherEcranFin();
    }
}

function mettreAJourParticules(duree) {
    for (const p of particules) {
        p.vy = p.vy + p.gravite * duree;
        p.x = p.x + p.vx * duree;
        p.y = p.y + p.vy * duree;
        if (!p.fixe) {
            p.x = p.x - vitesseMonde * duree;   // elle défile avec le décor
        }
        p.vie = p.vie - duree;
    }
    particules = particules.filter(function (p) {
        return p.vie > 0;
    });
}

function mettreAJourTextes(duree) {
    for (const t of textesFlottants) {
        t.y = t.y - 20 * duree;   // le texte monte
        if (!t.fixe) {
            t.x = t.x - vitesseMonde * duree;
        }
        t.vie = t.vie - duree;
    }
    textesFlottants = textesFlottants.filter(function (t) {
        return t.vie > 0;
    });
}


/* =========================================================
   14. DESSIN (ce qu'on voit à l'écran, à chaque image)
   On dessine du plus loin au plus proche :
   ciel -> étoiles -> lune -> villes -> toits -> objets -> personnage -> HUD
   ========================================================= */

function dessiner() {
    ctx.save();

    // Tremblement de l'écran après un choc
    if (tremblement > 0) {
        ctx.translate(Math.round(hasard(-1.5, 1.5)), Math.round(hasard(-1.5, 1.5)));
    }

    if (etat === "salle" || etat === "fin") {
        dessinerSalle();
    } else {
        dessinerScene();
    }

    ctx.restore();

    // Flash jaune de minuit
    if (flash > 0) {
        ctx.globalAlpha = flash * 0.5;
        ctx.fillStyle = COULEURS.jauneClair;
        ctx.fillRect(0, 0, LARGEUR, HAUTEUR);
        ctx.globalAlpha = 1;
    }
    // Fondu au noir
    if (fondu > 0) {
        ctx.globalAlpha = fondu;
        ctx.fillStyle = COULEURS.noir;
        ctx.fillRect(0, 0, LARGEUR, HAUTEUR);
        ctx.globalAlpha = 1;
    }
}

function dessinerScene() {
    dessinerCiel();
    dessinerEtoiles();
    dessinerLune();
    dessinerParticules(true);                    // feux d'artifice (derrière les villes)
    dessinerCouche(coucheLointaine, 0.2, COULEURS.villeLointaine, 1, 0.35);
    dessinerCouche(coucheProche, 0.5, COULEURS.villeProche, 2, 0.8);
    dessinerToit();
    dessinerCinema();
    dessinerObjets();
    dessinerObstacles();
    dessinerPersonnage();
    dessinerParticules(false);
    dessinerTextes();

    if (etat === "attente") {
        dessinerEcranTitre();
    } else {
        dessinerHUD();
    }
}

// --- ÉTAPE 2 : le décor ---

function dessinerCiel() {
    // 3 bandes de bleu nuit, plus claires vers l'horizon
    ctx.fillStyle = COULEURS.cielHaut;
    ctx.fillRect(0, 0, LARGEUR, 60);
    ctx.fillStyle = COULEURS.nuit;
    ctx.fillRect(0, 60, LARGEUR, 45);
    ctx.fillStyle = COULEURS.cielBas;
    ctx.fillRect(0, 105, LARGEUR, 45);

    // Tramage (un pixel sur deux) entre les bandes : effet rétro
    ctx.fillStyle = COULEURS.nuit;
    for (let x = 0; x < LARGEUR; x += 2) {
        ctx.fillRect(x, 59, 1, 1);
    }
    ctx.fillStyle = COULEURS.cielBas;
    for (let x = 1; x < LARGEUR; x += 2) {
        ctx.fillRect(x, 104, 1, 1);
    }
}

function dessinerEtoiles() {
    for (const e of etoiles) {
        // Défilement très lent + retour à droite quand elle sort à gauche
        const x = Math.round(((e.x - distance * 0.02) % LARGEUR + LARGEUR) % LARGEUR);
        const y = Math.round(e.y);
        const eclat = Math.sin(tempsTotal * 3 + e.phase);   // entre -1 et 1 : scintillement

        if (eclat > -0.5) {
            ctx.fillStyle = (eclat > 0.7) ? COULEURS.jaune : COULEURS.jauneClair;
            ctx.globalAlpha = 0.4 + Math.max(0, eclat) * 0.6;
            ctx.fillRect(x, y, 1, 1);
            // Les grandes étoiles font une petite croix quand elles brillent
            if (e.grande && eclat > 0.6) {
                ctx.fillRect(x - 1, y, 3, 1);
                ctx.fillRect(x, y - 1, 1, 3);
            }
        }
    }
    ctx.globalAlpha = 1;
}

function dessinerLune() {
    // Croissant de lune : un disque clair "mordu" par un disque couleur du ciel
    dessinerDisque(262, 30, 9, COULEURS.jauneClair);
    dessinerDisque(266, 27, 8, COULEURS.cielHaut);
}

// Dessine une couche de bâtiments qui défile à "facteur" fois la vitesse du jeu
function dessinerCouche(couche, facteur, couleur, tailleFenetre, opaciteFenetre) {
    const decalage = (distance * facteur) % couche.largeurTotale;

    // On dessine la couche 2 fois à la suite pour qu'elle boucle sans trou
    for (let copie = 0; copie < 2; copie++) {
        for (const b of couche.batiments) {
            const x = Math.round(b.x - decalage + copie * couche.largeurTotale);
            if (x > LARGEUR || x + b.largeur < 0) {
                continue;   // hors de l'écran : inutile de dessiner
            }
            dessinerBatiment(b, x, couleur, tailleFenetre, opaciteFenetre);
        }
    }
}

function dessinerBatiment(b, x, couleur, tailleFenetre, opaciteFenetre) {
    const haut = HAUTEUR_SOL - b.hauteur;

    if (b.type === "phare") {
        dessinerPhare(x + Math.floor(b.largeur / 2) - 4, haut, couleur);
        return;
    }
    if (b.type === "clocher") {
        dessinerClocher(x + Math.floor(b.largeur / 2) - 6, haut, couleur);
        return;
    }

    // Le mur
    ctx.fillStyle = couleur;
    ctx.fillRect(x, haut, b.largeur, b.hauteur);

    // Le toit pointu : des rangées de plus en plus larges
    if (b.pignon) {
        const hauteurPignon = Math.floor(b.largeur / 4);
        for (let rangee = 0; rangee < hauteurPignon; rangee++) {
            const retrait = (hauteurPignon - rangee - 1) * 2;
            ctx.fillRect(x + retrait, haut - hauteurPignon + rangee, b.largeur - retrait * 2, 1);
        }
    }

    // Les fenêtres allumées
    ctx.globalAlpha = opaciteFenetre;
    ctx.fillStyle = COULEURS.jaune;
    for (const f of b.fenetres) {
        ctx.fillRect(x + f.x, haut + f.y, tailleFenetre, tailleFenetre);
    }
    ctx.globalAlpha = 1;
}

function dessinerPhare(x, haut, couleur) {
    // Tour à rayures
    ctx.fillStyle = couleur;
    ctx.fillRect(x, haut + 6, 8, HAUTEUR_SOL - haut - 6);
    ctx.fillStyle = COULEURS.rougeFonce;
    for (let y = haut + 12; y < HAUTEUR_SOL; y += 12) {
        ctx.fillRect(x, y, 8, 6);
    }
    // Galerie, lanterne et toit
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(x - 2, haut + 6, 12, 2);
    ctx.fillStyle = COULEURS.jaune;
    ctx.fillRect(x + 2, haut, 4, 6);
    ctx.fillStyle = COULEURS.rougeFonce;
    ctx.fillRect(x + 3, haut - 2, 2, 2);

    // Faisceau lumineux qui tourne (cos fait un aller-retour de -1 à 1)
    const direction = Math.cos(tempsTotal * 1.2);
    const xLampe = x + 4;
    const yLampe = haut + 3;
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = COULEURS.jaune;
    ctx.beginPath();
    ctx.moveTo(xLampe, yLampe);
    ctx.lineTo(xLampe + direction * 140, yLampe - 8);
    ctx.lineTo(xLampe + direction * 140, yLampe + 8);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
}

function dessinerClocher(x, haut, couleur) {
    ctx.fillStyle = couleur;
    ctx.fillRect(x, haut, 12, HAUTEUR_SOL - haut);
    // Flèche pointue du clocher breton
    const hauteurFleche = 26;
    for (let rangee = 0; rangee < hauteurFleche; rangee++) {
        const largeur = Math.max(1, Math.round((rangee + 1) * 12 / hauteurFleche));
        ctx.fillRect(x + Math.round((12 - largeur) / 2), haut - hauteurFleche + rangee, largeur, 1);
    }
    // Horloge
    ctx.fillStyle = COULEURS.jaune;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(x + 4, haut + 5, 4, 4);
    ctx.globalAlpha = 1;
}

function dessinerToit() {
    // Fond du toit
    ctx.fillStyle = COULEURS.gris;
    ctx.fillRect(0, HAUTEUR_SOL, LARGEUR, HAUTEUR - HAUTEUR_SOL);
    // Faîtage (le haut du toit)
    ctx.fillStyle = COULEURS.acier;
    ctx.fillRect(0, HAUTEUR_SOL, LARGEUR, 1);
    ctx.fillStyle = COULEURS.grisClair;
    ctx.fillRect(0, HAUTEUR_SOL + 1, LARGEUR, 2);

    // Ardoises : des rangées décalées qui défilent à la vitesse du jeu
    const decalage = distance % 12;
    ctx.fillStyle = COULEURS.nuit;
    for (let rangee = 0; rangee < 5; rangee++) {
        const y = HAUTEUR_SOL + 3 + rangee * 6;
        ctx.fillRect(0, y + 5, LARGEUR, 1);
        const decalageRangee = (rangee % 2) * 6;
        for (let x = -decalage + decalageRangee - 12; x < LARGEUR; x += 12) {
            ctx.fillRect(Math.round(x), y, 1, 5);
        }
    }

    // Séparation entre deux maisons tous les 200 pixels
    const decalageMaison = distance % 200;
    ctx.fillStyle = COULEURS.noir;
    for (let x = -decalageMaison; x < LARGEUR; x += 200) {
        ctx.fillRect(Math.round(x), HAUTEUR_SOL, 3, HAUTEUR - HAUTEUR_SOL);
    }
}

// --- ÉTAPE 5 : le cinéma ---

function dessinerCinema() {
    if (!cinema) {
        return;
    }
    const x = Math.round(cinema.x);
    const haut = HAUTEUR_SOL - 96;
    const largeur = 110;
    if (x > LARGEUR) {
        return;
    }

    // Façade et corniche
    ctx.fillStyle = COULEURS.rougeFonce;
    ctx.fillRect(x, haut, largeur, HAUTEUR - haut);
    ctx.fillStyle = COULEURS.jaune;
    ctx.fillRect(x - 2, haut, largeur + 4, 2);
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(x - 2, haut + 2, largeur + 4, 1);

    // Colonnes
    ctx.fillStyle = COULEURS.rouge;
    for (let colonne = x + 4; colonne < x + largeur; colonne += 26) {
        ctx.fillRect(colonne, haut + 3, 3, HAUTEUR - haut);
    }

    // Enseigne lumineuse avec des ampoules qui clignotent en "chenillard"
    const yEnseigne = haut + 12;
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(x + 8, yEnseigne, largeur - 16, 20);
    for (let i = 0; i < 23; i++) {
        const allumee = (i + Math.floor(tempsTotal * 8)) % 2 === 0;
        ctx.fillStyle = allumee ? COULEURS.jaune : COULEURS.rouge;
        ctx.fillRect(x + 10 + i * 4, yEnseigne + 1, 1, 1);
        ctx.fillRect(x + 10 + i * 4, yEnseigne + 18, 1, 1);
    }
    ecrireTexte("CINEMA", x + largeur / 2, yEnseigne + 6, COULEURS.jaune, 8, "center");

    // Deux affiches de films
    for (let i = 0; i < 2; i++) {
        const ax = x + 50 + i * 28;
        const ay = haut + 44;
        ctx.fillStyle = COULEURS.jaune;
        ctx.fillRect(ax, ay, 16, 24);
        ctx.fillStyle = COULEURS.noir;
        ctx.fillRect(ax + 1, ay + 1, 14, 22);
        ctx.fillStyle = COULEURS.rouge;
        ctx.fillRect(ax + 3, ay + 3, 10, 8);
        ctx.fillStyle = COULEURS.jauneClair;
        ctx.fillRect(ax + 3, ay + 14, 10, 1);
        ctx.fillRect(ax + 3, ay + 17, 7, 1);
    }

    // Porte (elle s'allume quand la scénariste arrive)
    const xPorte = x + 20;
    const yPorte = HAUTEUR_SOL - 24;
    ctx.fillStyle = COULEURS.jaune;
    ctx.fillRect(xPorte - 1, yPorte - 1, 18, 25);
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(xPorte, yPorte, 16, 24);
    if (cinema.porteOuverte > 0) {
        ctx.globalAlpha = cinema.porteOuverte;
        ctx.fillStyle = COULEURS.jauneClair;
        ctx.fillRect(xPorte + 1, yPorte + 1, 14, 23);
        ctx.globalAlpha = 1;
    }
    ctx.fillStyle = COULEURS.rouge;
    ctx.fillRect(xPorte - 4, yPorte - 5, 24, 3);   // petit auvent
}

// --- ÉTAPES 3 et 4 : obstacles et objets ---

function dessinerObstacles() {
    for (const o of obstacles) {
        const x = Math.round(o.x);
        const y = Math.round(o.y);

        if (o.type === "cheminee") {
            // Briques
            ctx.fillStyle = COULEURS.rougeFonce;
            ctx.fillRect(x + 1, y + 2, 8, 12);
            ctx.fillStyle = COULEURS.noir;
            for (let rangee = 0; rangee < 4; rangee++) {
                ctx.fillRect(x + 1, y + 4 + rangee * 3, 8, 1);
                const joint = (rangee % 2 === 0) ? 4 : 2;
                ctx.fillRect(x + 1 + joint, y + 2 + rangee * 3, 1, 2);
            }
            ctx.fillStyle = COULEURS.rouge;
            ctx.fillRect(x + 1, y + 2, 1, 12);   // reflet
            // Chapeau
            ctx.fillStyle = COULEURS.acier;
            ctx.fillRect(x, y, 10, 2);
        } else if (o.type === "antenne") {
            ctx.fillStyle = COULEURS.acier;
            ctx.fillRect(x + 4, y + 3, 1, o.hauteur - 3);   // mât
            ctx.fillRect(x, y + 4, 9, 1);                   // tiges du "râteau"
            ctx.fillRect(x + 1, y + 8, 7, 1);
            ctx.fillRect(x + 2, y + 12, 5, 1);
            ctx.fillRect(x + 2, HAUTEUR_SOL - 2, 5, 2);     // socle
            // Petite lumière rouge qui clignote
            const allumee = Math.floor(tempsTotal * 3) % 2 === 0;
            ctx.fillStyle = allumee ? COULEURS.rouge : COULEURS.rougeFonce;
            ctx.fillRect(x + 4, y + 1, 1, 2);
        } else if (o.type === "camera") {
            dessinerImagePixel(IMAGE_CAMERA, x, y);
            // Voyant "REC" qui clignote
            if (Math.floor(tempsTotal * 4) % 2 === 0) {
                ctx.fillStyle = COULEURS.jaune;
                ctx.fillRect(x + 10, y + 5, 1, 1);
            }
        } else if (o.type === "mouette") {
            const image = (Math.floor(o.temps * 8) % 2 === 0) ? IMAGE_MOUETTE_1 : IMAGE_MOUETTE_2;
            dessinerImagePixel(image, x, y);
        }
    }
}

function dessinerObjets() {
    for (const objet of objets) {
        if (objet.type === "page") {
            // La page flotte de haut en bas
            const flottement = Math.round(Math.sin(tempsTotal * 4 + objet.phase));
            dessinerImagePixel(IMAGE_PAGE, objet.x, objet.y + flottement);
        } else {
            dessinerBobine(Math.round(objet.x), Math.round(objet.y), objet.chiffre);
        }
    }
}

// Bobine de film : un anneau jaune, un centre noir et le chiffre au milieu
function dessinerBobine(cx, cy, chiffre) {
    // Halo qui clignote
    if (Math.floor(tempsTotal * 6) % 2 === 0) {
        ctx.globalAlpha = 0.5;
        dessinerDisque(cx, cy, 8, COULEURS.rouge);
        ctx.globalAlpha = 1;
    }
    dessinerDisque(cx, cy, 6, COULEURS.jaune);
    dessinerDisque(cx, cy, 4, COULEURS.noir);
    ctx.font = "8px 'Press Start 2P'";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COULEURS.jaune;
    ctx.fillText(String(chiffre), cx + 1, cy + 1);
}

function dessinerPersonnage() {
    const p = personnage;
    if (p.opacite <= 0) {
        return;
    }
    // Clignote après un choc
    if (p.invincible > 0 && Math.floor(p.invincible * 15) % 2 === 0) {
        return;
    }

    ctx.globalAlpha = p.opacite;

    // Ombre sous les pieds (plus petite quand elle saute)
    const hauteurDuSaut = (HAUTEUR_SOL - p.hauteur) - p.y;
    const largeurOmbre = Math.max(4, 10 - Math.floor(hauteurDuSaut / 8));
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(Math.round(p.x + 6 - largeurOmbre / 2), HAUTEUR_SOL, largeurOmbre, 1);

    if (p.glisse) {
        dessinerImagePixel(IMAGE_GLISSADE, p.x, HAUTEUR_SOL - 8);
    } else if (!p.auSol) {
        dessinerImagePixel(IMAGE_SAUT, p.x, p.y);
    } else {
        const numeroImage = Math.floor(p.tempsAnimation / 0.12) % 2;
        const image = (numeroImage === 0) ? IMAGE_COURSE_1 : IMAGE_COURSE_2;
        dessinerImagePixel(image, p.x, p.y);
    }

    ctx.globalAlpha = 1;
}

function dessinerParticules(fixes) {
    for (const p of particules) {
        if (p.fixe === fixes) {
            ctx.globalAlpha = Math.max(0, p.vie / p.vieMax);
            ctx.fillStyle = p.couleur;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        }
    }
    ctx.globalAlpha = 1;
}

function dessinerTextes() {
    for (const t of textesFlottants) {
        ctx.globalAlpha = Math.min(1, t.vie * 2);
        ecrireTexte(t.texte, t.x, t.y, t.couleur, t.taille, "center");
    }
    ctx.globalAlpha = 1;
}

// --- ÉTAPE 4 : l'affichage en haut de l'écran (HUD) ---

// Compte à rebours : on commence à 23:59:15, il reste 45 secondes
function texteHorloge() {
    if (etat !== "course") {
        return "00:00:00";
    }
    const secondes = 15 + Math.floor(temps);   // de 15 à 59
    return "23:59:" + secondes;
}

function dessinerHUD() {
    // Bande sombre
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(0, 0, LARGEUR, 20);
    ctx.globalAlpha = 1;

    // Compteur de pages
    dessinerImagePixel(IMAGE_PAGE, 6, 6);
    ecrireTexte("x" + pages, 16, 6, COULEURS.jaune);

    // Horloge : rouge et clignotante pendant les 10 dernières secondes
    let couleurHorloge = COULEURS.jaune;
    if (etat === "course" && DUREE_COURSE - temps <= 10 && Math.floor(tempsTotal * 4) % 2 === 0) {
        couleurHorloge = COULEURS.rouge;
    }
    ecrireTexte(texteHorloge(), LARGEUR / 2, 6, couleurHorloge, 8, "center");

    // Les 4 cases des bobines : 2 0 2 7
    for (let i = 0; i < 4; i++) {
        const x = 258 + i * 15;
        const y = 4;
        ctx.fillStyle = bobines[i] ? COULEURS.jaune : COULEURS.acier;
        ctx.fillRect(x, y, 13, 13);
        ctx.fillStyle = COULEURS.noir;
        ctx.fillRect(x + 1, y + 1, 11, 11);
        if (animationCases[i] > 0) {
            ctx.globalAlpha = animationCases[i] / 0.6;
            ctx.fillStyle = COULEURS.jauneClair;
            ctx.fillRect(x + 1, y + 1, 11, 11);
            ctx.globalAlpha = 1;
        }
        if (bobines[i]) {
            ecrireTexte(String(CHIFFRES_BOBINES[i]), x + 7, y + 3, COULEURS.rouge, 8, "center");
        }
    }

    // À minuit
    if (etat === "arrivee" && Math.floor(tempsTotal * 3) % 2 === 0) {
        ecrireTexte("MINUIT !", LARGEUR / 2, 30, COULEURS.jaune, 16, "center");
    }
}

function dessinerEcranTitre() {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(0, 0, LARGEUR, HAUTEUR);
    ctx.globalAlpha = 1;

    ecrireTexte("LA COURSE", LARGEUR / 2, 30, COULEURS.jaune, 16, "center");
    ecrireTexte("AU SCENARIO", LARGEUR / 2, 50, COULEURS.jaune, 16, "center");
    ecrireTexte("31 DECEMBRE - 23:59", LARGEUR / 2, 78, COULEURS.rouge, 8, "center");
    ecrireTexte("LIVRE TON SCENARIO", LARGEUR / 2, 94, COULEURS.jauneClair, 8, "center");
    ecrireTexte("AVANT MINUIT !", LARGEUR / 2, 104, COULEURS.jauneClair, 8, "center");

    if (Math.floor(tempsTotal * 2) % 2 === 0) {
        const consigne = ESTTACTILE ? "TOUCHE L'ECRAN" : "APPUIE SUR ESPACE";
        ecrireTexte(consigne, LARGEUR / 2, 122, COULEURS.jaune, 8, "center");
    }
}

// --- ÉTAPE 5 : la salle de cinéma ---

function dessinerSalle() {
    // L'écran s'allume progressivement entre 0,8 s et 2 s
    const lumiere = limiter((tempsSalle - 0.8) / 1.2, 0, 1);

    // Mur du fond
    ctx.fillStyle = COULEURS.nuit;
    ctx.fillRect(0, 0, LARGEUR, HAUTEUR);

    // Rideaux rouges à gauche et à droite
    for (let x = 0; x < 56; x += 4) {
        ctx.fillStyle = (x % 8 === 0) ? COULEURS.rouge : COULEURS.rougeFonce;
        ctx.fillRect(x, 0, 4, HAUTEUR);
        ctx.fillRect(LARGEUR - 4 - x, 0, 4, HAUTEUR);
    }
    ctx.fillStyle = COULEURS.rougeFonce;
    ctx.fillRect(0, 0, LARGEUR, 10);
    ctx.fillStyle = COULEURS.rouge;
    for (let x = 0; x < LARGEUR; x += 8) {
        ctx.fillRect(x + 2, 10, 4, 2);   // franges du rideau du haut
    }

    // L'écran
    const ecran = { x: 66, y: 18, l: 188, h: 84 };
    ctx.fillStyle = COULEURS.gris;
    ctx.fillRect(ecran.x - 2, ecran.y - 2, ecran.l + 4, ecran.h + 4);
    ctx.fillStyle = COULEURS.noir;
    ctx.fillRect(ecran.x, ecran.y, ecran.l, ecran.h);
    if (lumiere > 0) {
        // petit scintillement du projecteur
        ctx.globalAlpha = lumiere * hasard(0.92, 1);
        ctx.fillStyle = COULEURS.jauneClair;
        ctx.fillRect(ecran.x, ecran.y, ecran.l, ecran.h);
        ctx.globalAlpha = 1;
    }

    // Faisceau du projecteur (part du fond de la salle, derrière le public)
    if (lumiere > 0) {
        ctx.globalAlpha = 0.1 * lumiere;
        ctx.fillStyle = COULEURS.jaune;
        ctx.beginPath();
        ctx.moveTo(160, 184);
        ctx.lineTo(ecran.x, ecran.y + ecran.h);
        ctx.lineTo(ecran.x, ecran.y);
        ctx.lineTo(ecran.x + ecran.l, ecran.y);
        ctx.lineTo(ecran.x + ecran.l, ecran.y + ecran.h);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
    }
    dessinerParticules(true);   // poussière dans le faisceau

    // Le message apparaît sur l'écran
    if (tempsSalle > 2.2) {
        ctx.globalAlpha = limiter((tempsSalle - 2.2) / 0.6, 0, 1);
        ecrireTexte("BONNE ANNEE", LARGEUR / 2, 32, COULEURS.noir, 8, "center");
        ecrireTexte("2027", LARGEUR / 2, 48, COULEURS.rouge, 24, "center");
        ecrireTexte("TREGOR CINEMA", LARGEUR / 2, 84, COULEURS.noir, 8, "center");
        ctx.globalAlpha = 1;
    }

    // Les fauteuils et le public (3 rangées)
    for (let rangee = 0; rangee < 3; rangee++) {
        const y = 128 + rangee * 16;
        for (let x = (rangee % 2) * 8 - 8; x < LARGEUR; x += 16) {
            // Tête d'un spectateur sur certains fauteuils
            if ((x + rangee * 5) % 3 !== 0 && !(rangee === 2 && x > 136 && x < 168)) {
                ctx.fillStyle = COULEURS.noir;
                ctx.fillRect(x + 5, y - 7, 6, 6);
                ctx.fillRect(x + 3, y - 2, 10, 3);
                // Le haut des têtes est éclairé par l'écran
                ctx.globalAlpha = lumiere * 0.6;
                ctx.fillStyle = COULEURS.acier;
                ctx.fillRect(x + 6, y - 7, 4, 1);
                ctx.globalAlpha = 1;
            }
            // Dossier du fauteuil
            ctx.fillStyle = COULEURS.rougeFonce;
            ctx.fillRect(x + 2, y, 12, 10);
            ctx.fillStyle = COULEURS.rouge;
            ctx.fillRect(x + 2, y, 12, 2);
        }
    }

    // Notre scénariste, assise au premier rang, au centre
    dessinerImagePixel(IMAGE_DE_DOS, 152, 153);
}


/* =========================================================
   15. ÉCRAN DE FIN (ÉTAPE 5)
   C'est du HTML (plus facile à lire et à mettre en page),
   affiché par-dessus le canvas.
   ========================================================= */

const ecranFin = document.getElementById("ecran-fin");
const texteScore = document.getElementById("score-final");
const boutonRejouer = document.getElementById("bouton-rejouer");
const logo = document.getElementById("logo");

function afficherEcranFin() {
    etat = "fin";
    texteScore.textContent = pages + (pages > 1 ? " pages" : " page");
    ecranFin.classList.remove("cache");
    boutonRejouer.focus();
}

boutonRejouer.addEventListener("click", function () {
    ecranFin.classList.add("cache");
    boutonRejouer.blur();
    initialiserAudio();
    demarrerCourse();
});

// Si le logo n'est pas trouvé, on le cache au lieu d'afficher une image cassée
logo.addEventListener("error", function () {
    logo.style.display = "none";
});


/* =========================================================
   16. LA BOUCLE DE JEU
   requestAnimationFrame appelle "boucle" environ 60 fois par seconde :
   à chaque tour on met à jour la logique, puis on redessine.
   ========================================================= */

let tempsPrecedent = 0;

function boucle(tempsActuel) {
    let duree = (tempsActuel - tempsPrecedent) / 1000;   // millisecondes -> secondes
    tempsPrecedent = tempsActuel;

    // Si l'onglet a été mis en pause, on évite un énorme saut dans le temps
    if (duree > 0.05) {
        duree = 0.05;
    }

    mettreAJour(duree);
    dessiner();

    requestAnimationFrame(boucle);
}

reinitialiserPartie();
requestAnimationFrame(function (temps) {
    tempsPrecedent = temps;
    requestAnimationFrame(boucle);
});
