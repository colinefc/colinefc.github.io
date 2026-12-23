/* Tous les textes affichés, en français et en anglais.
   La langue vient de l'adresse (?lang=fr ou ?lang=en), sinon de celle du navigateur. */
const FR = {
  accueil: {
    titre: 'Séance de minuit',
    texte: '<p>Il est minuit. Tu entres dans une forêt sombre. Tu n’as qu’une lanterne, et trois monstres t’ont vu arriver.</p><p>Éclaire les spirales bleues pour les faire tomber. Si le sol devient rouge sous tes pieds, bouge.</p><p class="note">Mets le son.</p>',
    action: 'Entrer'
  },
  pause: {
    titre: 'Pause',
    texte: '<p><strong>Éclairer</strong> garde le clic, le doigt ou Espace</p><p><strong>Viser</strong> la souris, le doigt ou les flèches haut et bas</p><p><strong>Esquiver</strong> les flèches gauche et droite, ou les boutons</p>',
    action: 'Reprendre'
  },
  perdu: { titre: 'L’araignée t’a eu', texte: '<p>Quand le sol devient rouge, sa patte va tomber. Change de place.</p>', action: 'Rejouer la scène' },
  perduTaupe: { titre: 'La taupe t’a eu', texte: '<p>Ta lumière l’attire. Attends qu’elle ouvre la bouche, puis éclaire dedans.</p>', action: 'Rejouer la scène' },
  perduChenille: { titre: 'La chenille t’a eu', texte: '<p>Quand elle inspire, sors du cercle rouge. Ensuite, vise ses yeux.</p>', action: 'Rejouer la scène' },
  gagne: { titre: 'Bonne année 2027 !', texte: '<p>Le jour se lève, et la forêt est derrière toi. Toute l’équipe de Trégor Cinéma te souhaite de joyeuses fêtes.</p>', action: 'Rejouer' },
  erreur: { titre: 'Bonne année 2027 !', texte: '<p>Ton navigateur n’arrive pas à afficher le jeu en 3D. Toute l’équipe de Trégor Cinéma te souhaite quand même de joyeuses fêtes.</p>' },
  patience: 'Chargement…',
  passer: 'Passer le jeu',
  origines: ['D’où viennent ces monstres ?', 'Voir le générique : 18 références'],
  autreLangue: 'English',
  scene: 'Scène du jeu', boutonPause: 'Pause', gauche: 'Gauche', droite: 'Droite',
  son: ['Son : activé', 'Son : coupé'],
  allure: ['Vitesse : normale', 'Vitesse : lente'],
  vies: n => `${n} ${n === 1 ? 'vie restante' : 'vies restantes'}`,
  /* [souris et clavier, tactile] quand le geste diffère */
  aides: {
    leconLumiere: ['Garde le clic sur la spirale bleue', 'Garde le doigt sur la spirale bleue'],
    leconEsquive: ['Sa patte va tomber ! Bouge avec ← ou →', 'Sa patte va tomber ! Bouge avec les boutons'],
    leconSpirales: 'Éclaire les spirales sur ses pattes',
    suite: 'Encore une',
    fil: 'Brûle son fil avec la lanterne',
    passage: 'Ça creuse sous tes pieds…',
    leconNoir: 'La taupe sent la lumière. N’allume pas',
    leconGorge: 'Elle ouvre la bouche ! Éclaire dedans',
    suiteTaupe: 'Elle arrive ! Éteins et sors du cercle',
    sentie: 'Elle a senti ta lumière',
    passageForet: 'Cet arbre a des yeux…',
    leconOeil: 'Éclaire son œil jusqu’à ce qu’il se ferme',
    leconSouffle: 'Elle t’aspire ! Sors du cercle',
    suiteChenille: 'Un autre œil s’ouvre',
    offre: 'Elle ne te voit plus, mais elle a faim…',
    geante: 'Tu es dans son ventre. Éclaire la dernière spirale',
    touche: 'Aïe !'
  }
};

const EN = {
  accueil: {
    titre: 'Midnight screening',
    texte: '<p>It is midnight. You walk into a dark forest. All you have is a lantern, and three monsters saw you coming.</p><p>Light the blue spirals to bring them down. If the ground turns red under your feet, move.</p><p class="note">Turn your sound on.</p>',
    action: 'Go in'
  },
  pause: {
    titre: 'Pause',
    texte: '<p><strong>Light</strong> hold click, finger or Space</p><p><strong>Aim</strong> mouse, finger or up and down arrows</p><p><strong>Dodge</strong> left and right arrows, or the buttons</p>',
    action: 'Resume'
  },
  perdu: { titre: 'The spider got you', texte: '<p>When the ground turns red, her leg is about to fall. Move.</p>', action: 'Replay the scene' },
  perduTaupe: { titre: 'The mole got you', texte: '<p>Your light attracts her. Wait until she opens her mouth, then light the inside.</p>', action: 'Replay the scene' },
  perduChenille: { titre: 'The caterpillar got you', texte: '<p>When she breathes in, get out of the red circle. Then aim at her eyes.</p>', action: 'Replay the scene' },
  gagne: { titre: 'Happy New Year 2027!', texte: '<p>The sun is up, and the forest is behind you. Everyone at Trégor Cinéma wishes you happy holidays.</p>', action: 'Play again' },
  erreur: { titre: 'Happy New Year 2027!', texte: '<p>Your browser cannot show the 3D game. Everyone at Trégor Cinéma still wishes you happy holidays.</p>' },
  patience: 'Loading…',
  passer: 'Skip the game',
  origines: ['Where do these monsters come from?', 'See the credits: 18 references'],
  autreLangue: 'Français',
  scene: 'Game scene', boutonPause: 'Pause', gauche: 'Left', droite: 'Right',
  son: ['Sound: on', 'Sound: off'],
  allure: ['Speed: normal', 'Speed: slow'],
  vies: n => `${n} ${n === 1 ? 'life' : 'lives'} left`,
  aides: {
    leconLumiere: ['Hold click on the blue spiral', 'Keep your finger on the blue spiral'],
    leconEsquive: ['Her leg is about to fall! Move with ← or →', 'Her leg is about to fall! Move with the buttons'],
    leconSpirales: 'Light the spirals on her legs',
    suite: 'One more',
    fil: 'Burn her thread with the lantern',
    passage: 'Something is digging under your feet…',
    leconNoir: 'The mole can smell light. Keep it off',
    leconGorge: 'Her mouth is open! Light the inside',
    suiteTaupe: 'Here she comes! Light off, leave the circle',
    sentie: 'She smelled your light',
    passageForet: 'That tree has eyes…',
    leconOeil: 'Light her eye until it closes',
    leconSouffle: 'She is sucking you in! Leave the circle',
    suiteChenille: 'Another eye opens',
    offre: 'She cannot see you now, but she is hungry…',
    geante: 'You are in her belly. Light the last spiral',
    touche: 'Ouch!'
  }
};

const demandee = new URLSearchParams(location.search).get('lang') ?? navigator.language;
export let langue = demandee.toLowerCase().startsWith('fr') ? 'fr' : 'en';
export let TEXTES = langue === 'fr' ? FR : EN;
export function changerLangue() { langue = langue === 'fr' ? 'en' : 'fr'; TEXTES = langue === 'fr' ? FR : EN; }
