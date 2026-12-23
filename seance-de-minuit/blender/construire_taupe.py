"""CONSTRUCTION — fabrique modeles/taupe.glb à partir de taupe-ouverte, taupe-fermee et taupe-tete.
   Chaque membre est découpé puis « gonflé » : plus un point est loin du bord, plus il ressort.
   Les pièces sont emboîtées (tronc > bras > avant-bras > main) : tourner l'une entraîne les suivantes.
   ATTENTION : relancer ce script écrase le .glb, donc les retouches exportées depuis Blender."""
import numpy as np
from construire_araignee import Glb
from decouper import DESSINS, JEU, dedans
from images import HD, lire, lire_hd

ORIGINE = np.array([480, 60])          # les coordonnées ci-dessous partent de ce coin du dessin
ECHELLE = .0065                        # mètres par pixel
SOL = 985                              # ligne du dessin posée au niveau du sol
ATLAS = (1320, 960)
DECALAGE = 340                         # le tronc bouche ouverte est rangé 340 px à droite du tronc bouche fermée
PAS = 9                                # finesse du relief, en pixels

# Contour (x, y) de chaque pièce, pivot, place dans l'atlas, épaisseur
PIECES = {
    'tronc': dict(contour=[(400, 85), (455, 85), (492, 125), (497, 300), (520, 370), (560, 400), (592, 440), (600, 500), (585, 560), (566, 610), (566, 760), (572, 880),
                           (600, 1010), (590, 1018), (325, 1018), (325, 890), (362, 850), (372, 750), (345, 660), (318, 600), (290, 570), (268, 520), (285, 440), (312, 400), (316, 330), (340, 160)],
                  pivot=(455, SOL), atlas=(0, 0), prof=.55),
    'machoire': dict(contour=[(334, 412), (360, 422), (400, 437), (440, 437), (470, 402), (490, 368), (495, 440), (480, 494), (452, 538), (408, 538), (373, 522), (348, 478)],
                     pivot=(415, 430), atlas=(980, 0), prof=.2),
    'bras_g': dict(contour=[(258, 470), (290, 425), (330, 430), (335, 520), (318, 592), (292, 640), (262, 706), (236, 718), (216, 700), (222, 640), (250, 570)],
                   pivot=(300, 462), atlas=(980, 180), prof=.26),
    'avant_g': dict(contour=[(98, 380), (160, 368), (200, 460), (240, 560), (284, 640), (276, 690), (238, 718), (214, 700), (196, 610), (140, 470), (112, 432)],
                    pivot=(243, 684), atlas=(980, 480), prof=.2),
    'main_g': dict(contour=[(18, 612), (18, 385), (68, 335), (80, 105), (310, 105), (310, 140), (205, 345), (172, 392), (112, 408), (72, 410), (62, 545), (96, 612)],
                   pivot=(128, 378), atlas=(680, 0), prof=.16),
    'bras_d': dict(contour=[(545, 400), (590, 425), (600, 500), (622, 610), (668, 676), (652, 726), (630, 728), (600, 690), (566, 622), (548, 560), (535, 470)],
                   pivot=(568, 462), atlas=(1175, 480), prof=.26),
    'avant_d': dict(contour=[(622, 345), (692, 335), (682, 480), (672, 660), (672, 690), (642, 730), (612, 690), (618, 560)],
                    pivot=(642, 690), atlas=(1150, 0), prof=.2),
    'main_d': dict(contour=[(522, 28), (812, 28), (812, 292), (700, 366), (624, 384), (618, 330), (640, 282), (588, 152), (522, 192)],
                   pivot=(658, 356), atlas=(680, 520), prof=.16),
}
ENFANTS = {'tronc': None, 'machoire': 'tronc', 'bras_g': 'tronc', 'avant_g': 'bras_g', 'main_g': 'avant_g', 'bras_d': 'tronc', 'avant_d': 'bras_d', 'main_d': 'avant_d'}


def bord_coupe(image, k=1):
    """La main droite touche le bord du dessin : on grignote cette coupe nette pour lui rendre un bord de pinceau."""
    h, l, _ = image.shape
    pleines = np.where((image[..., 3] > 128).any(0))[0]
    droite = pleines[-1]
    t = np.arange(h) / k
    ondule = 5 + 4 * np.sin(t / 17) + 3 * np.sin(t / 6.1 + 1) + np.random.default_rng(3).random(h) * 2
    x = np.arange(l)[None]
    image[..., 3] = (image[..., 3] * np.clip((droite - ondule[:, None] * k - x) / 2 + .5, 0, 1)).astype(np.uint8)
    return image


