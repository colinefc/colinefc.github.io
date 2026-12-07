/**
 * Projection : relie l'énergie des formes aux particules et aux ondes de choc.
 *  - une forme maintenue (énergie qui monte) projette des particules autour d'elle ;
 *  - une forme lancée vite laisse une traînée de particules ;
 *  - le relâchement après un appui long déclenche une explosion : particules,
 *    onde de choc qui repousse les autres formes, énergie qui se propage au réseau.
 */
import { shapes } from "./shapes.js";
import { onFrame } from "./loop.js";

export function createEffects({ physics, life, decor }) {
  const colorsOf = new Map(shapes.map((s) => [s.id, s.hover]));
  const acc = new Map();

  onFrame((dt) => {
    // Glisser : plus on secoue la forme vite, plus elle s'énerve
    const g = life.grabbed;
    if (g) life.excite(g, Math.min(0.01, physics.speedOf(g) / 1400));
    if (life.reduced) return;

    // Le mouvement de la souris réveille les lettres qu'elle frôle (plus elle est rapide et proche, plus ça réagit)
    const ptr = life.pointer;
    if (false && ptr.x >= 0 && ptr.speed > 0.12) { // désactivé : les lettres ne réagissent qu'au contact
      for (const id of life.mains) {
        const q = physics.positionOf(id);
        if (!q) continue;
        const reach = physics.radiusOf(id) * 1.6 + 30;
        const d = Math.hypot(ptr.x - q.x, ptr.y - q.y);
        if (d < reach && life.ownEnergy(id) < 0.35) life.excite(id, (1 - d / reach) * Math.min(1, ptr.speed) * (dt / 1000) * 1.8);
      }
    }

    for (const id of life.mains) {
      const p = physics.positionOf(id);
      if (!p) continue;
      const e = life.energy(id);
      const colors = colorsOf.get(id);

      // Projection continue pendant le maintien
      if (life.isHolding(id)) {
        const n = (acc.get(id) ?? 0) + (e * 42 * dt) / 1000;
        const whole = Math.floor(n);
        acc.set(id, n - whole);
        const R = physics.radiusOf(id) * (1 + 0.3 * e);
        for (let i = 0; i < whole; i++) {
          const a = Math.random() * Math.PI * 2;
          decor.emit(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, { count: 1, angle: a, spread: 0.6, speed: 3 + 4 * e, colors, size: 3 });
        }
      }

      // Traînée quand la forme file
      const sp = physics.speedOf(id);
      if (sp > 4) {
        const v = physics.velocityOf(id);
        decor.emit(p.x, p.y, { count: sp > 10 ? 2 : 1, angle: Math.atan2(-v.y, -v.x), spread: 0.9, speed: 1.5, colors, squares: 0.6, size: 3.2, life: 1.1 });
      }
    }
  });

  return {
    /** Appelée au relâchement d'une forme. info = { held, speed }. */
    release(id, info = {}) {
      const p = physics.positionOf(id);
      if (!p) return;
      const colors = colorsOf.get(id);
      if (info.held) {
        decor.emit(p.x, p.y, { count: 52, speed: 10, colors, squares: 0.35, size: 4.2, life: 1.8 });
        physics.burst(id, 16);
        life.excite(id, 0.2);
      } else if (info.speed > 8) {
        decor.emit(p.x, p.y, { count: 14, speed: 6, colors, squares: 0.5, size: 3.4 });
        life.excite(id, Math.min(0.5, info.speed / 40));
      }
    },
  };
}
