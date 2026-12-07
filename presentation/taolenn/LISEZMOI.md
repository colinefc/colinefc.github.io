# Présentation Taolenn

Vidéo et mockups du projet Taolenn (UX R3.09), réalisés à partir des exports Figma.
Les écrans ne sont jamais redessinés : ils sont placés, recadrés ou mis à l'échelle (jamais agrandis au-delà de leur export).

## Dossiers

- `exports/video/` : `taolenn-presentation.mp4` (H.264, compatible partout), `.webm` (VP9, plus léger) et l'image d'aperçu (`-poster`).
- `exports/mockups/png/` : masters sans perte · `webp/` : pour le site · `jpg/` : pour Behance, PDF, réseaux.
- `source/` : de quoi tout refaire (scène animée, compositions, serveur, encodage).
- Les versions web (MP4, WebM, poster, WebP et JPG) sont aussi copiées dans `img/projects/taolenn/`.

## Mockups

| Fichier | Format | Usage conseillé |
|---|---|---|
| `taolenn-hero` | 1600 × 1000 (16:10) | Carte du manège, bannière de la page projet |
| `taolenn-gros-plan` | 1600 × 1000 | Bloc « UI » de la page projet |
| `taolenn-parcours` | 2400 × 1000 | Parcours utilisateur en pleine largeur |
| `taolenn-pages-longues` | 1080 × 1350 (4:5) | Structure des pages, Instagram / Behance |
| `taolenn-identite` | 1080 × 1080 | Visuel d'identité, réseaux |
| `taolenn-wireframe-maquette` | 1240 × 1090 | Accueil en wireframe puis en maquette (bloc Generation) |

## Écrans détourés et téléphone réaliste

Les exports Figma avaient dans leurs coins le fond du canevas Figma (#1e1e1e, opaque) : un carré noir autour de chaque téléphone.
`source/detourer.html` (console : `detourer()`) le rend transparent (remplissage par diffusion depuis les bords + bord anti-crénelé recalculé)
et écrit les PNG dans `exports/ecrans-detoures/`, copiés ensuite dans `img/projects/scenes-ltc/` (la v1 garde ses originaux).
Dans la vidéo et les mockups, seul l'écran intérieur est utilisé, posé dans un téléphone dessiné (`dessinerEcran()` dans `commun.js` : coque, boutons latéraux, ombre).

## Refaire un export

1. Lancer le serveur `taolenn-render` (dans `.claude/launch.json`, ou `node presentation/taolenn/source/server.mjs` depuis `portfolio-v2`).
2. Vidéo : ouvrir `http://localhost:8766/presentation/taolenn/source/video.html` (bouton Lecture pour l'aperçu),
   puis dans la console : `rendre()` → les images arrivent dans `frames/`. Ensuite : `bash source/encoder.sh`.
3. Mockups : ouvrir `…/source/mockups.html`, puis dans la console : `rendreTout()` (ou `rendreUn("nom")` pour un seul visuel).
   Conversion WebP/JPG : voir la commande dans l'historique ou relancer ffmpeg comme dans `encoder.sh`.

Outils (installés seulement dans `source/node_modules`, hors du site) : `ffmpeg-static` (encodage). `playwright-core` est installé mais inutilisé : Chrome sans interface est bloqué par le bac à sable, le rendu se fait donc dans le navigateur.
Le dossier `frames/` (≈ 90 Mo) est supprimé après encodage : il se régénère avec `rendre()`.

## Storyboard final (14,3 s, 30 i/s)

| Temps | Plan |
|---|---|
| 0 → 1,75 s | Les deux points apparaissent, l'anneau se trace : l'icône se forme |
| 1,75 → 3,1 s | L'icône devient le « O » du logotype ; le point bas tourne d'un quart de tour jusqu'à sa place entre L et E ; les lettres sortent du O |
| 3,2 → 4 s | Le logotype rejoint le coin haut gauche (signature) |
| 3,6 → 6,2 s | Accueil personnalisé : la page défile jusqu'aux catégories |
| 6,2 → 8 s | Carte des salles : léger zoom |
| 8 → 10,8 s | Fiche Tartuffe : défilement jusqu'à l'accessibilité et la galerie |
| 10,8 → 12,6 s | Confirmation : l'anneau du logo glisse derrière le téléphone |
| 12,6 → 14,3 s | Outro : logotype au centre + « UX/UI design · BUT MMI · 2026 » |
