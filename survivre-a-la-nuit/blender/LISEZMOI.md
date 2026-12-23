# Monstres : Blender → jeu

## Ouvrir
Depuis le dossier `portfolio-v2`, dans un terminal :

```bash
/Applications/Blender.app/Contents/MacOS/Blender --python survivre-a-la-nuit/blender/ouvrir.py -- araignee
```

Pour les autres monstres, remplacer `araignee` par `taupe` ou `chenille`.

La première fois, le modèle est importé et enregistré dans `araignee.blend` (ou `taupe.blend`, `chenille.blend`). Ensuite, c'est ce fichier qui s'ouvre.
Toujours passer par cette commande : c'est elle qui ajoute le bouton d'export.

## Modifier
1. Cliquer sur une pièce (`tete`, `machoire`, `gorge`, `corps`, `cuisse`, `tibia_a`, `pied_a`…).
2. `Tab` : entrer dans le mode Édition, pour déplacer les points. `Tab` pour en sortir.
3. `O` active l'édition proportionnelle : les points voisins suivent, le relief reste doux.
4. `G` déplacer, `S` agrandir, `R` tourner. `Cmd + Z` annule.

## Exporter
1. Dans la vue 3D, `N` ouvre la barre latérale. Onglet **Jeu**.
2. Cliquer sur **Exporter vers le jeu**, puis recharger la page du jeu.

## Règles
- Ne pas renommer les pièces ni les matériaux : le jeu les cherche par leur nom.
- Araignée : chaque os garde une hauteur de 1 : le jeu l'étire entre deux articulations.
- Araignée : la place des pièces n'a pas d'effet, le jeu les pose lui-même.
- Taupe : les pièces sont emboîtées (`tronc` > `bras_g` > `avant_g` > `main_g`). Leur place compte, et chacune tourne autour de son point d'origine.
- Chenille : le jeu n'utilise que `pattes_1`, qu'il plie en continu (réglages dans `js/rendu/materiaux.js`, partie `PATTES`). `pattes_2` reste masquée.

## Les scripts
- `decouper.py` : dessins d'origine → textures de la forêt.
- `construire_araignee.py`, `construire_taupe.py`, `construire_chenille.py` : dessins d'origine → `modeles/`. **Ils écrasent le modèle**, donc aussi les retouches exportées.
- `affiche.py` : l'image du portfolio, `img/projects/tregor-cinema/tregor-jeu-3d.webp` (chemin à donner après le nom du script).
- `images.py` : lecture et écriture d'images, utilisé par les autres.

Les textures viennent des originaux 4K rangés dans `sources/tregor-cinema/` ; les formes sont calculées sur les dessins de la carte 2D.
Ils utilisent le Python de Blender, et `cwebp`/`dwebp` :

```bash
/Applications/Blender.app/Contents/Resources/5.0/python/bin/python3.11 survivre-a-la-nuit/blender/construire_taupe.py
```
