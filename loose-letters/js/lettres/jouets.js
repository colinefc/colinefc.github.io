/**
 * Les jouets de Loose Letters, en plus du glisser / maintenir / lâcher :
 *  - Gravité   : les lettres tombent et s'empilent (sur téléphone, elles suivent l'inclinaison) ;
 *  - Secousse  : bouton, touche S, ou secouer le téléphone ;
 *  - Pause     : fige la scène (pour une capture) ;
 *  - Son       : chocs et explosions synthétisés (js/lettres/son.js) ;
 *  - Image     : télécharge la composition en PNG ;
 *  - Surprise  : mot, police et couleurs au hasard ;
 *  - Pinceau   : glisser dans le vide peint des particules et souffle sur les lettres ;
 *  - Double-clic dans le vide : onde de choc à cet endroit.
 * Raccourcis clavier : G, S, F, M, P, X (hors des champs du formulaire). Flèches : sens de la gravité.
 */
import { pauseLoop } from "../scene/loop.js";
import { POLICES } from "./trace.js";
import { paletteAuHasard } from "./palettes.js";

const MOTS = ["BOING", "SPLASH", "WOBBLE", "FIZZ", "ZIGZAG", "BLOOP", "WHAM", "OUPS", "YAY", "JAZZ", "POP ART", "HELLO YOU", "WOW", "KABOOM", "TYPE IS FUN"];
const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

