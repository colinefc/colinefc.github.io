/**
 * La « vie » de la scène : le scénario du nom, l'énergie de chaque forme et le tempo.
 *
 * SCÉNARIO (les lettres de COLINE) :
 *   nom  →  dispersion  →  scène  →  retour  →  nom …
 *  - nom : les lettres forment COLINE, nettes. Au début elles apparaissent en galets
 *    qui se condensent en lettres.
 *  - dès que la souris (ou le doigt) bouge, les lettres se déforment et partent en
 *    faisceau vers leur place dans la scène (l'une après l'autre, de gauche à droite) ;
 *  - après quelques secondes d'inactivité, elles se reforment en COLINE.
 *
 * ÉNERGIE : chaque forme a une énergie (0 → 1) qui la déforme, la colore, la fait
 * projeter. Elle monte au survol, à la prise, au glisser, à l'appui long ; elle se
 * propage aux voisines (liens) ; elle retombe vite dans l'état « nom », lentement
 * dans la scène. Le tempo (vitesse du temps) augmente avec l'activité.
 */
import { shapes, links } from "./shapes.js";
import { onFrame } from "./loop.js";

const mains = shapes.filter((s) => !s.decor).map((s) => s.id);
const mainIndex = new Map(mains.map((id, i) => [id, i]));

