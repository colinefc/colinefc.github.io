#!/bin/bash
# Assemble les images de frames/ en vidéos (même réglages que presentation/taolenn/source/encoder.sh).
#  - MP4 H.264 : lu partout (Safari, iPhone, Instagram). yuv420p = couleurs compatibles ; faststart = lecture immédiate
#  - WebM VP9 (16:9 seulement) : plus léger, pour le site
#  - poster : image de fin (logo + phrase), pour l'attribut poster de <video>
# ffmpeg vient de presentation/taolenn/source/node_modules (déjà installé, rien à ajouter).
# Lancement : bash presentation/ale/source/encoder.sh
set -e
cd "$(dirname "$0")/.."
FF=../taolenn/source/node_modules/ffmpeg-static/ffmpeg
OUT=exports/video
mkdir -p "$OUT"

for F in 16x9 9x16; do
  $FF -hide_banner -loglevel warning -y -framerate 30 -i frames/$F/%04d.png \
    -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart "$OUT/ale-reel-$F.mp4"
done

$FF -hide_banner -loglevel warning -y -framerate 30 -i frames/16x9/%04d.png \
  -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -pix_fmt yuv420p "$OUT/ale-reel-16x9.webm"

# Poster : première image (logo sur vert) : pas de saut quand la lecture démarre
for F in 16x9 9x16; do
  $FF -hide_banner -loglevel warning -y -i frames/$F/0000.png -frames:v 1 -update 1 -q:v 3 "$OUT/ale-reel-$F-poster.jpg"
done
$FF -hide_banner -loglevel warning -y -i frames/16x9/0000.png -frames:v 1 -update 1 -c:v libwebp -quality 82 "$OUT/ale-reel-16x9-poster.webp"

ls -lh "$OUT"
