#!/bin/bash
# Assemble les images de frames/ en vidéos pour le portfolio (même réglages que Taolenn).
#  - MP4 H.264 : lu partout (Safari, iPhone…). yuv420p = couleurs compatibles ; faststart = lecture pendant le téléchargement
#  - WebM VP9 : plus léger
#  - poster : image affichée avant la lecture (attribut poster de <video>)
# ffmpeg est celui déjà installé pour Taolenn (pas de nouvelle dépendance).
# Lancement depuis ce dossier : bash encoder.sh
set -e
cd "$(dirname "$0")/.."
FF=../taolenn/source/node_modules/ffmpeg-static/ffmpeg
OUT=exports/video
mkdir -p "$OUT"

$FF -hide_banner -loglevel warning -y -framerate 30 -i frames/%04d.jpg \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -movflags +faststart "$OUT/abc-books-presentation.mp4"

$FF -hide_banner -loglevel warning -y -framerate 30 -i frames/%04d.jpg \
  -c:v libvpx-vp9 -b:v 0 -crf 38 -row-mt 1 -pix_fmt yuv420p "$OUT/abc-books-presentation.webm"

# Poster : la double page Y·Z (frame à 12,5 s), sans visage d’enfant
$FF -hide_banner -loglevel warning -y -i frames/0375.jpg -frames:v 1 -update 1 -q:v 3 "$OUT/abc-books-presentation-poster.jpg"
$FF -hide_banner -loglevel warning -y -i frames/0375.jpg -frames:v 1 -update 1 -c:v libwebp -quality 82 "$OUT/abc-books-presentation-poster.webp"

ls -lh "$OUT"
