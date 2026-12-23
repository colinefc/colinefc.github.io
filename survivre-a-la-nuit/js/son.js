/* SONS — fabriqués en direct avec Web Audio : aucun fichier à télécharger.
   Deux ingrédients : des notes qui glissent (oscillateurs) et du souffle filtré (bruit). */

export function creerSons(ac, destination) {
  const bruitBlanc = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = bruitBlanc.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  /* Volume qui monte vite puis s'éteint ; cote place le son à gauche (-1) ou à droite (1) */
  function sortieDe(volume, debut, duree, attaque, cote) {
    const g = ac.createGain(), p = ac.createStereoPanner();
    g.gain.setValueAtTime(.0001, debut);
    g.gain.exponentialRampToValueAtTime(volume, debut + attaque);
    g.gain.exponentialRampToValueAtTime(.0001, debut + duree);
    p.pan.value = cote * .7;
    g.connect(p); p.connect(destination);
    return g;
  }
  function note(f1, f2, duree, { type = 'sine', volume = .2, retard = 0, attaque = .008, cote = 0 } = {}) {
    const t = ac.currentTime + retard, o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + duree);
    o.connect(sortieDe(volume, t, duree, attaque, cote)); o.start(t); o.stop(t + duree);
  }
  function souffle(f1, f2, duree, { volume = .2, retard = 0, attaque = .008, cote = 0, finesse = 1, filtre = 'bandpass' } = {}) {
    const t = ac.currentTime + retard, s = ac.createBufferSource(), l = ac.createBiquadFilter();
    s.buffer = bruitBlanc; s.loop = true;
    l.type = filtre; l.Q.value = finesse;
    l.frequency.setValueAtTime(f1, t); l.frequency.exponentialRampToValueAtTime(f2, t + duree);
    /* Plus le filtre est étroit, moins il laisse passer d'énergie : on compense */
    s.connect(l); l.connect(sortieDe(volume * 2.4 * Math.sqrt(finesse), t, duree, attaque, cote));
    s.start(t, Math.random()); s.stop(t + duree);
  }
  /* Son continu : on ne fait ensuite que monter ou baisser son volume */
  function continu(source, volume, lissage = .06) {
    const g = ac.createGain(); g.gain.value = 0;
    source.connect(g); g.connect(destination);
    let actif = false;
    return oui => { if (oui !== actif) { actif = oui; g.gain.setTargetAtTime(oui ? volume : 0, ac.currentTime, lissage); } };
  }
  function boucleDeBruit(frequence, finesse) {
    const s = ac.createBufferSource(), l = ac.createBiquadFilter();
    s.buffer = bruitBlanc; s.loop = true; l.type = 'bandpass'; l.frequency.value = frequence; l.Q.value = finesse;
    s.connect(l); s.start();
    return l;
  }
  function lent(cible, vitesse, amplitude) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = vitesse; g.gain.value = amplitude;
    o.connect(g); g.connect(cible); o.start();
  }

  /* Ambiance : bourdon grave du prototype, plus un vent qui respire */
  [46, 48.5].forEach(f => {
    const o = ac.createOscillator(), l = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 180;
    o.connect(l); o.start(); continu(l, .035, 1)(true);
  });
  const vent = boucleDeBruit(320, 2.5);
  lent(vent.frequency, .11, 140); lent(vent.frequency, .27, 60);
  continu(vent, .05, 2)(true);

  /* Crayon qui gratte le papier : un bruit aigu haché 9 fois par seconde */
  const crayon = boucleDeBruit(2600, 1.4), hachure = ac.createGain();
  hachure.gain.value = .55; crayon.connect(hachure); lent(hachure.gain, 9, .45); lent(crayon.frequency, 4.5, 700);
  const flamme = ac.createOscillator();
  flamme.type = 'triangle'; flamme.frequency.value = 164; lent(flamme.frequency, 5, 4); flamme.start();

  /* Terre qu'on creuse : un grondement haché */
  const roulement = boucleDeBruit(150, 1.2), terre = ac.createGain();
  terre.gain.value = .6; roulement.connect(terre); lent(terre.gain, 13, .4); lent(roulement.frequency, 3.1, 60);

  const tornade = boucleDeBruit(620, 1.6); lent(tornade.frequency, 7, 180);

  const craquement = (n, cote, volume) => {                    // bois sec : petits clics de plus en plus serrés
    for (let i = 0; i < n; i++) souffle(500 + i * 130, 260, .05, { volume, retard: .62 * Math.sqrt(i / n), cote, finesse: 7, attaque: .002 });
  };
  const dents = (n, volume = .22) => {
    for (let i = 0; i < n; i++) souffle(1500 + Math.random() * 500, 900, .035, { volume, retard: i * .075, finesse: 9, attaque: .001 });
  };

  return {
    gratter: continu(hachure, .16), fouiller: continu(terre, .5, .08), aspirer: continu(tornade, .9, .12), lanterne: continu(flamme, .035, .1),
    annonce: cote => { craquement(9, cote, .6); note(120, 330, .8, { type: 'triangle', volume: .13, attaque: .3, cote }); },
    frappe: cote => { souffle(1800, 200, .16, { volume: .25, cote }); note(95, 30, .45, { volume: .55, retard: .12, cote }); souffle(320, 90, .3, { volume: .45, retard: .12, cote, filtre: 'lowpass' }); },
    touche: () => { note(80, 26, .9, { type: 'square', volume: .16 }); souffle(900, 110, .5, { volume: .4 }); },
    defaite: () => { souffle(1200, 4200, .22, { volume: .3, finesse: .8 }); [0, 9, 23].forEach(e => note(760 + e, 240 + e, .5, { type: 'sawtooth', volume: .05, retard: .06, attaque: .04 })); },
    ouverture: () => { note(620, 930, .22, { volume: .09, attaque: .04 }); note(930, 1240, .3, { volume: .05, retard: .08, attaque: .04 }); },
    descente: () => { souffle(300, 1500, 1.2, { volume: .16, finesse: 5, attaque: .8 }); dents(5, .12); },
    dents: () => dents(6),
    pas: () => { souffle(700, 260, .12, { volume: .28, attaque: .02 }); note(85, 50, .1, { volume: .18 }); },
    morsure: () => { [0, 11, 27].forEach(e => note(180 + e, 620 + e * 4, .85, { type: 'sawtooth', volume: .07, attaque: .6 })); souffle(300, 2600, .85, { volume: .3, attaque: .7 }); note(75, 24, 1.1, { volume: .6, retard: .85 }); souffle(2200, 300, .12, { volume: .5, retard: .85, attaque: .002 }); },
    mort: () => { note(1900, 700, .12, { type: 'triangle', volume: .2 }); [0, 14].forEach(e => note(520 + e, 70, .9, { type: 'sawtooth', volume: .06, retard: .05, attaque: .05 })); note(90, 25, .7, { volume: .6, retard: .62 }); souffle(400, 80, .5, { volume: .5, retard: .62, filtre: 'lowpass' }); craquement(7, 0, .3); },
    jaillir: x => { souffle(260, 700, .5, { volume: .4, cote: x * .6, filtre: 'lowpass' }); note(70, 45, .6, { volume: .3 }); craquement(5, x * .6, .25); },
    plonger: () => { souffle(900, 140, .45, { volume: .35 }); note(110, 40, .5, { volume: .35 }); },
    renifler: () => { [0, .3, .52].forEach(t => souffle(900, 1900, .2, { volume: .16, retard: t, finesse: 3, attaque: .12 })); },
    hurler: () => { [0, 7, 19].forEach(e => note(150 + e, 95 + e, 1.1, { type: 'sawtooth', volume: .08, attaque: .12 })); souffle(500, 1300, .9, { volume: .22, finesse: 2, attaque: .15 }); },
    mourirTaupe: () => { [0, 9, 21].forEach(e => note(330 + e, 48, 2.2, { type: 'sawtooth', volume: .07, attaque: .06 })); souffle(1400, 160, 2.2, { volume: .28, finesse: 2, attaque: .1 }); note(80, 24, .9, { volume: .5, retard: 1.9 }); },
    arbres: () => { craquement(12, -.8, .5); [.5, 1.1, 1.6].forEach((t, i) => { souffle(420, 160, .5, { volume: .3, retard: t, cote: i - 1, finesse: 4 }); note(60, 38, .5, { volume: .35, retard: t }); }); note(48, 72, 2.6, { type: 'sawtooth', volume: .06, attaque: 1.4 }); },
    inspirer: duree => souffle(240, 1300, duree, { volume: .3, finesse: 2, attaque: duree * .85 }),
    avaler: () => { souffle(1200, 120, 1.4, { volume: .4, attaque: .5 }); note(110, 28, 1.6, { volume: .5, attaque: .4 }); },
    /* L'aube : un accord doux, premières notes « justes » du jeu, puis deux oiseaux */
    aube: () => {
      [220, 277.2, 329.6, 440].forEach((f, i) => note(f, f, 5.5, { volume: .09, retard: i * .5, attaque: 1.6 }));
      [[2.6, -.7], [2.85, -.7], [3.9, .6], [4.1, .6], [4.3, .6]].forEach(([t, cote]) => note(2300, 2900, .13, { volume: .04, retard: t, attaque: .03, cote }));
    },
    coeur: () => { note(62, 38, .16, { volume: .5 }); note(56, 34, .2, { volume: .36, retard: .24 }); }
  };
}

/* --- Branchement au navigateur : le son ne peut démarrer qu'après un clic --- */
let ac = null, volume = null, actif = true, sons = null;

export function demarrerSon() {
  if (ac) { ac.resume(); return; }
  const Contexte = window.AudioContext || window.webkitAudioContext;
  if (!Contexte) return;
  ac = new Contexte();
  volume = ac.createGain(); volume.gain.value = actif ? 1 : 0;
  const limiteur = ac.createDynamicsCompressor();              // évite la saturation quand plusieurs sons se superposent
  limiteur.threshold.value = -12; limiteur.ratio.value = 12;
  volume.connect(limiteur); limiteur.connect(ac.destination);
  sons = creerSons(ac, volume);
}
export function suspendreSon() { ac?.suspend(); }
export function basculerSon() { actif = !actif; if (volume) volume.gain.value = actif ? 1 : 0; return actif; }
export function sonActif() { return actif; }
/* SONS.frappe(-1) : joue le son s'il est chargé, sinon ne fait rien */
export const SONS = new Proxy({}, { get: (_, nom) => (...options) => sons?.[nom]?.(...options) });
