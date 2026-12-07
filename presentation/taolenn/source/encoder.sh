#!/bin/bash
# Assemble les images de frames/ en vidéos pour le portfolio.
#  - MP4 H.264 : lu partout (Safari, iPhone…). yuv420p = format de couleur compatible ; faststart = lecture avant la fin du téléchargement
#  - WebM VP9 : plus léger, pour les navigateurs qui le préfèrent
#  - poster : image affichée avant la lecture (attribut poster de <video>)
# Lancement depuis ce dossier : bash encoder.sh
set -e
cd "$(dirname "$0")/.."
FF=source/node_modules/ffmpeg-static/ffmpeg
OUT=exports/video
mkdir -p "$OUT"

$FF -hide_banner -loglevel warning -y -framerate 30 -i frames/%04d.png \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$OUT/taolenn-presentation.mp4"

$FF -hide_banner -loglevel warning -y -framerate 30 -i frames/%04d.png \
  -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -pix_fmt yuv420p "$OUT/taolenn-presentation.webm"

# Poster : l'écran « fiche spectacle » (frame à 10 s)
$FF -hide_banner -loglevel warning -y -i frames/0300.png -frames:v 1 -update 1 -q:v 3 "$OUT/taolenn-presentation-poster.jpg"
$FF -hide_banner -loglevel warning -y -i frames/0300.png -frames:v 1 -update 1 -c:v libwebp -quality 82 "$OUT/taolenn-presentation-poster.webp"

ls -lh "$OUT"
