# Séance de minuit (Midnight Screening)

Jeu 3D autonome (Three.js, sans étape de compilation). Rien n'est partagé avec le reste du portfolio : tout le dossier peut être déplacé.

## Tester
Depuis `portfolio-v2`, il faut un serveur local (les modules JavaScript ne s'ouvrent pas par double-clic) :

```bash
python3 -m http.server 8765
```

- Jeu entier : `http://localhost:8765/survivre-a-la-nuit/`
- Un seul monstre : ajouter `?monstre=2` (taupe) ou `?monstre=3` (chenille).
- Langue : `?lang=fr` ou `?lang=en`. Sans rien, le jeu suit la langue du navigateur.

## Où modifier quoi
- **Difficulté, durées, couleurs** : `js/reglages.js`
- **Textes, en français et en anglais** : `js/textes.js` (le message de vœux est dans `gagne`)
- **Références de films** (après les vœux) : `js/references.js` pour les textes, `js/generique.js` pour l'affichage, `img/references/` pour les images (format 8:5, tirées des planches de recherche)
- **Un monstre** : `js/monstres/` (un fichier chacun, avec le déroulé du combat en tête)
- **Sons** : `js/son.js` (tout est fabriqué par le code)
- **Écrans et boutons** : `css/jeu.css`
- **Modèles 3D** : voir `blender/LISEZMOI.md`

## Crédits
Dessins, animations et univers : Coline Fernandez-Curiel. Three.js : licence MIT (`js/vendor/three-LICENSE.txt`). Police des titres : Trickster, fonderie Velvetyne, licence libre SIL OFL (voir `fonts/LICENCES.txt`). Texte courant : serif de livre du système (Iowan, Palatino ou Georgia).
