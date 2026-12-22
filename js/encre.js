/**
 * Effet d'encre (repris de l'ancien portfolio, js/pages/encre.js) :
 * le curseur dessine un trait de feutre en se déplaçant.
 *  - le trait reste à l'écran tant que la souris est immobile ;
 *  - dès qu'elle reprend après une pause, l'ancien trait disparaît et un nouveau commence ;
 *  - plus on va vite, plus le trait est fin (comme un vrai feutre) ; les bords sont irréguliers.
 * Souris et stylet seulement (pas au doigt, pour ne pas gêner le défilement) ;
 * désactivé si l'utilisateur demande « réduire les animations ».
 *
 * Différences avec la v1 :
 *  - script classique (pas de module) : la page marche aussi en double-cliquant sur index.html ;
 *  - couleur et mode de fusion réglables (couleur, fusion) ;
 *  - zone : l'encre ne coule que quand le curseur est dedans (ici le footer),
 *    et tout s'efface dès qu'on en sort ou qu'on fait défiler la page.
 */
function initEncre({ pauseMs = 280, largeur = 16, longueurMax = 4200, zone = null, couleur = "#fff", fusion = "difference" } = {}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (document.querySelector("canvas.encre")) return;

  const c = document.createElement("canvas");
  c.className = "encre";
  c.setAttribute("aria-hidden", "true");
  c.style.cssText = `position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;mix-blend-mode:${fusion}`;
  document.body.append(c);
  const ctx = c.getContext("2d");
  let dpr = 1, W = 0, H = 0;
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  };

  let strokes = [];          // { pts: [{x, y, w}], dots: [{x, y, r}], alpha, fading, len }
  let cur = null, lastT = 0, last = null, dirty = true, raf = 0, prev = 0;

  // Efface tous les traits (sortie de la zone, défilement)
  const effacer = () => {
    if (!strokes.length) return;
    strokes.forEach((s) => { s.fading = true; });
    cur = null;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const dedans = (x, y) => {
    const r = zone.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  // Zone hors de l'écran : la souris ne peut pas y être, on ne mesure rien
  // (getBoundingClientRect à chaque mouvement de souris forçait un calcul de mise en page sur toute la page)
  let zoneVisible = !zone;
  if (zone) {
    new IntersectionObserver(([e]) => { zoneVisible = e.isIntersecting; }).observe(zone);
    addEventListener("scroll", effacer, { passive: true });
    document.documentElement.addEventListener("pointerleave", effacer);  // la souris quitte la fenêtre
  }

  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    if (!zoneVisible) { effacer(); return; }
    if (zone && !dedans(e.clientX, e.clientY)) { effacer(); return; }
    const now = performance.now();
    if (!cur || now - lastT > pauseMs) {
      if (cur) cur.fading = true;                       // reprise après une pause : l'ancien trait s'efface
      cur = { pts: [], dots: [], alpha: 1, fading: false, len: 0 };
      strokes.push(cur); last = null;
    }
    const sp = last ? Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(1, now - lastT) : 0;
    const w = Math.max(5, largeur * (1.15 - Math.min(0.75, sp / 2.4)));
    const x = e.clientX + (Math.random() - 0.5) * 1.4, y = e.clientY + (Math.random() - 0.5) * 1.4;
    if (last) cur.len += Math.hypot(x - last.x, y - last.y);
    cur.pts.push({ x, y, w });
    // éclaboussures : petits points irréguliers au bord du trait
    for (let k = 0; k < 2; k++) if (Math.random() < 0.55) {
      const a = Math.random() * 6.283, d = w / 2 + Math.random() * 3.5;
      cur.dots.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: 0.5 + Math.random() * 1.2 });
    }
    // trait trop long : la queue raccourcit (le trait garde une longueur raisonnable)
    while (cur.len > longueurMax && cur.pts.length > 3) {
      const a = cur.pts.shift(), b = cur.pts[0]; cur.len -= Math.hypot(b.x - a.x, b.y - a.y);
      if (cur.dots.length > cur.pts.length * 2) cur.dots.splice(0, 2);
    }
    last = { x: e.clientX, y: e.clientY }; lastT = now; dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });

  function frame(t) {
    raf = 0;
    const dt = prev ? Math.min(50, t - prev) : 16; prev = t;
    for (const s of strokes) if (s.fading) { s.alpha -= dt / 240; dirty = true; }
    strokes = strokes.filter((s) => s.alpha > 0);
    if (dirty) draw();
    if (strokes.some((s) => s.fading)) raf = requestAnimationFrame(frame); else prev = 0;
  }

  function draw() {
    dirty = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = ctx.fillStyle = couleur;
    ctx.lineCap = ctx.lineJoin = "round";
    for (const s of strokes) {
      ctx.globalAlpha = Math.max(0, s.alpha);
      const p = s.pts;
      if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0].x, p[0].y, p[0].w / 2, 0, 6.283); ctx.fill(); }
      for (let i = 1; i < p.length; i++) {
        const a = i > 1 ? { x: (p[i - 2].x + p[i - 1].x) / 2, y: (p[i - 2].y + p[i - 1].y) / 2 } : p[0];
        const m = { x: (p[i - 1].x + p[i].x) / 2, y: (p[i - 1].y + p[i].y) / 2 };
        ctx.lineWidth = p[i].w;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(p[i - 1].x, p[i - 1].y, m.x, m.y); ctx.stroke();
      }
      for (const d of s.dots) { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  resize();
  addEventListener("resize", resize);
}

// Activation : uniquement dans le footer, encre blanche (comme les textes du footer)
initEncre({
  zone: document.querySelector(".footer"),
  couleur: "#fff",
  fusion: "normal",
});
