"""CONSTRUCTION — fabrique modeles/araignee.glb, une marionnette en pièces détachées.
   Chaque os mesure 1 de haut : le jeu l'étire entre deux articulations.
   ATTENTION : relancer ce script écrase le .glb, donc les retouches exportées depuis Blender."""
import json, struct
import numpy as np
import decouper
from images import png, webp

BLANC = [1, 1, 1, 1]


def os_volume(profil, colonnes, anneaux=20, cotes=8):
    """Volume tourné : son épaisseur suit celle du trait dessiné (principe du « lathe »)."""
    l = np.convolve(np.pad(profil['largeurs'], 12, mode='edge'), np.ones(25) / 25, 'valid')
    t = np.linspace(0, 1, anneaux)
    rayon = np.interp(t, np.linspace(0, 1, len(l)), l) * .8
    creux = np.interp(t, np.linspace(0, 1, len(l)), profil['creux']) > .3
    rayon = np.where(creux, .015, np.maximum(rayon, .05))      # double trait : on garde le vide au milieu
    a = np.linspace(0, 2 * np.pi, cotes + 1)
    pos, uv = [], []
    for ti, r in zip(t, rayon):
        for aj in a:
            pos.append((np.sin(aj) * r, .5 - ti, np.cos(aj) * r))
            uv.append(((profil['colonne'] + .5 + .5 * np.sin(aj) * r) / colonnes, .004 + ti * .992))
    n = cotes + 1
    tri = [f for i in range(anneaux - 1) for j in range(cotes) for k in [i * n + j] for f in ((k, k + n, k + 1), (k + 1, k + n, k + n + 1))]
    return pos, uv, tri


def os_trait(profil, colonnes):
    """Plan découpé : porte le bord granuleux du pinceau. Le jeu le garde tourné vers le joueur."""
    u0, u1 = (profil['colonne'] + .01) / colonnes, (profil['colonne'] + .99) / colonnes
    return ([(-1, .5, 0), (1, .5, 0), (-1, -.5, 0), (1, -.5, 0)], [(u0, .004), (u1, .004), (u0, .996), (u1, .996)], [(0, 2, 1), (1, 2, 3)])


def tete(anneaux=9):
    contour = decouper.TETE
    for _ in range(2):                                          # Chaikin : arrondit un polygone en coupant ses coins
        s = np.roll(contour, -1, axis=0)
        contour = np.stack([contour * .75 + s * .25, contour * .25 + s * .75], 1).reshape(-1, 2)
    x0, y0, l, h = decouper.CADRE
    centre, echelle, n = np.array([897., 555.]), 1 / 717, len(contour)   # la tête mesure 1 de haut
    pos, uv, tri = [], [], []
    for face, prof in ((1, .42), (-1, .5)):
        base = len(pos)
        for i in range(anneaux):
            s = np.sin(np.pi / 2 * (i + .02) / (anneaux - 1 + .02))
            for p in contour:
                q = centre + (p - centre) * s
                pos.append(((q[0] - centre[0]) * echelle, (centre[1] - q[1]) * echelle, face * prof * np.sqrt(max(0, 1 - s * s))))
                uv.append(((q[0] - x0) / l, (q[1] - y0) / h) if face > 0 else (.45, .1))
        for i in range(anneaux - 1):
            for j in range(n):
                a, b, c, d = base + i * n + j, base + i * n + (j + 1) % n, base + (i + 1) * n + j, base + (i + 1) * n + (j + 1) % n
                tri += [(a, c, b), (b, c, d)] if face < 0 else [(a, b, c), (b, d, c)]
    return pos, uv, tri


PIVOT = (0, -.3, -.2)          # charnière de la mâchoire, au fond de la bouche


def couper(forme, bas):
    """Garde la partie d'une forme au-dessus ou au-dessous de la ligne de la bouche (découpe triangle par triangle)."""
    pos, uv, tri = forme
    sommets = [np.r_[p, t] for p, t in zip(pos, uv)]
    def cote(s):                                               # distance signée à la ligne, en unités du modèle
        px, py = s[0] * 717 + 897, 555 - s[1] * 717
        d = (py - np.interp(px, decouper.BOUCHE[:, 0], decouper.BOUCHE[:, 1])) / 717
        return d if bas else -d
    d = [cote(s) for s in sommets]
    sp, st = [], []
    for t in tri:
        poly = []
        for i, j in zip(t, (t[1], t[2], t[0])):
            if d[i] >= 0: poly.append(sommets[i])
            if (d[i] >= 0) != (d[j] >= 0): poly.append(sommets[i] + (sommets[j] - sommets[i]) * d[i] / (d[i] - d[j]))
        for k in range(1, len(poly) - 1):
            n = len(sp); sp += [poly[0], poly[k], poly[k + 1]]; st.append((n, n + 1, n + 2))
    sp = np.array(sp)
    if bas: sp[:, :3] -= PIVOT
    return sp[:, :3], sp[:, 3:], st


