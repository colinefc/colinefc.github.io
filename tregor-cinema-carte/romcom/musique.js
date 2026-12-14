// =========================================================
//  Musique du jeu « Attrape ton amour ! »
//  Une petite valse romantique au piano, façon film muet,
//  entièrement jouée par le navigateur (Web Audio API) :
//  aucun fichier audio, aucun droit d'auteur.
//  Ce fichier est indépendant de game.js.
// =========================================================

(() => {
  // ----- Réglages -----
  const TEMPO = 126;          // battements par minute (valse à 3 temps)
  const VOLUME = 0.32;        // volume général (0 à 1)
  const CREPITEMENT = true;   // petit grain de vieux film en fond

  const TEMPS = 60 / TEMPO;   // durée d'un temps en secondes

  // ----- Partition -----
  // Notes MIDI : 60 = do central. Chaque note = [hauteur, durée en temps]
  const N = { C5: 72, Cs5: 73, D5: 74, E5: 76, F5: 77, G5: 79, Gs5: 80, A5: 81, B5: 83, C6: 84, D6: 86 };

  // Mélodie : 16 mesures de 3 temps
  const MELODIE = [
    [[N.E5, 2], [N.G5, 1]],
    [[N.C6, 2], [N.B5, 1]],
    [[N.A5, 2], [N.E5, 1]],
    [[N.C5, 3]],
    [[N.F5, 2], [N.A5, 1]],
    [[N.G5, 1.5], [N.F5, 0.5], [N.D5, 1]],
    [[N.E5, 2], [N.C5, 1]],
    [[N.D5, 3]],
    [[N.E5, 2], [N.G5, 1]],
    [[N.Gs5, 2], [N.B5, 1]],
    [[N.C6, 2], [N.A5, 1]],
    [[N.G5, 2], [N.E5, 1]],
    [[N.F5, 1], [N.A5, 1], [N.D6, 1]],
    [[N.C6, 1], [N.B5, 1], [N.F5, 1]],
    [[N.G5, 1], [N.E5, 1], [N.D5, 1]],
    [[N.C5, 3]],
  ];

  // Accords (basse + accord) : « boum – tchic – tchic »
  const ACCORDS = {
    C:  [48, [60, 64, 67]],
    Am: [45, [57, 60, 64]],
    F:  [41, [57, 60, 65]],
    G:  [43, [55, 59, 62]],
    G7: [43, [53, 59, 62]],
    E7: [40, [56, 59, 62]],
    A7: [45, [55, 61, 64]],
    Dm: [38, [57, 62, 65]],
  };
  const GRILLE = ["C", "C", "Am", "Am", "F", "G", "C", "G7",
                  "C", "E7", "Am", "A7", "Dm", "G7", "C", "C"];

  const MESURES = GRILLE.length;
  const DUREE_BOUCLE = MESURES * 3 * TEMPS;

  // ----- Audio -----
  let ctx = null;
  let sortie = null;       // volume général (sert aussi à couper le son)
  let prochaineBoucle = 0; // moment où commence la prochaine boucle
  let tour = 0;            // numéro de la boucle (pour varier un peu)
  let minuterie = null;
  let actif = true;

  // Préférence son mémorisée (si le navigateur le permet)
  try { actif = localStorage.getItem("romcom-son") !== "non"; } catch (e) {}

  const frequence = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // Une note de piano : attaque rapide puis le son s'éteint doucement
  function piano(midi, debut, duree, force) {
    const f = frequence(midi);
    const enveloppe = ctx.createGain();
    enveloppe.gain.setValueAtTime(0.0001, debut);
    enveloppe.gain.exponentialRampToValueAtTime(force, debut + 0.012);
    enveloppe.gain.exponentialRampToValueAtTime(force * 0.35, debut + 0.25);
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, debut + duree + 0.6);
    enveloppe.connect(sortie);

    // Le son = une fondamentale + deux harmoniques, très légèrement désaccordées
    [[1, "triangle", 1], [2, "sine", 0.35], [3, "sine", 0.12]].forEach(([mult, forme, gain]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = forme;
      osc.frequency.value = f * mult;
      osc.detune.value = (Math.random() - 0.5) * 6; // piano un peu « bastringue »
      g.gain.value = gain;
      osc.connect(g).connect(enveloppe);
      osc.start(debut);
      osc.stop(debut + duree + 0.7);
    });
  }

  // Programme une boucle complète de la valse
  function programmerBoucle(debut) {
    const variante = tour % 2 === 1; // une boucle sur deux : boîte à musique en plus

    for (let m = 0; m < MESURES; m++) {
      const t0 = debut + m * 3 * TEMPS;
      const [basse, accord] = ACCORDS[GRILLE[m]];

      // Main gauche : basse sur le 1er temps, accord sur les 2e et 3e
      piano(basse, t0, TEMPS * 0.9, 0.22);
      [1, 2].forEach((b) =>
        accord.forEach((n) => piano(n, t0 + b * TEMPS, TEMPS * 0.45, 0.06))
      );

      // Main droite : la mélodie, avec un léger rubato
      let t = t0;
      MELODIE[m].forEach(([note, duree]) => {
        const decalage = Math.random() * 0.015;
        piano(note, t + decalage, duree * TEMPS, 0.16);
        if (variante) piano(note + 12, t + decalage + 0.01, duree * TEMPS * 0.5, 0.035);
        t += duree * TEMPS;
      });
    }
    tour++;
  }

  // Grain de vieux film : petits craquements aléatoires très doux
  function lancerCrepitement() {
    const taille = ctx.sampleRate * 2;
    const tampon = ctx.createBuffer(1, taille, ctx.sampleRate);
    const donnees = tampon.getChannelData(0);
    for (let i = 0; i < taille; i++) {
      donnees[i] = Math.random() < 0.0009 ? (Math.random() - 0.5) * 0.9 : (Math.random() - 0.5) * 0.012;
    }
    const source = ctx.createBufferSource();
    source.buffer = tampon;
    source.loop = true;
    const filtre = ctx.createBiquadFilter();
    filtre.type = "highpass";
    filtre.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    source.connect(filtre).connect(g).connect(sortie);
    source.start();
  }

  // Toutes les 200 ms, on prépare la boucle suivante si elle approche
  function planificateur() {
    while (prochaineBoucle < ctx.currentTime + 1) {
      programmerBoucle(prochaineBoucle);
      prochaineBoucle += DUREE_BOUCLE;
    }
  }

  function demarrer() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();

    // Chaîne de sortie : filtre doux (son « vieux piano ») puis volume
    const chaleur = ctx.createBiquadFilter();
    chaleur.type = "lowpass";
    chaleur.frequency.value = 3200;
    sortie = ctx.createGain();
    sortie.gain.value = actif ? VOLUME : 0;
    sortie.connect(chaleur).connect(ctx.destination);

    if (CREPITEMENT) lancerCrepitement();
    prochaineBoucle = ctx.currentTime + 0.1;
    planificateur();
    minuterie = setInterval(planificateur, 200);
  }

  // ----- Bouton son -----
  const bouton = document.getElementById("bouton-musique");

  function majBouton() {
    if (!bouton) return;
        bouton.classList.toggle("coupe", !actif);
    bouton.setAttribute("aria-label", actif ? "Couper la musique" : "Remettre la musique");
    bouton.setAttribute("aria-pressed", String(!actif));
  }

  function basculer() {
    actif = !actif;
    try { localStorage.setItem("romcom-son", actif ? "oui" : "non"); } catch (e) {}
    if (ctx) {
      sortie.gain.cancelScheduledValues(ctx.currentTime);
      sortie.gain.setTargetAtTime(actif ? VOLUME : 0, ctx.currentTime, 0.08);
    } else if (actif) {
      demarrer();
    }
    majBouton();
  }

  if (bouton) {
    bouton.addEventListener("click", (e) => {
      e.stopPropagation();
      bouton.blur(); // sinon la barre espace (saut) re-cliquerait le bouton
      // Premier clic avec le son actif : on lance simplement la musique
      if (!ctx && actif) return demarrer();
      basculer();
    });
  }
  majBouton();

  // Les navigateurs n'autorisent le son qu'après une action du joueur :
  // la musique démarre au premier clic, toucher ou appui sur une touche.
  ["pointerdown", "keydown"].forEach((evt) =>
    document.addEventListener(evt, (e) => {
      if (e.target === bouton) return;
      demarrer();
      if (ctx && ctx.state === "suspended") ctx.resume();
    }, { passive: true })
  );

  // On met en pause quand l'onglet est caché
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
})();
