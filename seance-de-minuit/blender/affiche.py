"""AFFICHE — l'image montrée dans le portfolio avant de lancer le jeu.
   Un rayon part de la caméra pour chaque pixel et lit chaque couche de dessin : même point de vue que dans le jeu."""
import sys
from pathlib import Path
import numpy as np
from decouper import DESSINS, JEU
from images import ecrire_webp, echantillonner, lire

L, H = 1600, 900
GENOUX = [((788, 262), .55), ((1034, 268), .55)]   # place dans le dessin (pixels), rayon (mètres)
CAMERA, REGARD = np.array([0, 1.7, 8.]), np.array([0, 3.1, -2.])
avant = (REGARD - CAMERA) / np.linalg.norm(REGARD - CAMERA)
droite = np.array([1., 0, 0]); haut = np.cross(droite, avant)
x, y = np.meshgrid(np.arange(L) + .5, np.arange(H) + .5)
f = H / 2 / np.tan(np.radians(55 / 2))
rayon = avant * f + (x - L / 2)[..., None] * droite - (y - H / 2)[..., None] * haut

toile = np.full((H, L, 3), (255, 15, 53), float)               # le ciel


def couche(z):
    """Point touché par chaque rayon sur le plan vertical situé en z."""
    t = (z - CAMERA[2]) / rayon[..., 2]
    return CAMERA[0] + rayon[..., 0] * t, CAMERA[1] + rayon[..., 1] * t


def peindre(couleur, alpha):
    global toile
    a = np.clip(alpha, 0, 1)[..., None]
    toile = toile * (1 - a) + np.asarray(couleur, float) * a


def foret(nom, couleur, z, largeur, sol):
    image = lire(JEU / 'textures' / f'{nom}.webp')
    h, l, _ = image.shape
    px, py = couche(z)
    u, v = px / largeur + .5, (py - sol) / (largeur * h / l)
    u = 1 - np.abs(1 - np.mod(u, 2)); vm = 1 - np.abs(1 - np.mod(v, 2))      # dessin prolongé en miroir
    alpha = echantillonner(image, u * l, (1 - vm) * h)[..., 3] / 255
    peindre(couleur, np.where(v < 0, 1, alpha))


def dessin(image, z, echelle, pivot, place):
    px, py = couche(z)
    u, v = (px - place[0]) / echelle + pivot[0], (place[1] - py) / echelle + pivot[1]
    dedans = (u > 0) & (u < image.shape[1] - 1) & (v > 0) & (v < image.shape[0] - 1)
    c = echantillonner(image, u, v)
    peindre(c[..., :3], np.where(dedans, c[..., 3] / 255, 0))


_, hauteur = couche(-15)
grain = np.random.default_rng(1).random((H // 2, L // 2)).repeat(2, 0).repeat(2, 1)
peindre((107, 84, 92), (grain < np.clip(1 - (hauteur - .1) / 9, 0, 1) ** 2.2 * .75) * .7)
foret('foret-loin', (51, 51, 51), -14, 32, -.6)
foret('foret-milieu', (34, 34, 34), -7, 25, -.5)
araignee = lire(DESSINS / 'araignee-posee.webp')
visible = np.where((araignee[..., 3] > 60).sum(1) > 6)[0]
ECHELLE = 7.2 / (visible[-1] - visible[0])                     # pattes au sol, 7,2 m de haut
BAS = visible[-1]
dessin(araignee, -2, ECHELLE, (900, BAS), (0, 0))
# Spirales bleues sur leur tache de papier, posées sur des genoux du dessin
spirale = lire(JEU / 'textures' / 'spirale.webp')
bruit = np.random.default_rng(2).random((H, L))
for genou, r in GENOUX:
    px, py = couche(-1.4)
    cx, cy = (genou[0] - 900) * ECHELLE, (BAS - genou[1]) * ECHELLE
    d = np.hypot(px - cx, py - cy) / r + (bruit - .5) * .06
    peindre((243, 233, 220), (1 - d) * 40)
    u, v = (px - cx) / (r * 2.22), (py - cy) / (r * 2.22)
    trait = echantillonner(spirale, (u + .46) * spirale.shape[1], (1 - (v + .43)) * spirale.shape[0])[..., 3] / 255
    peindre((36, 56, 255), np.where(d < .92, trait, 0))
foret('foret-proche', (0, 0, 0), .6, 16.5, .05)

sortie = Path(sys.argv[1]) if len(sys.argv) > 1 else JEU / 'textures' / 'affiche.webp'
ecrire_webp(np.dstack([toile, np.full((H, L), 255)]).clip(0, 255).astype(np.uint8), sortie, L)
print(sortie, sortie.stat().st_size // 1024, 'Ko')
