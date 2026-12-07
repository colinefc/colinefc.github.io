# Présentation ABC books

Vidéo du livre qui s'ouvre et se feuillette, à partir des illustrations Procreate d'origine (`abc/pages/`), jamais retouchées : seulement recadrées au carré et réduites à 1200 px.

## Dossiers

- `source/pages/` : copies renommées par lettre (`a.jpg` … `z.jpg`, `couverture.jpg`, `quatrieme.jpg`). Les originaux restent dans `abc/pages/`.
- `source/livre.js` : le moteur du livre (page flip en perspective dessiné en bandes verticales), partagé par :
  - `source/video.html` : l'animation (seulement le minutage) ;
  - `source/mockups.html` : les trois mockups fixes (un tableau d'angles par mockup).
- `exports/video/` : `abc-books-presentation.mp4` (H.264), `.webm` (VP9) et le poster (`-poster.jpg/.webp`).
- `exports/mockups/` : les mockups PNG 1800 × 1125 (masters).
- Versions web dans `img/projects/abc-books/` : vidéo, poster, `abc-books-mockup-1/2/3.webp` (1600 × 1000), `abc-books-hero.webp` (carte du manège = mockup 3) et `abc-books-cover.webp` (carte de l'accueil, 1200 × 900 = mockup 3 recadré : `-vf "crop=1500:1125,scale=1200:900"`).
- Couleurs : fond rosé `FOND` (#f6e4df) et titre rouge foncé `ROUGE` (#8e1b1b) en tête de `livre.js`, à garder identiques à `.theme-abc` dans `css/style.css`.

## Mockups

| Fichier | Contenu |
|---|---|
| `abc-books-mockup-1` | Couverture et 4e de couverture (définition « Celeste ») côte à côte |
| `abc-books-mockup-2` | Double page G·H à plat |
| `abc-books-mockup-3` | O à gauche, P qui se soulève sur R |

Refaire : ouvrir `…/source/mockups.html` (`?m=2` pour l'aperçu d'un mockup), puis `await rendreTout()` dans la console, puis convertir en WebP 1600 × 1000 avec ffmpeg (`-vf scale=1600:1000 -c:v libwebp -quality 84`).

## Correspondance avec les fichiers Procreate

| Page | Fichier d'origine | Page | Fichier d'origine |
|---|---|---|---|
| couverture | Untitled_Artwork 53 | n | 30 |
| quatrieme (4e de couverture, définition) | 28 | o | 38 |
| a | 27 (31 = doublon non utilisé) | p | 52 |
| b | 26 | q | 40 |
| c | 54 | r | 41 |
| d | 29 | s | 51 |
| e | 48 | t | 36 |
| f | 47 | u | 34 |
| g | 45 | v | 37 |
| h | 46 | w | 42 |
| i | 33 | x | 35 |
| j | 44 | y | 50 |
| k | 43 | z | 32 |
| l | 39 | m | 49 |

## Refaire la vidéo

1. Lancer le serveur `abc-render` (dans `.claude/launch.json`, ou `node presentation/abc-books/source/server.mjs` depuis `portfolio-v2`).
2. Ouvrir `http://localhost:8767/presentation/abc-books/source/video.html` (bouton Lecture ou curseur pour l'aperçu, `?t=8.3` pour un instant précis).
3. Dans la console : `await rendre()` → 465 images JPEG dans `frames/` (≈ 140 Mo, 30 s).
4. `bash presentation/abc-books/source/encoder.sh` (ffmpeg de Taolenn, aucune dépendance en plus), puis copier `exports/video/*` dans `img/projects/abc-books/`.
5. Supprimer `frames/`.

Pour changer une page : remplacer le JPG dans `source/pages/` (carré, 1200 px), puis refaire 3 et 4.

## Storyboard (15,5 s, 30 i/s)

| Temps | Plan |
|---|---|
| 0 → 0,8 s | Le livre fermé monte doucement |
| 0,9 → 2,4 s | La couverture s'ouvre sur deux pages blanches, le livre se recentre |
| 3 → 4,2 s | La page blanche tourne : double page A·B |
| 5,2 → 6,3 s | C·D |
| 6,9 → 10,5 s | Feuilletage qui accélère, de E·F à W·X |
| 10,5 → 12 s | La dernière page ralentit et se pose : Y·Z |
| 12,9 → 15,5 s | Le livre recule, titre « ABC books » et « Illustration · Typographie · 2026 » |

Réglages utiles : `P` (taille des pages) et `D` (force de la perspective) en tête de `livre.js` ; `TOURS` (minutage de chaque page) dans `video.html`.
