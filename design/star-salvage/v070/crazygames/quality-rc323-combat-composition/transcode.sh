#!/bin/sh
# Encode the paired browser-frame sequence without scaling either gameplay pane.
set -eu
frames=$1
output=$2
mkdir -p "$output"
ffmpeg -y -v error -framerate 24 -i "$frames/%03d.png" -c:v libx264 -crf 18 -preset fast   -pix_fmt yuv420p -movflags +faststart "$output/composition.mp4"
ffmpeg -y -v error -framerate 24 -i "$frames/%03d.png"   -vf 'fps=16,split[a][b];[a]palettegen=max_colors=80[p];[b][p]paletteuse=dither=bayer:bayer_scale=4'   -loop 0 "$output/composition.gif"
