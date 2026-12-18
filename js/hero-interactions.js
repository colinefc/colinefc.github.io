/**
 * Hero : gouttes au clic sur le dessin (la parallaxe et la pause sont dans hero-dessin.js).
 * Un clic sur n'importe quelle partie dessinée projette des gouttes de la couleur touchée ;
 * elles tombent avec la gravité et fusionnent comme un liquide (filtre SVG #gluant, index.html).
 * Le clic est testé sur la forme exacte : on lit la transparence du dessin (alpha hit-testing).
 * Clavier : un bouton, visible au focus. « Réduire les animations » : rien n'est lancé.
 */
(() => {
  const hero = document.querySelector(".hero");
  const media = document.querySelector(".hero__media");
  const dessin = document.querySelector(".hero__dessin");
  if (!hero || !media || !dessin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const TOILE = { l: 2000, h: 1499 };                          // taille de la toile Procreate
  const COULEURS_SECOURS = ["#c77df2", "#f27ac6", "#a57bf5", "#ff74a6"];
  const calques = [...dessin.querySelectorAll("img")];         // dans l'ordre du HTML : du fond vers l'avant

  function versToile(x, y) {          // point de l'écran → point de la toile
    const r = dessin.getBoundingClientRect();
    return { x: ((x - r.left) / r.width) * TOILE.l, y: ((y - r.top) / r.height) * TOILE.h };
  }
  function versEffets(p) {            // point de la toile → coordonnées dans .hero__media
    const r = dessin.getBoundingClientRect(), m = media.getBoundingClientRect();
    return { x: r.left - m.left + (p.x / TOILE.l) * r.width, y: r.top - m.top + (p.y / TOILE.h) * r.height };
  }

  /* ---------- Le dessin complet, aplati une fois en petit (500 × 375) ----------
     Sert à savoir si on a cliqué sur le dessin et de quelle couleur faire les gouttes.
     Impossible si la page est ouverte en double-cliquant (file://) : le navigateur interdit
     de lire les pixels. Tout le cadre du dessin devient alors cliquable, avec des couleurs de secours. */
  const CARTE = { l: 500, h: 375 };
  let pixels = null;
  Promise.all(calques.map((img) => img.decode().catch(() => {}))).then(() => {
    try {
      const c = document.createElement("canvas");
      c.width = CARTE.l; c.height = CARTE.h;
      const g = c.getContext("2d", { willReadFrequently: true });
      calques.forEach((img) => g.drawImage(img, 0, 0, CARTE.l, CARTE.h));
      pixels = g.getImageData(0, 0, CARTE.l, CARTE.h).data;
    } catch { pixels = null; }
  });

  function couleur(p) {               // couleur du dessin au point p de la toile, ou null si vide
    if (p.x < 0 || p.y < 0 || p.x >= TOILE.l || p.y >= TOILE.h) return null;
    if (!pixels) return COULEURS_SECOURS[Math.floor(Math.random() * COULEURS_SECOURS.length)];
    const i = (Math.floor((p.y / TOILE.h) * CARTE.h) * CARTE.l + Math.floor((p.x / TOILE.l) * CARTE.l)) * 4;
    return pixels[i + 3] > 60 ? `rgb(${pixels[i]} ${pixels[i + 1]} ${pixels[i + 2]})` : null;
  }

  /* ---------- Calque d'effets : un <canvas> par-dessus le dessin ---------- */
  const canvas = document.createElement("canvas");
  canvas.className = "hero__fx hero__fx--gouttes";
  canvas.setAttribute("aria-hidden", "true");
  media.append(canvas);
  const ctx = canvas.getContext("2d");
  let dpr = 1, W = 0, H = 0;
  new ResizeObserver(() => {
    dpr = 1;   // gouttes floues puis fusionnées : une résolution simple suffit (4 fois moins de pixels sur écran Retina)
    W = media.clientWidth; H = media.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
  }).observe(media);

  /* ---------- Gouttes (système de particules) ---------- */
  let gouttes = [], raf = 0, avant = 0;
  const echelle = () => dessin.offsetWidth / 1200;    // les gouttes suivent la taille du dessin

  function eclabousser(p) {
    const o = versEffets(p), k = echelle();
    // Couleurs prises autour du clic : les gouttes ont la couleur de ce qu'on a touché
    const couleurs = [];
    for (let n = 0; n < 16; n++) {
      const c = couleur({ x: p.x + (Math.random() - 0.5) * 180, y: p.y + (Math.random() - 0.5) * 180 });
      if (c) couleurs.push(c);
    }
    if (!couleurs.length) couleurs.push(...COULEURS_SECOURS);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, v = (2 + Math.random() * 9) * k;
      gouttes.push({
        x: o.x, y: o.y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4 * k,   // un peu vers le haut : ça gicle
        r: (5 + Math.random() * 12) * k,
        vie: 1, usure: 0.011 + Math.random() * 0.013,
        c: couleurs[i % couleurs.length],
      });
    }
    canvas.classList.add("est-actif");
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(2, (avant ? t - avant : 16.7) / 16.7);   // 1 = une image à 60 i/s
    avant = t;
    const k = echelle();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const g of gouttes) {
      g.vy += 0.3 * k * dt;               // gravité
      g.vx *= 0.985;                      // frottement de l'air
      g.x += g.vx * dt; g.y += g.vy * dt;
      g.vie -= g.usure * dt;
      const r = g.r * Math.max(0, g.vie);
      const etirement = 1 + Math.min(1.4, Math.hypot(g.vx, g.vy) / (8 * k));   // plus c'est rapide, plus c'est allongé
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(Math.atan2(g.vy, g.vx));
      ctx.fillStyle = g.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * etirement, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    gouttes = gouttes.filter((g) => g.vie > 0 && g.y < H + 60);
    if (gouttes.length) raf = requestAnimationFrame(frame);
    else { avant = 0; canvas.classList.remove("est-actif"); }   // plus de gouttes : on coupe le filtre
  }

  /* ---------- Déclenchement : clic / doigt, et clavier ---------- */
  hero.addEventListener("click", (e) => {
    if (e.target.closest("a, button") || hero.hasAttribute("data-pause")) return;   // la nav et les boutons gardent leur rôle
    const p = versToile(e.clientX, e.clientY);
    if (couleur(p)) eclabousser(p);
  });

  // Survol : curseur « main » sur le dessin, sinon personne ne devine l'interaction
  // Testé au plus une fois par image (requestAnimationFrame) : getBoundingClientRect à chaque
  // mouvement de souris forçait le navigateur à recalculer la page en plein milieu de l'animation.
  let survol = null;
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const deja = survol;
    survol = e;
    if (deja) return;
    requestAnimationFrame(() => {
      const ev = survol;
      survol = null;
      const surDessin = !ev.target.closest("a, button") && !!couleur(versToile(ev.clientX, ev.clientY));
      hero.toggleAttribute("data-cliquable", surDessin);
    });
  });

  const actions = hero.querySelector(".hero__actions");
  if (actions) {
    actions.hidden = false;
    actions.addEventListener("click", (e) => {
      if (e.target.closest("[data-fx]") && !hero.hasAttribute("data-pause")) eclabousser({ x: 1300, y: 430 });   // masse de cheveux à droite
    });
  }
})();
