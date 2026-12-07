/**
 * Les liens entre les formes : un trait fin entre deux centres, mis à jour à chaque image,
 * et la vie du ressort correspondant.
 *
 * Plus une forme est énergique, plus ses liens se desserrent et s'allongent
 * (elle « se délie ») ; le trait devient pointillé puis s'estompe. Quand l'énergie
 * retombe, le lien se renoue.
 */
import { links } from "./shapes.js";
import { onFrame } from "./loop.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const smooth01 = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function createLinks(scene, physics, life) {
  const items = links.map(([a, b, style], i) => {
    const el = document.createElementNS(SVG_NS, "line");
    el.setAttribute("class", "link" + (style === "tirets" ? " is-dashed" : ""));
    scene.linkLayer.append(el);
    return { a, b, el, ph: i * 1.7 };
  });

  onFrame(() => {
    const tau = life.tau;
    const reveal = smooth01(0.1, 0.6, life.phase);   // invisibles tant que les lettres forment le nom
    for (const l of items) {
      const pa = physics.positionOf(l.a);
      const pb = physics.positionOf(l.b);
      if (!pa || !pb) continue;

      l.el.setAttribute("x1", pa.x.toFixed(1));
      l.el.setAttribute("y1", pa.y.toFixed(1));
      l.el.setAttribute("x2", pb.x.toFixed(1));
      l.el.setAttribute("y2", pb.y.toFixed(1));

      // Force du lien : 1 = noué, 0 = délié
      const e = Math.max(life.energy(l.a), life.energy(l.b));
      const strength = (1 - smooth01(0.5, 0.95, e)) * reveal;
      l.el.style.setProperty("--s", strength.toFixed(3));
      l.el.classList.toggle("is-loose", strength < 0.7 * reveal);

      const c = physics.linkConstraint(l.a, l.b);
      if (c) {
        c.stiffness = physics.TUNING.linkStiffness * strength;
        c.length = c.baseLength * (1 + 0.1 * Math.sin(tau * 0.5 + l.ph) + 0.55 * e);
      }
    }
  });

  return {
    neighbors: (id) => items.filter((l) => l.a === id || l.b === id).map((l) => (l.a === id ? l.b : l.a)),
    setActive(id, on) {
      for (const l of items) if (l.a === id || l.b === id) l.el.classList.toggle("is-active", on);
    },
  };
}
