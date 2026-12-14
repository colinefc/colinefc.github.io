/**
 * Physique « aérienne » (Matter.js, chargé en script classique → window.Matter).
 *
 * - Les formes ne se heurtent PAS : elles se superposent librement (seuls les bords
 *   de l'écran sont des murs, au rebond amorti).
 * - Chaque forme est retenue par un ressort à un point d'ANCRAGE.
 *   Pour une lettre, l'ancrage va de sa place dans le NOM à sa place dans la SCÈNE
 *   selon le scénario de life.js (trajectoire courbe, départ rapide : le faisceau) ;
 *   le ressort est raide dans le nom (lettres bien rangées) et mou dans la scène.
 * - Un ressort de rotation garde les lettres droites dans le nom et les libère ensuite.
 * - Les formes sont reliées par des liens-ressorts (le réseau de shapes.js).
 * - Dans la scène, l'ancrage se promène lentement (plus loin si la forme est énergique).
 *
 * Les lettres ont une boîte rectangulaire pour la physique (le vrai contour sert au
 * dessin et à la déformation). À chaque (re)calcul de la composition, le monde est reconstruit.
 */
import { links } from "./shapes.js";
import { onFrame } from "./loop.js";

const { Engine, Bodies, Body, Composite, Constraint, Events, Vertices } = window.Matter;

const STEP = 1000 / 60;      // pas de simulation fixe (ms)
const MAX_SPEED = 30;        // px/pas : évite qu'une forme traverse un mur
const WALL = 400;            // épaisseur des murs invisibles
const lerp = (a, b, t) => a + (b - a) * t;

const TUNING = {
  frictionAir: 0.028,        // plus haut = ça ralentit plus vite
  restitution: 0.55,         // rebond contre les murs
  linkStiffness: 0.004,      // raideur des liens (0 = mou, 0.05 = rigide)
  linkDamping: 0.06,
  homeStiffness: 0.0006,     // rappel vers l'ancrage dans la scène
  homeStiffnessName: 0.012,  // rappel vers l'ancrage dans le nom (bas = retour lent et souple)
  homeDamping: 0.05,
  drift: 0.045,              // amplitude de la dérive (fraction du plus petit côté)
  spin: 6e-7,                // rotation lente dans la scène
  rotK: 1.4e-5,              // ressort de rotation (lettres du nom)
  rotC: 1.2e-4,
  scaleEase: 0.16,           // vitesse du gonflement au survol
  grabStiffness: 0.1,        // « mollesse » de la prise en main
  grabDamping: 0.16,
};

