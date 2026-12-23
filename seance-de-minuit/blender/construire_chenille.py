"""CONSTRUCTION — fabrique modeles/chenille.glb à partir de chenille-corps-1, chenille-corps-2 et chenille-bouche.
   Quatre pièces : le corps, les deux positions de pattes (ton animation en deux images) et la bouche, détachée pour pouvoir bondir.
   ATTENTION : relancer ce script écrase le .glb, donc les retouches exportées depuis Blender."""
import numpy as np
from construire_araignee import Glb
from construire_taupe import gonfler, nettoyer
from decouper import DESSINS, JEU, dedans
from images import HD, lire, lire_hd

ECHELLE = .008                         # mètres par pixel
ATLAS = (1740, 1360)
PIVOT_CORPS, PIVOT_BOUCHE = (845, 0), (880, 700)      # attache en haut du corps ; creux noir au centre de la bouche
CORPS = np.array([(700, -5), (698, 70), (745, 145), (800, 230), (856, 300), (872, 380), (873, 450), (852, 505), (822, 570), (860, 680), (960, 680),
                  (980, 570), (1018, 500), (1040, 440), (1040, 370), (1025, 280), (1012, 180), (1008, 60), (985, -5)], float)


def elargir(masque, n):
    for _ in range(n):
        masque = masque | np.roll(masque, 1, 0) | np.roll(masque, -1, 0) | np.roll(masque, 1, 1) | np.roll(masque, -1, 1)
    return masque


def cadre(image):
    """Limites du dessin, sans les grains isolés du contour."""
    plein = image[..., 3] > 60
    y, x = np.where(plein.sum(1) > 6)[0], np.where(plein.sum(0) > 6)[0]
    return x[0], y[0], x[-1] + 1, y[-1] + 1


def preparer(lecture, k):
    """Sépare le dessin en quatre images. k = 2 pour la version HD : mêmes repères, deux fois plus de pixels."""
    un, deux, bouche = (lecture(n) for n in ('chenille-corps-1', 'chenille-corps-2', 'chenille-bouche'))
    trou = elargir(bouche[..., 3] > 20, 3 * k)
    yy, xx = np.mgrid[0:un.shape[0], 0:un.shape[1]] / k
    corps = un.copy()
    corps[trou | (yy > 575)] = (0, 0, 0, 255)                  # la bouche cachait le bas du corps : on le prolonge en noir
    corps[..., 3] = np.where(dedans(CORPS, xx + .5 / k, yy + .5 / k), corps[..., 3], 0)
    # Les pattes du haut sont coupées net par le bord du dessin : on leur rend un bout déchiré
    dechire = 9 + 5 * np.sin(xx[0] / 9) + 4 * np.sin(xx[0] / 3.7 + 1)
    for i in (un, deux):
        i[trou, 3] = 0
        i[..., 3] = (i[..., 3] * np.clip((yy - dechire) * k / 2, 0, 1)).astype(np.uint8)
    images = {'corps': corps, 'pattes_1': un, 'pattes_2': deux, 'bouche': bouche}
    for m in images.values(): m[..., :3] = (m[..., :3] * (m[..., 3:] / 255)).astype(np.uint8)
    return images


if __name__ == '__main__':
    images, images_hd = preparer(lambda n: lire(DESSINS / f'{n}.webp'), 1), preparer(lire_hd, HD)
    # nom : pivot, place dans l'atlas, épaisseur, finesse, profondeur
    pieces = {'corps': (PIVOT_CORPS, (1115, 0), .5, 12, 0), 'pattes_1': (PIVOT_CORPS, (0, 0), .14, 14, -.15),
              'pattes_2': (PIVOT_CORPS, (0, 620), .14, 14, -.15), 'bouche': (PIVOT_BOUCHE, (1112, 700), .3, 12, 0)}
    atlas, formes = np.zeros((ATLAS[1] * HD, ATLAS[0] * HD, 4), np.uint8), {}
    for nom, (pivot, (ax, ay), prof, pas, _) in pieces.items():
        x0, y0, x1, y1 = cadre(images[nom])
        m, hd = images[nom][y0:y1, x0:x1], images_hd[nom][y0 * HD:y1 * HD, x0 * HD:x1 * HD]
        print(nom, (x1 - x0, y1 - y0), 'depuis', (x0, y0))
        assert ay + y1 - y0 <= ATLAS[1] and ax + x1 - x0 <= ATLAS[0], f"{nom} déborde de l'atlas"
        place = atlas[ay * HD:ay * HD + hd.shape[0], ax * HD:ax * HD + hd.shape[1]]
        assert not place[..., 3].any(), f'{nom} chevauche une autre pièce'
        place[:] = hd
        formes[nom] = nettoyer(gonfler(m[..., 3], prof, (ax, ay), ATLAS, ECHELLE, (x0 - pivot[0], y0 - pivot[1]), pas))
    glb = Glb()
    matiere = glb.matiere('encre-chenille', atlas, True, en_webp=True)
    corps = glb.piece('corps', formes['corps'], matiere)
    for nom in ('pattes_1', 'pattes_2'): glb.piece(nom, formes[nom], matiere, corps, [0, 0, float(pieces[nom][4])])
    glb.piece('bouche', formes['bouche'], matiere, place=[(PIVOT_BOUCHE[0] - PIVOT_CORPS[0]) * ECHELLE, -PIVOT_BOUCHE[1] * ECHELLE, .45])
    sortie = JEU / 'modeles' / 'chenille.glb'
    glb.ecrire(sortie)
    print(sortie.name, sortie.stat().st_size // 1024, 'Ko', sum(len(f[2]) for f in formes.values()), 'triangles')
