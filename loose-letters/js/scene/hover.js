/**
 * États de survol / de prise en main :
 *  - la forme survolée change de couleur et prend sa texture granuleuse, et gonfle un peu ;
 *  - ses voisines (liées) réagissent plus doucement, et les liens s'éclairent ;
 *  - une forme saisie passe au premier plan.
 * Fonctionne à la souris, au doigt (pendant la prise) et au clavier (focus).
 */
export function createHover(scene, physics, links, life) {
  const { svg, nodes } = scene;
  let overId = null;
  let grabId = null;
  let shown = null;

  function clear(id) {
    if (!id) return;
    nodes.get(id)?.classList.remove("is-hover");
    physics.setScale(id, 1);
    links.setActive(id, false);
    for (const n of links.neighbors(id)) {
      nodes.get(n)?.classList.remove("is-linked");
      physics.setScale(n, 1);
    }
  }

  function apply() {
    const id = grabId ?? overId;
    life.setHover(overId);
    life.setGrab(grabId);
    clear(shown);
    shown = id;
    if (!id) return;
    nodes.get(id).classList.add("is-hover");
    physics.setScale(id, grabId ? 1.12 : 1.03);
    links.setActive(id, true);
    for (const n of links.neighbors(id)) {
      nodes.get(n).classList.add("is-linked");
      physics.setScale(n, 1.02);
    }
  }

  const idUnder = (el) => el?.closest?.(".shape")?.dataset.id ?? null;

  svg.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    overId = idUnder(e.target);
    apply();
  });
  svg.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    overId = null;
    apply();
  });
  svg.addEventListener("focusin", (e) => {
    if (e.target.matches?.(":focus-visible")) { overId = idUnder(e.target); apply(); }
  });
  svg.addEventListener("focusout", () => { overId = null; apply(); });

  return {
    grab(id) {
      grabId = id;
      svg.appendChild(nodes.get(id)); // au premier plan
      apply();
    },
    release(e) {
      grabId = null;
      overId = e?.pointerType === "mouse" ? idUnder(document.elementFromPoint(e.clientX, e.clientY)) : null;
      apply();
    },
  };
}
