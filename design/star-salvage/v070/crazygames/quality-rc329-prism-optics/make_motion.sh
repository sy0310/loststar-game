#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
ffmpeg -v error -y -framerate 24 -i "$frames/old-prism/%04d.png" -framerate 24 -i "$frames/a-prism/%04d.png" \
    -framerate 24 -i "$frames/b-prism/%04d.png" -loop 1 -i "$frames/prism-header.png" \
    -filter_complex "[0:v][1:v][2:v]hstack=inputs=3[view];[3:v]fps=24,format=rgb24[title];[title][view]vstack=inputs=2[out]" \
    -map '[out]' -t 8 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/prism.mp4"
ffmpeg -v error -y -i "$media/prism.mp4" \
    -filter_complex 'fps=16,scale=1104:-2:flags=neighbor,split[i][j];[i]palettegen=max_colors=128:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/prism.gif"
for tag in a b; do
    ffmpeg -v error -y -framerate 24 -i "$frames/$tag-prism/%04d.png" -t 8 -an \
        -vf 'scale=640:360:force_original_aspect_ratio=decrease:flags=neighbor,pad=640:360:-1:-1' \
        -c:v libx264 -preset fast -crf 22 -pix_fmt yuv420p -movflags +faststart "$root/previews/starter-prism-$tag.mp4"
done
