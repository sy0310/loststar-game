#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
ffmpeg -v error -y -framerate 24 -i "$frames/old-gravity/%04d.png" -framerate 24 -i "$frames/a-gravity/%04d.png" \
    -loop 1 -i "$frames/gravity-header.png" \
    -filter_complex '[0:v][1:v]hstack=inputs=2[view];[2:v]fps=24,format=rgb24[title];[title][view]vstack=inputs=2[out]' \
    -map '[out]' -t 8 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/gravity.mp4"
ffmpeg -v error -y -i "$media/gravity.mp4" \
    -filter_complex 'fps=15,split[i][j];[i]palettegen=max_colors=144:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/gravity.gif"
ffmpeg -v error -y -framerate 24 -i "$frames/a-gravity/%04d.png" -t 8 -an \
    -vf 'scale=640:360:force_original_aspect_ratio=decrease:flags=neighbor,pad=640:360:-1:-1' \
    -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart "$root/previews/starter-gravity.mp4"