def boule(rayons, anneaux=10, cotes=14):
    pos, uv, tri = [], [], []
    for i in range(anneaux + 1):
        for j in range(cotes + 1):
            f, a = np.pi * i / anneaux, 2 * np.pi * j / cotes
            pos.append((np.sin(f) * np.sin(a) * rayons[0], np.cos(f) * rayons[1], np.sin(f) * np.cos(a) * rayons[2])); uv.append((.45, .1))
    n = cotes + 1
    for i in range(anneaux):
        for j in range(cotes):
            k = i * n + j; tri += [(k, k + n, k + 1), (k + 1, k + n, k + n + 1)]
    return pos, uv, tri


class Glb:
    """Écrit un fichier glTF binaire : une description JSON suivie des données brutes."""
    def __init__(self):
        self.bin = b''
        self.j = {'asset': {'version': '2.0', 'generator': 'survivre-a-la-nuit/blender'}, 'scene': 0, 'scenes': [{'nodes': []}],
                  'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
                  'accessors': [], 'bufferViews': [], 'buffers': [], 'extensionsUsed': ['KHR_materials_unlit']}

    def vue(self, donnees, cible=None):
        self.bin += b'\0' * (-len(self.bin) % 4)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(donnees)}
        if cible: v['target'] = cible
        self.bin += donnees; self.j['bufferViews'].append(v)
        return len(self.j['bufferViews']) - 1

    def matiere(self, nom, image, transparent, en_webp=False):
        donnees = webp(image) if en_webp else png(image)
        self.j['images'].append({'name': nom, 'mimeType': 'image/webp' if en_webp else 'image/png', 'bufferView': self.vue(donnees)})
        source = {'source': len(self.j['images']) - 1}
        if en_webp:
            source = {'extensions': {'EXT_texture_webp': source}}
            if 'EXT_texture_webp' not in self.j['extensionsUsed']:
                self.j['extensionsUsed'].append('EXT_texture_webp'); self.j['extensionsRequired'] = ['EXT_texture_webp']
        self.j['textures'].append({**source, 'sampler': 0})
        m = {'name': nom, 'pbrMetallicRoughness': {'baseColorFactor': BLANC, 'metallicFactor': 0, 'roughnessFactor': 1, 'baseColorTexture': {'index': len(self.j['textures']) - 1}},
             'extensions': {'KHR_materials_unlit': {}}, 'doubleSided': True}
        if transparent: m['alphaMode'] = 'BLEND'
        self.j['materials'].append(m)
        return len(self.j['materials']) - 1

    def accesseur(self, tableau, type_, composant, cible, bornes=False):
        a = {'bufferView': self.vue(tableau.tobytes(), cible), 'componentType': composant, 'count': len(tableau) if type_ != 'SCALAR' else tableau.size, 'type': type_}
        if bornes: a['min'], a['max'] = tableau.min(0).tolist(), tableau.max(0).tolist()
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def piece(self, nom, forme, matiere, parent=None, place=None):
        pos, uv, tri = (np.array(f, t) for f, t in zip(forme, (np.float32, np.float32, np.uint16)))
        self.j['meshes'].append({'name': nom, 'primitives': [{'material': matiere, 'indices': self.accesseur(tri, 'SCALAR', 5123, 34963),
            'attributes': {'POSITION': self.accesseur(pos, 'VEC3', 5126, 34962, True), 'TEXCOORD_0': self.accesseur(uv, 'VEC2', 5126, 34962)}}]})
        noeud = {'name': nom, 'mesh': len(self.j['meshes']) - 1}
        if place: noeud['translation'] = place
        self.j['nodes'].append(noeud); i = len(self.j['nodes']) - 1
        (self.j['nodes'][parent].setdefault('children', []) if parent is not None else self.j['scenes'][0]['nodes']).append(i)
        return i

    def ecrire(self, chemin):
        self.bin += b'\0' * (-len(self.bin) % 4)
        self.j['buffers'] = [{'byteLength': len(self.bin)}]
        t = json.dumps(self.j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
        chemin.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(self.bin)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin)


if __name__ == '__main__':
    atlas, profils = decouper.pattes()
    n, glb = len(profils), Glb()
    m_tete = glb.matiere('encre-tete', decouper.tete(), False, en_webp=True)
    m_volume = glb.matiere('encre-volume', atlas, False, en_webp=True)
    m_trait = glb.j['materials'].append({**glb.j['materials'][m_volume], 'name': 'encre-trait', 'alphaMode': 'BLEND'}) or len(glb.j['materials']) - 1
    # Les pièces sont rangées côte à côte pour être lisibles dans Blender : le jeu ignore ces positions
    entiere = tete()
    crane = glb.piece('tete', couper(entiere, False), m_tete, place=[0, 1.6, 0])
    glb.piece('machoire', couper(entiere, True), m_tete, crane, place=list(PIVOT))
    glb.piece('gorge', boule((.3, .5, .24)), m_tete, crane, place=[0, -.2, -.12])   # noir au fond de la bouche ouverte
    glb.piece('corps', boule((.36, .42, .5)), m_tete, place=[1.4, 1.6, 0])
    for i, (nom, p) in enumerate(profils.items()):
        parent = glb.piece(nom, os_volume(p, n), m_volume, place=[(i - (n - 1) / 2) * 2.4, 0, 0])
        glb.piece(nom + '_trait', os_trait(p, n), m_trait, parent)
    sortie = decouper.JEU / 'modeles' / 'araignee.glb'
    glb.ecrire(sortie)
    print(sortie.name, sortie.stat().st_size // 1024, 'Ko')
