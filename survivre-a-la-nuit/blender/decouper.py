"""DÉCOUPAGE — transforme les dessins d'origine en textures pour le jeu.
   - forêt : marges vides retirées
   - pattes : chaque trait est suivi le long d'une ligne, puis redressé dans une colonne de l'atlas
   - tête : détourée du gros plan"""
from pathlib import Path
import numpy as np
from images import HD, lire_hd, echantillonner, ecrire_webp

JEU = Path(__file__).resolve().parent.parent
DESSINS = JEU.parent / 'tregor-cinema-carte' / 'horreur' / 'img'

COLONNE, HAUTEUR = 96, 512     # taille d'un trait redressé dans l'atlas, en pixels
DEMI = 26                      # demi-largeur prélevée autour du trait, en pixels du dessin

# Lignes suivies dans araignee-posee.webp (x, y), du haut vers le bas
D = np.array([400, 230])
TRAITS = {
    'cuisse':  [(636, 24), (612, 78), (584, 130), (556, 178)],
    'tibia_a': [(224, 134), (188, 200), (150, 270), (120, 326), (98, 390), (82, 455)],
    'pied_a':  [(82, 455), (64, 520), (42, 595), (33, 650), (36, 772)],
    'tibia_b': [(286, 66), (272, 130), (268, 215), (264, 300), (244, 400), (214, 512)],
    'pied_b':  [(214, 512), (180, 572), (152, 625), (124, 680), (100, 738), (94, 798)],
    'tibia_e': [(728, 34), (740, 100), (756, 190), (778, 300), (796, 400), (806, 500)],
    'pied_e':  [(806, 500), (812, 560), (820, 625), (842, 690), (860, 760), (868, 812)],
    'tibia_f': [(822, 104), (846, 170), (868, 260), (896, 350), (930, 420), (958, 505)],
    'pied_f':  [(958, 505), (940, 580), (920, 650), (908, 720), (900, 810)],
}

# Contour de la tête dans araignee-tete.webp
TETE = np.array([(870, 197), (790, 208), (715, 240), (655, 300), (612, 380), (592, 470), (598, 560), (622, 630), (655, 700),
                 (700, 775), (760, 840), (830, 886), (900, 910), (960, 914), (1030, 902), (1095, 872), (1140, 835), (1165, 770),
                 (1182, 690), (1192, 600), (1202, 500), (1196, 420), (1170, 340), (1120, 265), (1050, 222), (960, 202)], float)
# Ligne de coupe entre les deux rangées de dents : au-dessus le crâne, en dessous la mâchoire
BOUCHE = np.array([(560, 822), (760, 816), (880, 788), (1000, 758), (1080, 736), (1140, 704), (1178, 655), (1230, 610)], float)
CADRE = (570, 180, 660, 750)   # x, y, largeur, hauteur


def redresser(image, points):
    p = np.array(points, float) + D
    longueurs = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.linspace(0, longueurs[-1], HAUTEUR)
    cx, cy = np.interp(t, longueurs, p[:, 0]), np.interp(t, longueurs, p[:, 1])
    noyau = np.ones(41) / 41                                  # adoucit les angles entre les points
    lisse = lambda c: np.convolve(np.pad(c, 20, mode='reflect', reflect_type='odd'), noyau, 'valid')
    cx, cy = lisse(cx), lisse(cy)
    dx, dy = np.gradient(cx), np.gradient(cy)
    n = np.hypot(dx, dy)
    ecart = np.linspace(-DEMI, DEMI, COLONNE)[None]
    return echantillonner(image, (cx[:, None] + dy[:, None] / n[:, None] * -ecart) * HD, (cy[:, None] + dx[:, None] / n[:, None] * ecart) * HD), longueurs[-1]


