/* JOUEUR — entrées (souris, doigt, clavier), esquive et lanterne. */
import { JOUEUR } from './reglages.js';
import { SONS } from './son.js';

export class Joueur {
  constructor(canvas) {
    this.canvas = canvas;
    this.viseeX = innerWidth / 2; this.viseeY = innerHeight / 2;
    this.reinitialiser();
    this.ecouter();
  }
  reinitialiser() {
    this.position = 1; this.x = 0; this.vies = JOUEUR.vies; this.repit = 0;
    this.lanterne = { allumee: false };
    this.cible = null;             // spirale visée au clavier
    this.guide = false;            // vrai pendant le générique : la lanterne se dirige seule, la souris ne la touche plus
    this.relacher();
  }
  relacher() { this.pointeur = false; this.espace = false; }

  ecouter() {
    const viser = e => { if (this.guide) return; this.viseeX = e.clientX; this.viseeY = e.clientY; this.cible = null; };
    this.canvas.addEventListener('pointerdown', e => {
      if (e.button || this.guide) return;
      viser(e); this.pointeur = true;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', viser);
    ['pointerup', 'pointercancel'].forEach(n => this.canvas.addEventListener(n, () => { this.pointeur = false; }));
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.querySelectorAll('[data-pas]').forEach(b => {
      b.addEventListener('pointerdown', () => this.demanderPas(+b.dataset.pas));
      b.addEventListener('click', e => { if (e.detail === 0) this.demanderPas(+b.dataset.pas); }); // detail 0 = activé au clavier
    });
    /* e.code = touche physique : KeyA est « Q » sur un clavier AZERTY */
    addEventListener('keydown', e => {
      if (!this.actif || e.target.closest?.('button')) return;
      const pas = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
      if (pas && !e.repeat) this.demanderPas(pas);
      if (e.code === 'Space') this.espace = true;
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown') this.changerCible?.(e.code === 'ArrowUp' ? 1 : -1);
      if (pas || /^(Space|ArrowUp|ArrowDown)$/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { if (e.code === 'Space') this.espace = false; });
    addEventListener('blur', () => this.relacher());
  }
  demanderPas(sens) {
    if (!this.actif) return;
    const p = Math.max(0, Math.min(2, this.position + sens));
    if (p !== this.position) { this.position = p; SONS.pas(); }
  }

  avancer(dt) {
    const but = JOUEUR.positions[this.position];
    this.x += (but - this.x) * (1 - Math.exp(-dt * 4 / JOUEUR.dureePas));
    this.repit = Math.max(0, this.repit - dt);
    this.lanterne.allumee = this.pointeur || this.espace;
  }
  blesser() {
    if (this.repit > 0) return false;
    this.vies--; this.repit = JOUEUR.invincible;
    return true;
  }
}
