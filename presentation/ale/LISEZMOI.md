# Reel Alé

Reel de 7,5 s (30 i/s) monté en **cuts francs** : aucun fondu, aucun volet. Fabriqué avec les vrais tracés vectoriels
(`img/projects/ale/ale-logo.svg`, les 4 plantes) et la photo de la gamme. Même méthode que `presentation/taolenn`.

## Fichiers

- `exports/video/ale-reel-16x9.mp4` (1920 × 1080) : portfolio, Behance, LinkedIn.
- `exports/video/ale-reel-16x9.webm` : version plus légère, utilisée sur `project-ale.html` (copiée dans `img/projects/ale/`).
- `exports/video/ale-reel-9x16.mp4` (1080 × 1920) : stories et reels Instagram, TikTok.
- `exports/video/*-poster.jpg / .webp` : dernier plan (logo + phrase), comme miniature.
- `exports/photos/` : photos de la Baie de Somme (Wikimedia Commons) et leurs crédits (`CREDITS.md`).
- `source/` : le montage (`video.html`), le serveur local (`server.mjs`) et l'encodage (`encoder.sh`).

## Montage

| Temps | Plan |
|---|---|
| 0 → 1,4 s | Logo jaune pâle sur vert, l'algue ondule |
| 1,4 → 2,6 s | Les 3 autres déclinaisons (vert, noir, blanc), 0,4 s chacune |
| 2,6 → 4,6 s | Fucus, laminaire, varech, salicorne : une plante par plan |
| 4,6 → 6,2 s | La gamme à plat |
| 6,2 → 7,5 s | Logo + « Natural cosmetics made in the Baie de Somme » |

Dans chaque plan, seul un lent zoom avant (1 → 1,04) fait vivre l'image ; le cut le remet à zéro, ce qui donne le rythme.

## Refaire un export

1. Lancer le serveur `ale-render` (dans `.claude/launch.json`, ou `node presentation/ale/source/server.mjs` depuis `portfolio-v2`).
2. Ouvrir `http://localhost:8768/presentation/ale/source/video.html?format=16x9`
   (bouton Lecture pour l'aperçu), puis dans la console : `rendre()`. Ne pas cliquer dans la page pendant le rendu.
3. Même chose avec `?format=9x16`.
4. `bash presentation/ale/source/encoder.sh`, puis supprimer `frames/` (se régénère).
5. Recopier `ale-reel-16x9.mp4/.webm` et `ale-reel-16x9-poster.webp` (renommé `ale-reel-poster.webp`) dans `img/projects/ale/`.

Pour changer la phrase de fin (en français pour Instagram par exemple) : constante `TEXTE` en haut du script de `video.html`.
Pour changer l'ordre ou la durée des plans : tableau `PLANS` (chaque plan dit quand il finit).