def centrer(trait):
    """Recentre chaque ligne sur le trait, et efface ce qui appartient aux traits voisins."""
    alpha = trait[..., 3] / 255
    colonnes = np.arange(COLONNE)
    centre = COLONNE / 2
    sortie = np.zeros_like(trait)
    largeurs = np.zeros(HAUTEUR)
    centres = []
    for poids in alpha:
        g = poids * np.exp(-((colonnes - centre) / 17) ** 2)
        if g.sum() > 1:
            centre += .25 * ((g * colonnes).sum() / g.sum() - centre)
        centre = np.clip(centre, 28, COLONNE - 28)
        centres.append(centre)
    for i, c in enumerate(centres):
        k = colonnes + c - COLONNE / 2
        for canal in range(4):
            sortie[i, :, canal] = np.interp(k, colonnes, trait[i, :, canal], 0, 0)
        proche = np.clip((40 - np.abs(colonnes - COLONNE / 2)) / 8, 0, 1)
        sortie[i, :, 3] *= proche
        plein = np.where((sortie[i, :, 3] > 140) & (np.abs(colonnes - COLONNE / 2) < 32))[0]
        largeurs[i] = (plein[-1] - plein[0] + 1) / COLONNE if len(plein) else 0
    # Part de vide à l'intérieur du trait : repère les doubles traits ouverts
    pleins = (sortie[..., 3] > 140).sum(1) / COLONNE
    creux = np.where(largeurs > 0, 1 - pleins / np.maximum(largeurs, 1e-6), 1)
    return sortie, largeurs, np.convolve(np.pad(creux, 10, mode='edge'), np.ones(21) / 21, 'valid')


def pattes():
    dessin = lire_hd('araignee-posee')
    atlas = np.zeros((HAUTEUR, COLONNE * len(TRAITS), 4), np.uint8)
    profils = {}
    for i, (nom, points) in enumerate(TRAITS.items()):
        trait, longueur = redresser(dessin, points)
        trait, largeurs, creux = centrer(trait)
        atlas[:, i * COLONNE:(i + 1) * COLONNE] = trait.round().clip(0, 255)
        profils[nom] = {'colonne': i, 'largeurs': largeurs, 'creux': creux, 'longueur': longueur}
    atlas[..., :3][atlas[..., 3] < 3] = 0
    return atlas, profils


def dedans(points, x, y):
    """Un point est-il dans le contour ? (algorithme du lancer de rayon)"""
    r = np.zeros(x.shape, bool)
    for (x1, y1), (x2, y2) in zip(points, np.roll(points, -1, axis=0)):
        r ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / ((y2 - y1) or 1e-9) + x1)
    return r


def tete():
    x0, y0, l, h = CADRE
    image = lire_hd('araignee-tete')[y0 * HD:(y0 + h) * HD, x0 * HD:(x0 + l) * HD]
    y, x = np.mgrid[0:h * HD, 0:l * HD] / HD
    masque = dedans(TETE, x + x0, y + y0)
    a = image[..., 3:] / 255
    sortie = np.zeros_like(image)
    sortie[..., :3] = image[..., :3] * a                       # trous du pinceau → noir plein
    sortie[~masque, :3] = 0                                    # le contour est découpé par le modèle 3D
    sortie[..., 3] = 255
    return sortie


def remplir_sol(image):
    """La terre est dessinée comme une bande : on remplit tout ce qui est dessous, colonne par colonne."""
    h = len(image)
    plein = image[..., 3] > 200
    dernier = np.where(plein.any(0), h - 1 - plein[::-1].argmax(0), h - 1)
    dessous = np.arange(h)[:, None] >= dernier[None]
    dessous[:int(h * .45)] = False                             # ne pas remplir sous une branche isolée
    image[..., 3][dessous] = 255
    return image


def foret():
    f1, f2, f3 = (lire_hd(f'foret-{i}') for i in (1, 2, 3))
    # Plus la couche est proche, plus elle est agrandie à l'écran : plus elle a besoin de pixels
    for nom, image, largeur in (('foret-loin', f1[:2085], 2200), ('foret-milieu', f2[:, 528:3568], 2400), ('foret-proche', f3[:, 528:3568], 3040)):
        image = remplir_sol(image)
        image[..., :3] = 0                                     # seule la silhouette sert : le jeu choisit la couleur
        ecrire_webp(image, JEU / 'textures' / f'{nom}.webp', largeur)


if __name__ == '__main__':
    foret()
    spirale = lire_hd('spirale'); spirale[..., :3] = 0
    ecrire_webp(spirale, JEU / 'textures' / 'spirale.webp', 1280)
    for f in sorted((JEU / 'textures').iterdir()):
        print(f.name, f.stat().st_size // 1024, 'Ko')