export function createJouets({ physics, life, decor, svg, sceneEl, decorCanvas, son, texte, form, statut, couleursLettres }) {
  const bouton = (id) => document.getElementById(id);
  const dire = (msg) => { statut.textContent = msg; };
  const presse = (btn, on) => btn.setAttribute("aria-pressed", String(on));

  // ---------- Gravité ----------
  const btnGravite = bouton("j-gravite");
  let gravite = false;
  let sens = { x: 0, y: 1 };
  let inclinaison = false;   // vrai dès qu'un téléphone envoie son orientation

  function majGravite() {
    physics.setLoose(gravite);
    physics.setGravity(gravite ? sens.x : 0, gravite ? sens.y : 0);
    presse(btnGravite, gravite);
  }
  async function basculerGravite() {
    gravite = !gravite;
    // iOS demande la permission d'accéder aux capteurs, et seulement pendant un clic
    if (gravite && typeof DeviceOrientationEvent?.requestPermission === "function") {
      try { await DeviceOrientationEvent.requestPermission(); await DeviceMotionEvent.requestPermission?.(); } catch {}
    }
    majGravite();
    dire(gravite ? "Gravity on" + (inclinaison ? ": tilt your phone" : ": arrow keys change its direction") : "Gravity off");
  }
  btnGravite.addEventListener("click", basculerGravite);

  addEventListener("deviceorientation", (e) => {
    if (e.gamma == null || !gravite) return;
    inclinaison = true;
    const borne = (v) => Math.max(-1, Math.min(1, v / 45));
    sens = { x: borne(e.gamma), y: borne(e.beta) };
    physics.setGravity(sens.x, sens.y);
  });

  // ---------- Secousse ----------
  function secouer() {
    physics.shake(14);
    for (const id of life.mains) life.excite(id, 0.4);
    son.boum();
  }
  bouton("j-secouer").addEventListener("click", secouer);

  // Secouer le téléphone : forte variation d'accélération, au plus une fois toutes les 0,7 s
  let derniere = null, derniereSecousse = 0;
  addEventListener("devicemotion", (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    if (derniere) {
      const delta = Math.abs(a.x - derniere.x) + Math.abs(a.y - derniere.y) + Math.abs(a.z - derniere.z);
      const now = performance.now();
      if (delta > 30 && now - derniereSecousse > 700) { derniereSecousse = now; secouer(); }
    }
    derniere = { x: a.x, y: a.y, z: a.z };
  });

  // ---------- Pause ----------
  const btnPause = bouton("j-pause");
  let figee = false;
  function basculerPause() {
    figee = !figee;
    pauseLoop(figee);
    presse(btnPause, figee);
    dire(figee ? "Frozen" : "");
  }
  btnPause.addEventListener("click", basculerPause);

  // ---------- Son ----------
  const btnSon = bouton("j-son");
  const rang = new Map(couleursLettres.map(([id], i) => [id, i]));   // une note par lettre
  function basculerSon() {
    const on = son.basculer();
    presse(btnSon, on);
    dire(on ? "Sound on" : "Sound off");
  }
  btnSon.addEventListener("click", basculerSon);
  physics.onCollision(({ a, b, intensity }) => {
    if (intensity < 1.5) return;
    const id = rang.has(a) ? a : b;
    son.toc(rang.get(id) ?? 0, intensity);
  });

  // ---------- Image PNG ----------
  // On superpose dans un canvas : le fond, les particules (canvas du décor), puis le SVG des lettres
  // (converti en image) en mode « screen », comme à l'écran.
  async function telecharger() {
    const { width: W, height: H } = sceneEl.getBoundingClientRect();
    const k = 2;   // export en double résolution
    const copie = svg.cloneNode(true);
    copie.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copie.setAttribute("width", W);
    copie.setAttribute("height", H);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copie)], { type: "image/svg+xml" }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = W * k;
      c.height = H * k;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(decorCanvas, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(img, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(239, 235, 225, .62)";
      ctx.font = `500 ${11 * k}px Outfit, sans-serif`;
      ctx.fillText("LOOSE LETTERS — COLINE FERNANDEZ-CURIEL", 20 * k, c.height - 20 * k);
      const lien = document.createElement("a");
      lien.download = `${texte.toLowerCase().replace(/\W+/g, "-")}-loose-letters.png`;
      lien.href = c.toDataURL("image/png");
      lien.click();
      dire("Image saved");
    } catch {
      dire("This browser can't export the image");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  bouton("j-image").addEventListener("click", telecharger);

  // ---------- Surprise ----------
  function surprise() {
    form.elements.word.value = hasard(MOTS.filter((m) => m !== texte));
    form.elements.font.value = hasard(Object.keys(POLICES));
    const pal = paletteAuHasard();
    form.querySelectorAll(".l-couleur input").forEach((p, i) => {
      p.value = pal[i];
      p.dispatchEvent(new Event("input"));   // met à jour le champ caché `colors`
    });
    form.requestSubmit();
  }
  bouton("j-surprise").addEventListener("click", surprise);

  // ---------- Pinceau et onde de choc dans le vide ----------
  const toutesCouleurs = couleursLettres.flatMap(([, c]) => c);
  const versScene = (e) => {
    const r = svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const dansLeVide = (e) => !e.target.closest(".shape.letter");
  let pinceau = null;

  svg.addEventListener("pointerdown", (e) => {
    if (!dansLeVide(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    pinceau = { id: e.pointerId, ...versScene(e) };
  });
  svg.addEventListener("pointermove", (e) => {
    if (!pinceau || e.pointerId !== pinceau.id) return;
    const p = versScene(e);
    const dx = p.x - pinceau.x, dy = p.y - pinceau.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) return;
    if (!life.reduced) {
      decor.emit(p.x, p.y, { count: Math.min(6, 1 + Math.round(d / 8)), angle: Math.atan2(dy, dx), spread: 1.4, speed: 1.2, colors: toutesCouleurs, squares: 0.5, size: 4, life: 2.2 });
    }
    // Le vent : les lettres proches sont poussées dans le sens du geste
    for (const [id] of couleursLettres) {
      const q = physics.positionOf(id);
      if (!q) continue;
      const portee = 140, dist = Math.hypot(q.x - p.x, q.y - p.y);
      if (dist < portee) physics.push(id, (dx / d) * 1.2 * (1 - dist / portee), (dy / d) * 1.2 * (1 - dist / portee));
    }
    Object.assign(pinceau, p);
  });
  const finPinceau = (e) => { if (pinceau?.id === e.pointerId) pinceau = null; };
  svg.addEventListener("pointerup", finPinceau);
  svg.addEventListener("pointercancel", finPinceau);

  svg.addEventListener("dblclick", (e) => {
    if (!dansLeVide(e)) return;
    const p = versScene(e);
    physics.blast(p, 18);
    decor.emit(p.x, p.y, { count: 60, speed: 11, colors: toutesCouleurs, squares: 0.35, size: 4.2, life: 1.8 });
    son.boum();
  });

  // ---------- Raccourcis clavier ----------
  const ACTIONS = { g: basculerGravite, s: secouer, f: basculerPause, m: basculerSon, p: telecharger, x: surprise };
  const FLECHES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, select")) return;   // closest?. : la cible peut être le document lui-même
    const action = ACTIONS[e.key.toLowerCase()];
    if (action) { e.preventDefault(); action(); return; }
    if (gravite && FLECHES[e.key]) {
      e.preventDefault();
      [sens.x, sens.y] = FLECHES[e.key];
      physics.setGravity(sens.x, sens.y);
    }
  });

  return {
    /** Branché sur les gestes de la scène (app.js) */
    explosion: () => son.boum(),
    sursaut: (id) => son.hop(rang.get(id) ?? 0),
  };
}
