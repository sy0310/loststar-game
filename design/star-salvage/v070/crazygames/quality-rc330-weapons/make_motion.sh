#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
crop='crop=132:88:44:36'
ffmpeg -v error -y -framerate 24 -i "$frames/old-repairpod/%04d.png" \
    -framerate 24 -i "$frames/a-repairpod/%04d.png" -framerate 24 -i "$frames/b-repairpod/%04d.png" \
    -loop 1 -i "$frames/repair-header.png" \
    -filter_complex "[0:v]$crop,scale=330:220:flags=neighbor[old];[1:v]$crop,scale=330:220:flags=neighbor[a];[2:v]$crop,scale=330:220:flags=neighbor[b];[old][a][b]hstack=inputs=3[view];[3:v]fps=24,format=rgb24[title];[title][view]vstack=inputs=2[out]" \
    -map '[out]' -t 8 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/repairpod.mp4"
ffmpeg -v error -y -i "$media/repairpod.mp4" \
    -filter_complex 'fps=16,split[i][j];[i]palettegen=max_colors=144:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/repairpod.gif"
for tag in a b; do
    ffmpeg -v error -y -framerate 24 -i "$frames/$tag-repairpod/%04d.png" -t 8 -an \
        -vf 'crop=176:99:22:30,scale=640:360:flags=neighbor' \
        -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart "$root/previews/starter-repairpod-$tag.mp4"
done
