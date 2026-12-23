"""Lire et écrire des images sans Blender ni bibliothèque : dwebp/cwebp font la conversion WebP."""
import struct, subprocess, zlib
from pathlib import Path
import numpy as np

ORIGINAUX = Path(__file__).resolve().parents[2] / 'sources' / 'tregor-cinema' / 'Carte de voeux' / 'Horreur' / 'img'
HD = 2                                 # les originaux Procreate sont deux fois plus grands que les dessins de la carte


def lire(chemin):
    """WebP → tableau (hauteur, largeur, 4), de 0 à 255."""
    return pam(subprocess.run(['dwebp', '-quiet', '-pam', str(chemin), '-o', '-'], capture_output=True, check=True).stdout)


def pam(brut):
    fin = brut.index(b'ENDHDR\n') + 7
    entete = dict(l.split(b' ', 1) for l in brut[3:fin].splitlines() if b' ' in l)
    return np.frombuffer(brut[fin:], np.uint8).reshape(int(entete[b'HEIGHT']), int(entete[b'WIDTH']), 4).copy()


def lire_hd(nom):
    """Le même dessin en 4K, pour les textures. Les formes, elles, restent calculées sur la petite version."""
    p = subprocess.run(['cwebp', '-quiet', '-lossless', '-z', '0', '-o', '-', '--', str(ORIGINAUX / f'{nom}.png')], capture_output=True, check=True)
    p = subprocess.run(['dwebp', '-quiet', '-pam', '-o', '-', '--', '-'], input=p.stdout, capture_output=True, check=True)
    return pam(p.stdout)


def png(image):
    """Tableau RGBA → contenu d'un fichier PNG."""
    h, l, _ = image.shape
    lignes = np.hstack([np.zeros((h, 1), np.uint8), image.reshape(h, -1)]).tobytes()
    bloc = lambda nom, d: struct.pack('>I', len(d)) + nom + d + struct.pack('>I', zlib.crc32(nom + d))
    return (b'\x89PNG\r\n\x1a\n' + bloc(b'IHDR', struct.pack('>IIBBBBB', l, h, 8, 6, 0, 0, 0))
            + bloc(b'IDAT', zlib.compress(lignes, 9)) + bloc(b'IEND', b''))


ALPHA = '60'                           # transparence sur 14 niveaux : invisible sur des contours noirs, et deux fois plus léger que 90


def ecrire_webp(image, chemin, largeur):
    subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', '70', '-alpha_q', ALPHA, '-resize', str(largeur), '0', '-o', str(chemin), '--', '-'],
                   input=png(image), check=True)


def webp(image, qualite=82):
    return subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(qualite), '-alpha_q', ALPHA, '-o', '-', '--', '-'],
                          input=png(image), capture_output=True, check=True).stdout


def echantillonner(image, x, y):
    """Lecture bilinéaire : couleur entre les pixels, pour redresser un trait sans crénelage."""
    h, l, _ = image.shape
    x = np.clip(x, 0, l - 1.001); y = np.clip(y, 0, h - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    a = image.astype(np.float32)
    return ((a[y0, x0] * (1 - fx) + a[y0, x0 + 1] * fx) * (1 - fy)
            + (a[y0 + 1, x0] * (1 - fx) + a[y0 + 1, x0 + 1] * fx) * fy)