def decoupe(image, contour, k=1):
    """k = 2 pour la version HD de l'image : même contour, deux fois plus de pixels."""
    c = np.array(contour, float)
    (x0, y0), (x1, y1) = np.maximum(c.min(0).astype(int) - 2, 0), c.max(0).astype(int) + 3
    x1, y1 = min(x1, image.shape[1] // k), min(y1, image.shape[0] // k)
    y, x = np.mgrid[y0 * k:y1 * k, x0 * k:x1 * k]
    m = image[y0 * k:y1 * k, x0 * k:x1 * k].copy()
    m[..., 3] = np.where(dedans(c, (x + .5) / k, (y + .5) / k), m[..., 3], 0)
    m[..., :3] = (m[..., :3] * (m[..., 3:] / 255)).astype(np.uint8)
    return m, (x0, y0)


def gonfler(alpha, prof, place, taille, echelle, origine, pas=PAS):
    """Relief : une grille dont la hauteur dépend de la distance au bord, plus un dos noir."""
    h, l = alpha.shape
    ny, nx = int(np.ceil(h / pas)) + 1, int(np.ceil(l / pas)) + 1
    ys, xs = np.minimum(np.arange(ny) * pas, h - 1), np.minimum(np.arange(nx) * pas, l - 1)
    plein = np.pad(alpha > 90, 1)
    d = np.where(plein, 1e3, 0.)
    for _ in range(90):                                        # distance au bord, de proche en proche
        voisins = np.minimum.reduce([np.roll(d, 1, 0), np.roll(d, -1, 0), np.roll(d, 1, 1), np.roll(d, -1, 1)]) + 1
        d = np.minimum(d, voisins)
    d = np.minimum(d[1:-1, 1:-1], 90)
    rayon = min(max(d.max(), 1), 75)
    z = prof * np.sqrt(np.clip(1 - (1 - np.minimum(d / rayon, 1)) ** 2, 0, 1))
    pos, uv, tri = [], [], []
    for face in (1, -1):
        base = len(pos)
        for y in ys:
            for x in xs:
                pos.append(((x + origine[0]) * echelle, -(y + origine[1]) * echelle, z[y, x] * (1 if face > 0 else -.6)))
                uv.append(((place[0] + x + .5) / taille[0], (place[1] + y + .5) / taille[1]))
        for i in range(ny - 1):
            for j in range(nx - 1):
                if alpha[ys[i]:ys[i + 1] + 1, xs[j]:xs[j + 1] + 1].max() < 40: continue
                a = base + i * nx + j
                t = [(a, a + nx, a + 1), (a + 1, a + nx, a + nx + 1)]
                tri += t if face > 0 else [(p, r, q) for p, q, r in t]
    return pos, uv, tri


def nettoyer(forme):
    """Retire les points qui ne servent à aucun triangle."""
    pos, uv, tri = (np.array(f) for f in forme)
    utiles, inverse = np.unique(tri, return_inverse=True)
    return pos[utiles], uv[utiles], inverse.reshape(-1, 3)


if __name__ == '__main__':
    ouverte, fermee = (bord_coupe(lire(DESSINS / f'taupe-{n}.webp')[ORIGINE[1]:, ORIGINE[0]:1300]) for n in ('ouverte', 'fermee'))
    ouverte_hd, fermee_hd = (bord_coupe(lire_hd(f'taupe-{n}')[ORIGINE[1] * HD:, ORIGINE[0] * HD:1300 * HD], HD) for n in ('ouverte', 'fermee'))
    atlas = np.zeros((ATLAS[1] * HD, ATLAS[0] * HD, 4), np.uint8)
    formes = {}

    def ranger(image, ax, ay, nom):
        h, l = image.shape[:2]
        ax, ay = ax * HD, ay * HD
        assert ay + h <= ATLAS[1] * HD and ax + l <= ATLAS[0] * HD, f"{nom} déborde de l'atlas"
        assert not atlas[ay:ay + h, ax:ax + l, 3].any(), f'{nom} chevauche une autre pièce'
        atlas[ay:ay + h, ax:ax + l] = image

    for nom, p in PIECES.items():
        image, (x0, y0) = decoupe(ouverte if nom == 'machoire' else fermee, p['contour'])
        ranger(decoupe(ouverte_hd if nom == 'machoire' else fermee_hd, p['contour'], HD)[0], *p['atlas'], nom)
        if nom == 'tronc': ranger(decoupe(ouverte_hd, p['contour'], HD)[0], DECALAGE, 0, 'tronc ouvert')
        formes[nom] = nettoyer(gonfler(image[..., 3], p['prof'], p['atlas'], ATLAS, ECHELLE, (x0 - p['pivot'][0], y0 - p['pivot'][1])))

    glb = Glb()
    membre = glb.matiere('encre-taupe', atlas, True, en_webp=True)
    glb.j['materials'].append({**glb.j['materials'][membre], 'name': 'encre-taupe-tronc'})   # même image, réglages à part
    noeuds = {}
    for nom, parent in ENFANTS.items():
        px, py = PIECES[nom]['pivot']
        qx, qy = PIECES[parent]['pivot'] if parent else (px, py)
        place = [(px - qx) * ECHELLE, (qy - py) * ECHELLE, .58 if nom == 'machoire' else 0]
        noeuds[nom] = glb.piece(nom, formes[nom], membre + (nom == 'tronc'), noeuds.get(parent), place)
    sortie = JEU / 'modeles' / 'taupe.glb'
    glb.ecrire(sortie)
    print(sortie.name, sortie.stat().st_size // 1024, 'Ko', sum(len(f[2]) for f in formes.values()), 'triangles')
