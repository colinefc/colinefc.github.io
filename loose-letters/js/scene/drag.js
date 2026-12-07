/**
 * Saisie, déplacement et lancer des formes (souris, doigt, stylet : Pointer Events).
 *
 * Trois gestes bien distincts :
 *  - un clic BREF sans mouvement (< 6 px, < 400 ms) ACTIVE la forme (ouvre le projet) ;
 *  - un GLISSER la déplace et la lance au relâchement ;
 *  - un APPUI LONG (immobile ~0,35 s) la réveille : elle s'anime, se déforme, projette,
 *    et le relâchement déclenche une onde de choc. Ce n'est pas une activation.
 * Clavier : Entrée ou Espace sur une forme focalisée l'active.
 */
const MOVE_TOLERANCE = 6;   // px
const TAP_MAX_MS = 400;
const HOLD_MS = 350;

export function createDrag(svg, physics, { onActivate, onGrab, onRelease, onHoldStart } = {}) {
  let drag = null;

  const toScene = (e) => {
    const r = svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  svg.addEventListener("contextmenu", (e) => e.preventDefault());

  svg.addEventListener("pointerdown", (e) => {
    if (drag) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const g = e.target.closest(".shape");
    if (!g || g.classList.contains("decor")) return;
    const body = physics.bodyFor(g.dataset.id);
    if (!body) return;

    e.preventDefault();
    svg.setPointerCapture(e.pointerId);

    const p = toScene(e);
    drag = {
      id: g.dataset.id,
      pointerId: e.pointerId,
      constraint: physics.grab(body, p),
      start: p,
      t0: performance.now(),
      moved: false,
      held: false,
      timer: 0,
    };
    drag.timer = setTimeout(() => {
      if (drag && !drag.moved) {
        drag.held = true;
        onHoldStart?.(drag.id);
      }
    }, HOLD_MS);

    svg.classList.add("is-dragging");
    onGrab?.(drag.id);
  });

  svg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const p = toScene(e);
    physics.moveGrab(drag.constraint, p);
    if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > MOVE_TOLERANCE) drag.moved = true;
  });

  function end(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { id, constraint, moved, held, t0, timer } = drag;
    clearTimeout(timer);
    const speed = physics.speedOf(id);
    drag = null;
    physics.release(constraint);
    svg.classList.remove("is-dragging");
    onRelease?.(id, e, { held, speed });

    const isTap = e.type === "pointerup" && !moved && !held && performance.now() - t0 < TAP_MAX_MS;
    if (isTap) onActivate?.(id);
  }
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);

  svg.addEventListener("keydown", (e) => {
    if (e.code !== "Enter" && e.code !== "Space") return;
    const g = e.target.closest?.(".shape");
    if (!g || g.classList.contains("decor")) return;
    e.preventDefault();
    onActivate?.(g.dataset.id);
  });
}