const CFG = {
  disperseS: 2.8,    // durée de la dispersion (s)
  returnS: 3.2,      // durée du retour au nom (s)
  stagger: 0.35,     // décalage entre lettres (0 = toutes ensemble)
  disperse: true,    // false = les lettres restent en place (elles réagissent seulement sur place)
  idleMs: 2500,      // inactivité avant le retour au nom (retour total ≈ idleMs + returnS)
  holdS: 1.7,        // durée d'un appui long pour atteindre la déformation maximale
  settleS: 3.5,      // à l'apparition : durée pendant laquelle les galets se condensent en lettres
  minNameMs: 1400,   // le nom reste visible au moins ce temps après l'apparition
  moveThreshold: 18, // « quantité de mouvement » qui déclenche la dispersion (px)
  hoverFloor: 0.12,  // énergie d'une forme survolée (légère)
  grabStart: 0.25,   // énergie d'une forme qu'on vient de saisir ; elle monte ensuite jusqu'à 1 en holdS secondes
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const outE = (x) => 1 - Math.pow(1 - x, 2.6);

export function createLife() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const own = new Map(shapes.map((s) => [s.id, 0]));
  const eff = new Map(shapes.map((s) => [s.id, 0]));
  const holding = new Set();
  const nbrs = new Map(shapes.map((s) => [s.id, []]));
  for (const [a, b] of links) { nbrs.get(a)?.push(b); nbrs.get(b)?.push(a); }

  const pointer = { x: -1, y: -1, speed: 0 };
  let lastPt = null;
  let moveAcc = 0;
  let lastMoveT = 0;
  let hoverId = null;
  let grabId = null;
  let grabT0 = 0;

  let revealed = false;
  let revealedAt = 0;
  let prog = 0;           // avancement global de la dispersion, 0 → 1
  let target = 0;         // 1 = disperser, 0 = revenir au nom
  let tempo = 1;
  let tau = 0;
  let nextPulse = 2500;

  const phaseOf = (id) => {
    const i = mainIndex.get(id);
    if (i === undefined) return 1;
    // Math.max : évite une division par zéro quand le mot n'a qu'une lettre (outil lettres.html)
    return outE(clamp01((prog - (CFG.stagger * i) / Math.max(1, mains.length - 1)) / (1 - CFG.stagger)));
  };
  const meanPhase = () => mains.reduce((s, id) => s + phaseOf(id), 0) / mains.length;

  const touch = () => { lastMoveT = performance.now(); };
  window.addEventListener("pointermove", (e) => {
    let dist = 0;
    if (lastPt) {
      const dt = Math.max(1, e.timeStamp - lastPt.t);
      dist = Math.hypot(e.clientX - lastPt.x, e.clientY - lastPt.y);
      pointer.speed = Math.max(pointer.speed, Math.min(3, dist / dt));
    }
    lastPt = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    moveAcc += dist;
    if (dist > 1.5) touch();
  }, { passive: true });
  window.addEventListener("pointerdown", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; touch(); }, { passive: true });
  window.addEventListener("keydown", touch);

  const nbrMax = (map, id) => Math.max(0, ...nbrs.get(id).map((n) => map.get(n)));

  onFrame((dt, now) => {
    const s = dt / 1000;
    const mp = meanPhase();

    // ---- Scénario ----
    moveAcc *= Math.exp(-s / 0.6);
    if (revealed && !reduced) {
      // La dispersion ne part que sur CONTACT : une lettre saisie et tirée, ou maintenue
      if (CFG.disperse && target === 0 && grabId !== null && (holding.size > 0 || (now - grabT0 > 120 && moveAcc > CFG.moveThreshold))) target = 1;
      // Inactivité : retour au nom
      if (target === 1 && prog >= 0.999 && holding.size === 0 && grabId === null && now - lastMoveT > CFG.idleMs) target = 0;
    }
    const rate = target === 1 ? 1 / CFG.disperseS : -1 / CFG.returnS;
    prog = clamp01(prog + rate * s);

    // ---- Énergie propre ----
    // Retombe lentement après un geste ; plus vite pendant l'apparition (les galets se condensent)
    const decay = now - revealedAt < CFG.settleS * 1000 ? 1.0 : target === 0 && mp > 0.02 ? 1.2 : 2.4 + 1.6 * mp;
    for (const [id, v] of own) {
      let e = holding.has(id) ? Math.min(1, v + s / CFG.holdS) : v * Math.exp(-s / decay);
      if (id === hoverId) e = Math.max(e, Math.min(CFG.hoverFloor, e + s * 1.6));
      // Plus on maintient la forme, plus elle se déforme (progressif, jusqu'à 1 en holdS secondes)
      if (id === grabId) e = Math.max(e, CFG.grabStart + (1 - CFG.grabStart) * clamp01((now - grabT0) / 1000 / CFG.holdS));
      if (e < 0.002) e = 0;
      own.set(id, e);
    }

    // Impulsions spontanées : seulement quand les lettres sont dispersées
    if (!reduced && mp > 0.7) {
      nextPulse -= dt;
      if (nextPulse <= 0) {
        const id = mains[Math.floor(Math.random() * mains.length)];
        own.set(id, Math.min(1, own.get(id) + 0.5));
        nextPulse = 4500 + Math.random() * 5000;
      }
    }

    // ---- Propagation sur deux sauts, puis lissage ----
    const hop1 = new Map();
    for (const id of own.keys()) hop1.set(id, Math.max(own.get(id), 0.6 * nbrMax(own, id)));
    const k = 1 - Math.exp(-s / 0.22);
    let maxE = 0;
    for (const id of own.keys()) {
      const t = Math.max(hop1.get(id), 0.5 * nbrMax(hop1, id));
      const v = eff.get(id) + (t - eff.get(id)) * k;
      eff.set(id, v);
      if (v > maxE) maxE = v;
    }

    // ---- Activité et tempo ----
    pointer.speed *= Math.exp(-s / 0.4);
    const activity = Math.max(Math.min(1, pointer.speed / 1.4), maxE * 0.85);
    const tempoTarget = reduced ? 1 : 1 + 2.2 * activity;
    tempo += (tempoTarget - tempo) * (1 - Math.exp(-s / 0.6));
    tau += s * tempo;
  });

  return {
    reduced,
    mains,
    pointer,
    energy: (id) => eff.get(id) ?? 0,
    ownEnergy: (id) => own.get(id) ?? 0,
    excite: (id, amount) => own.set(id, Math.min(1, (own.get(id) ?? 0) + amount)),
    hold: (id, on) => (on ? holding.add(id) : holding.delete(id)),
    isHolding: (id) => holding.has(id),
    setHover: (id) => { hoverId = id; },
    setGrab: (id) => { if (id !== grabId && id) { grabT0 = performance.now(); moveAcc = 0; } grabId = id; },
    get grabbed() { return grabId; },

    /** 0 = lettre à sa place dans le nom, 1 = lettre dispersée dans la scène. */
    phaseOf,
    get phase() { return meanPhase(); },
    get state() {
      if (!revealed) return "attente";
      if (prog <= 0) return "nom";
      if (target === 1) return prog >= 1 ? "scene" : "dispersion";
      return "retour";
    },

    /** À appeler quand le rideau est ouvert : les lettres apparaissent en galets qui se condensent. */
    start() {
      revealed = true;
      revealedAt = performance.now();
      lastMoveT = revealedAt;
      moveAcc = 0;
      for (const id of mains) { own.set(id, 1); eff.set(id, 1); }
    },

    get tempo() { return tempo; },
    get tau() { return tau; },
  };
}
