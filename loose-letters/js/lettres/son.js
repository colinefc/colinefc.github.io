/**
 * Sons synthétisés avec la Web Audio API : aucun fichier audio à charger.
 * Coupé par défaut ; le contexte audio n'est créé qu'au premier clic sur « Sound »
 * (les navigateurs refusent le son avant un geste de l'utilisateur).
 *
 *  - toc(note)  : petit choc boisé (oscillateur triangle qui s'éteint vite) ;
 *  - boum()     : explosion (bruit blanc filtré + note grave qui descend) ;
 *  - hop()      : sursaut d'une lettre (note qui monte).
 * Chaque lettre a sa note, dans une gamme pentatonique : les chocs sonnent toujours juste.
 */
const GAMME = [0, 2, 4, 7, 9];   // pentatonique majeure (en demi-tons)
const noteVersHz = (n) => 220 * 2 ** ((GAMME[n % 5] + 12 * Math.floor(n / 5)) / 12);

export function createSon() {
  let ctx = null;
  let sortie = null;
  let actif = false;
  let dernierToc = 0;

  function init() {
    if (ctx) return;
    ctx = new AudioContext();
    sortie = ctx.createGain();
    sortie.gain.value = 0.5;
    sortie.connect(ctx.destination);
  }

  /** Une note brève : forme d'onde, fréquence de départ et d'arrivée, volume, durée (s). */
  function note(type, f0, f1, vol, duree) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + duree);
    env.gain.setValueAtTime(vol, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + duree);   // enveloppe : attaque nette, extinction rapide
    osc.connect(env).connect(sortie);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }

  return {
    get actif() { return actif; },
    basculer() {
      init();
      actif = !actif;
      if (actif) ctx.resume();
      return actif;
    },

    toc(n, force = 1) {
      if (!actif) return;
      const now = performance.now();
      if (now - dernierToc < 45) return;   // pas plus d'un choc toutes les 45 ms : évite la bouillie sonore
      dernierToc = now;
      const f = noteVersHz(n);
      note("triangle", f, f * 0.97, Math.min(0.5, 0.08 + force * 0.04), 0.18);
    },

    hop(n = 0) {
      if (!actif) return;
      const f = noteVersHz(n + 5);
      note("sine", f, f * 2, 0.25, 0.16);
    },

    boum() {
      if (!actif) return;
      const t = ctx.currentTime;
      // Bruit blanc, filtré de plus en plus sourd
      const tampon = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const d = tampon.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const bruit = ctx.createBufferSource();
      bruit.buffer = tampon;
      const filtre = ctx.createBiquadFilter();
      filtre.type = "lowpass";
      filtre.frequency.setValueAtTime(3000, t);
      filtre.frequency.exponentialRampToValueAtTime(120, t + 0.5);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.6, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      bruit.connect(filtre).connect(env).connect(sortie);
      bruit.start(t);
      note("sine", 140, 38, 0.8, 0.45);
    },
  };
}