export function createPhysics(scene, life) {
  let engine = null;
  let world = null;
  let entries = new Map();   // id -> état de la forme (voir makeBody)
  let linkList = [];         // { a, b, c } : c = contrainte, c.baseLength mis à jour à chaque pas
  let time = 0;
  let driftAmp = 0;
  let size = { W: 0, H: 0 };
  const collisionListeners = [];
  // Jouets (js/lettres/jouets.js) : gravité, chocs entre formes, force des ancrages (1 = normal, 0 = libres)
  let gravite = { x: 0, y: 0 };
  let collisions = false;
  let ancre = 1;
  const frameListeners = [];

  function localCentre(outline) {
    if (outline.kind === "circle" || outline.kind === "glyph") return { x: 0, y: 0 };
    if (outline.kind === "poly") return Vertices.centre(outline.verts);
    let a = 0, cx = 0, cy = 0;
    for (const vs of outline.parts) {
      const ar = Vertices.area(vs, false);
      const c = Vertices.centre(vs);
      a += ar; cx += c.x * ar; cy += c.y * ar;
    }
    return { x: cx / a, y: cy / a };
  }

  let letterIndex = 0;

  function makeBody(item) {
    const { outline, id } = item;
    const rot = (item.rot * Math.PI) / 180;
    const com = localCentre(outline);
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const wx = item.x + com.x * cos - com.y * sin;
    const wy = item.y + com.x * sin + com.y * cos;
    const opts = {
      label: id,
      restitution: TUNING.restitution,
      friction: 0,
      frictionAir: TUNING.frictionAir,
      collisionFilter: { group: collisions ? 0 : -1 }, // groupe négatif : les formes ne se heurtent pas entre elles
    };

    let body;
    if (outline.kind === "circle") {
      body = Bodies.circle(wx, wy, outline.r, opts);
    } else if (outline.kind === "glyph") {
      body = Bodies.rectangle(wx, wy, outline.w * 0.8, outline.h * 0.8, opts);
    } else if (outline.kind === "poly") {
      body = Bodies.fromVertices(wx, wy, [outline.verts], opts);
    } else {
      const parts = outline.parts.map((vs) => {
        const c = Vertices.centre(vs);
        return Bodies.fromVertices(wx + c.x - com.x, wy + c.y - com.y, [vs], opts);
      });
      body = Body.create({ ...opts, parts });
    }

    Body.setPosition(body, { x: wx, y: wy });
    Body.setAngle(body, rot);

    const e = {
      id, body, node: item.node,
      base: { x: wx, y: wy }, home: { x: wx, y: wy },
      ox: -com.x, oy: -com.y,
      scale: 1, scaleTarget: 1, vscale: 1,
      ph: [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28],
      name: null, scene: null, sceneScale: 1, bow: 0, homeC: null,
    };
    if (item.scene) {
      e.name = { x: wx, y: wy };
      e.scene = { x: item.scene.x, y: item.scene.y, rot: (item.scene.rot * Math.PI) / 180 };
      e.sceneScale = item.shape.sceneScale ?? 1;
      e.bow = letterIndex++ % 2 ? 1 : -1;
    }
    return e;
  }

  function build({ W, H, items }) {
    if (engine) Engine.clear(engine);
    engine = Engine.create({ gravity: { ...gravite, scale: 0.001 }, positionIterations: 8, velocityIterations: 6 });
    world = engine.world;
    size = { W, H };
    driftAmp = TUNING.drift * Math.min(W, H);
    letterIndex = 0;

    const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, label: "mur", restitution: 0.9 });
    Composite.add(world, [
      wall(W / 2, -WALL / 2, W + WALL * 2, WALL),
      wall(W / 2, H + WALL / 2, W + WALL * 2, WALL),
      wall(-WALL / 2, H / 2, WALL, H + WALL * 2),
      wall(W + WALL / 2, H / 2, WALL, H + WALL * 2),
    ]);

    entries = new Map();
    for (const item of items) {
      const e = makeBody(item);
      entries.set(item.id, e);
      Composite.add(world, e.body);
      e.homeC = Constraint.create({
        pointA: e.home, bodyB: e.body, pointB: { x: 0, y: 0 },
        length: 0, stiffness: e.scene ? TUNING.homeStiffnessName : TUNING.homeStiffness, damping: TUNING.homeDamping,
      });
      Composite.add(world, e.homeC);
    }

    linkList = [];
    for (const [a, b] of links) {
      const ea = entries.get(a), eb = entries.get(b);
      if (!ea || !eb) continue;
      const length = Math.hypot(ea.base.x - eb.base.x, ea.base.y - eb.base.y);
      const c = Constraint.create({ bodyA: ea.body, bodyB: eb.body, length, stiffness: TUNING.linkStiffness, damping: TUNING.linkDamping });
      c.baseLength = length;
      Composite.add(world, c);
      linkList.push({ a, b, c });
    }

    Events.on(engine, "collisionStart", (ev) => {
      for (const pair of ev.pairs) {
        const a = pair.bodyA.parent;
        const b = pair.bodyB.parent;
        const intensity = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
        collisionListeners.forEach((cb) => cb({ a: a.label, b: b.label, intensity }));
      }
    });

    sync();
  }

  function sync() {
    for (const e of entries.values()) {
      e.scale += (e.scaleTarget - e.scale) * TUNING.scaleEase;
      // échelle visuelle : gonflement × échelle propre à la scène (pour les lettres)
      const t = e.scene ? life.phaseOf(e.id) : 0;
      e.vscale = e.scale * (1 + (e.sceneScale - 1) * t);
      const { x, y } = e.body.position;
      const deg = (e.body.angle * 180) / Math.PI;
      e.node.setAttribute(
        "transform",
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(2)}) scale(${e.vscale.toFixed(3)}) translate(${e.ox.toFixed(2)} ${e.oy.toFixed(2)})`
      );
    }
    frameListeners.forEach((cb) => cb());
  }

  // --- Pas fixe + accumulateur, branché sur la boucle commune ---
  let acc = 0;
  onFrame((dt) => {
    if (!engine) return;
    acc += dt;
    while (acc >= STEP) {
      time += STEP * life.tempo;
      const t = time / 1000;

      for (const e of entries.values()) {
        const en = life.energy(e.id);
        const { body, ph } = e;
        const p = e.scene ? life.phaseOf(e.id) : 1;   // 0 = dans le nom, 1 = dans la scène

        if (e.scene) {
          // Ancrage : du nom vers la scène, en arc (chaque lettre s'écarte d'un côté différent)
          const dx = e.scene.x - e.name.x, dy = e.scene.y - e.name.y;
          const dist = Math.hypot(dx, dy) || 1;
          const bow = Math.sin(Math.PI * p) * 0.16 * dist * e.bow;
          e.base.x = e.name.x + dx * p + (-dy / dist) * bow;
          e.base.y = e.name.y + dy * p + (dx / dist) * bow;
          e.homeC.stiffness = lerp(TUNING.homeStiffnessName, TUNING.homeStiffness, p) * ancre;

          // Rotation : droite dans le nom, libre ensuite
          let err = body.angle - e.scene.rot * p;
          err = Math.atan2(Math.sin(err), Math.cos(err));
          body.torque -= (err * TUNING.rotK + body.angularVelocity * TUNING.rotC) * body.inertia * (1 - p);
        }

        else e.homeC.stiffness = TUNING.homeStiffness * ancre;

        // Dérive lente : discrète dans le nom, ample dans la scène
        const amp = driftAmp * (0.15 + 0.85 * p) * (1 + 1.6 * en);
        e.home.x = e.base.x + Math.sin(t * 0.37 + ph[0]) * amp;
        e.home.y = e.base.y + Math.cos(t * 0.29 + ph[1]) * amp;
        body.torque += Math.sin(t * 0.23 + ph[2]) * TUNING.spin * body.inertia * (1 + 4 * en) * p;
      }

      // Les liens s'adaptent à la distance entre les ancrages
      for (const l of linkList) {
        const A = entries.get(l.a).base, B = entries.get(l.b).base;
        l.c.baseLength = Math.hypot(A.x - B.x, A.y - B.y);
      }

      Engine.update(engine, STEP);
      for (const { body } of entries.values()) {
        const v = body.velocity;
        const sp = Math.hypot(v.x, v.y);
        if (sp > MAX_SPEED) Body.setVelocity(body, { x: (v.x / sp) * MAX_SPEED, y: (v.y / sp) * MAX_SPEED });
      }
      acc -= STEP;
    }
    sync();
  });

  scene.onLayout(build);

  return {
    bodyFor: (id) => entries.get(id)?.body ?? null,
    /** État de la forme (corps, échelle visuelle vscale, décalage ox/oy) pour les calculs de repère local. */
    frameOf: (id) => entries.get(id) ?? null,
    positionOf: (id) => entries.get(id)?.body.position ?? null,
    speedOf: (id) => entries.get(id)?.body.speed ?? 0,
    velocityOf: (id) => entries.get(id)?.body.velocity ?? { x: 0, y: 0 },
    radiusOf: (id) => Math.sqrt((entries.get(id)?.body.area ?? 0) / Math.PI),
    linkConstraint: (a, b) => linkList.find((l) => l.a === a && l.b === b)?.c ?? null,
    get size() { return size; },

    setScale(id, target) {
      const e = entries.get(id);
      if (e) e.scaleTarget = target;
    },

    /** Onde de choc : repousse les autres formes à partir de la forme `id`. */
    burst(id, strength) {
      const src = entries.get(id)?.body.position;
      if (src) this.blast(src, strength, id);
    },

    /** Onde de choc à partir d'un point (double-clic dans le vide, par exemple). */
    blast(src, strength, sauf = null) {
      const reach = 0.8 * Math.min(size.W, size.H);
      for (const [oid, e] of entries) {
        if (oid === sauf) continue;
        const dx = e.body.position.x - src.x, dy = e.body.position.y - src.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = (strength * Math.exp(-d / reach)) / d;
        Body.setVelocity(e.body, { x: e.body.velocity.x + dx * k, y: e.body.velocity.y + dy * k });
        Body.setAngularVelocity(e.body, e.body.angularVelocity + (Math.random() - 0.5) * 0.006 * strength);
      }
    },

    /** Pousse une forme (vitesse ajoutée, en px par pas) : le vent du pinceau. */
    push(id, vx, vy) {
      const b = entries.get(id)?.body;
      if (b) Body.setVelocity(b, { x: b.velocity.x + vx, y: b.velocity.y + vy });
    },

    /** Secousse : chaque forme part dans une direction au hasard. */
    shake(strength) {
      for (const { body } of entries.values()) {
        const a = Math.random() * Math.PI * 2, v = strength * (0.5 + Math.random());
        Body.setVelocity(body, { x: body.velocity.x + Math.cos(a) * v, y: body.velocity.y + Math.sin(a) * v });
        Body.setAngularVelocity(body, body.angularVelocity + (Math.random() - 0.5) * 0.02 * strength);
      }
    },

    /** Gravité (x, y entre -1 et 1). Avec une gravité, les ancrages lâchent et les formes se heurtent. */
    setGravity(x, y) {
      gravite = { x, y };
      if (engine) { engine.gravity.x = x; engine.gravity.y = y; }
    },
    setLoose(libre) {
      ancre = libre ? 0 : 1;
      collisions = libre;
      for (const { body } of entries.values()) {
        for (const part of body.parts) part.collisionFilter.group = libre ? 0 : -1;
      }
    },

    grab(body, pt) {
      const dx = pt.x - body.position.x;
      const dy = pt.y - body.position.y;
      const c = Math.cos(-body.angle), s = Math.sin(-body.angle);
      const constraint = Constraint.create({
        pointA: { x: pt.x, y: pt.y },
        bodyB: body,
        pointB: { x: dx * c - dy * s, y: dx * s + dy * c },
        stiffness: TUNING.grabStiffness,
        damping: TUNING.grabDamping,
        length: 0,
      });
      Composite.add(world, constraint);
      return constraint;
    },
    moveGrab(constraint, pt) {
      constraint.pointA.x = pt.x;
      constraint.pointA.y = pt.y;
    },
    release(constraint) {
      Composite.remove(world, constraint);
    },

    onFrame: (cb) => frameListeners.push(cb),
    onCollision: (cb) => collisionListeners.push(cb),
    TUNING,
  };
}
