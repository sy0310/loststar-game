#!/bin/sh
# Preserve full-field originals and use a center crop for the chat-size GIF.
set -eu
source_dir=$1
target=$2
mkdir -p "$target"
for weapon in cannon drone arc; do
  cp "$source_dir/$weapon.webm" "$target/$weapon-original.webm"
  ffmpeg -v error -y -i "$source_dir/$weapon.webm" -map 0:v -c:v libx264 -preset fast -crf 17 \
    -pix_fmt yuv420p -movflags +faststart "$target/$weapon.mp4"
  ffmpeg -v error -y -ss 1.05 -i "$source_dir/$weapon.webm" \
    -vf 'fps=13,crop=680:420:335:160,split[s0][s1];[s0]palettegen=max_colors=72[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3' \
    -loop 0 "$target/$weapon.gif"
done
if [ "$#" -eq 4 ]; then
  starters=$3
  previews=$4
  mkdir -p "$previews"
  for weapon in cannon drone arc; do
    ffmpeg -v error -y -ss 1.15 -i "$starters/$weapon.webm" -t 5.2 -an \
      -vf 'crop=720:404:300:155,scale=640:360:flags=neighbor,setsar=1' \
      -c:v libx264 -preset fast -crf 24 -pix_fmt yuv420p -movflags +faststart "$previews/starter-$weapon.mp4"
  done
fi
