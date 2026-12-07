# Présentation Kpler

Hero paysage (16:9) de `project-kpler.html`, adapté de l'affiche APAC Insight Forum 2026 (version sombre).
Rien n'est redessiné : cercles, titre, textes et logo sont découpés dans l'export de l'affiche et replacés.

## Dossiers

- `source/assets/apac1.png` : export de l'affiche (3508 × 4961), copié de l'ancien portfolio.
- `source/hero.html` : la composition (canvas 2400 × 1350).
- `exports/kpler-hero.png` : master sans perte. La version web est `img/projects/kpler/kpler-hero.webp` (1920 × 1080).

## Refaire l'export

1. Lancer le serveur `kpler-render` (`.claude/launch.json`, ou `node presentation/kpler/source/server.mjs` depuis `portfolio-v2`).
2. Ouvrir `http://localhost:8769/presentation/kpler/source/hero.html`, puis dans la console : `rendre()`.
3. Conversion WebP :
   `cwebp -q 82 -resize 1920 1080 presentation/kpler/exports/kpler-hero.png -o img/projects/kpler/kpler-hero.webp`

## Logo

`rendreLogo()` (même page, console) découpe le logo kpler en bas de l'affiche et rend le bleu nuit transparent
→ `exports/kpler-logo.png`, puis :
`cwebp -q 90 -alpha_q 100 presentation/kpler/exports/kpler-logo.png -o img/projects/kpler/kpler-logo.webp`
