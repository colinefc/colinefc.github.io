# Reel Alé

Reel de 19,5 s (30 i/s), lent et posé, monté en **cuts francs** : aucun fondu, aucun volet. Textes en Geist Mono, la police de la marque (`source/fonts/`, licence OFL). Fabriqué avec les vrais tracés vectoriels
(`img/projects/ale/ale-logo.svg`, les 4 plantes) et la photo de la gamme. Même méthode que `presentation/taolenn`.

## Fichiers

- `exports/video/ale-reel-16x9.mp4` (1920 × 1080) : portfolio, Behance, LinkedIn.
- `exports/video/ale-reel-16x9.webm` : version plus légère, utilisée sur `project-ale.html` (copiée dans `img/projects/ale/`).
- `exports/video/ale-reel-9x16.mp4` (1080 × 1920) : stories et reels Instagram, TikTok.
- `exports/video/*-poster.jpg / .webp` : première image (logo sur vert), comme miniature : pas de saut au démarrage.
- `exports/photos/` : photos de la Baie de Somme (Wikimedia Commons) et leurs crédits (`CREDITS.md`).
- `source/` : le montage (`video.html`), le serveur local (`server.mjs`) et l'encodage (`encoder.sh`).

## Montage

| Temps | Plan |
|---|---|
| 0 → 3,2 s | Logo jaune pâle sur vert, l'algue ondule |
| 3,2 → 5,6 s | Logo vert sur jaune pâle |
| 5,6 → 12,8 s | Fucus, laminaire, varech, salicorne : 1,8 s chacune |
| 12,8 → 16 s | La gamme à plat |
| 16 → 19,5 s | Logo + « Natural cosmetics made in the Baie de Somme » |

Seules les versions vert / jaune pâle du logo sont dans le reel : le noir et blanc reste un usage technique.

Dans chaque plan, seul un lent zoom avant (1 → 1,03) fait vivre l'image ; le cut le remet à zéro, ce qui donne le rythme.

## Refaire un export

1. Lancer le serveur `ale-render` (dans `.claude/launch.json`, ou `node presentation/ale/source/server.mjs` depuis `portfolio-v2`).
2. Ouvrir `http://localhost:8768/presentation/ale/source/video.html?format=16x9`
   (bouton Lecture pour l'aperçu), puis dans la console : `rendre()`. Ne pas cliquer dans la page pendant le rendu.
3. Même chose avec `?format=9x16`.
4. `bash presentation/ale/source/encoder.sh`, puis supprimer `frames/` (se régénère).
5. Recopier `ale-reel-16x9.mp4/.webm` et `ale-reel-16x9-poster.webp` (renommé `ale-reel-poster.webp`) dans `img/projects/ale/`.

Pour changer la phrase de fin (en français pour Instagram par exemple) : constante `TEXTE` en haut du script de `video.html`.
La vidéo sert de hero à `project-ale.html` (lecture muette en boucle, bouton Pause).
Pour changer l'ordre ou la durée des plans : tableau `PLANS` (chaque plan dit quand il finit).
