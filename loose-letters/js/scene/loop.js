/**
 * Boucle d'animation unique. Les modules s'y abonnent avec onFrame(cb),
 * cb(dt en ms, horodatage). L'ordre d'abonnement = l'ordre d'exécution.
 */
const subs = [];
let prev = 0;
let paused = false;

/** Met la scène en pause (ex. quand le panneau de la page d'accueil la recouvre) : économise le processeur. */
export function pauseLoop(on) {
  paused = on;
  prev = 0;
}

export function onFrame(cb) {
  subs.push(cb);
}

function tick(now) {
  requestAnimationFrame(tick);
  if (paused) return;
  const dt = Math.min(64, prev ? now - prev : 16.7);
  prev = now;
  for (const cb of subs) cb(dt, now);
}
requestAnimationFrame(tick);
