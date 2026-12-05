#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
for item in prism gravity repairpod; do
    crop=null
    if [ "$item" = repairpod ]; then crop='crop=132:88:44:36,scale=330:220:flags=neighbor'; fi
    ffmpeg -v error -y -framerate 24 -i "$frames/old-$item/%04d.png" -framerate 24 -i "$frames/a-$item/%04d.png" \
        -loop 1 -i "$frames/$item-header.png" \
        -filter_complex "[0:v]$crop[old];[1:v]$crop[new];[old][new]hstack=inputs=2[view];[2:v]fps=24,format=rgb24[title];[title][view]vstack=inputs=2[out]" \
        -map '[out]' -t 8 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/$item.mp4"
    ffmpeg -v error -y -i "$media/$item.mp4" \
        -filter_complex 'fps=15,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
        -loop 0 "$media/$item.gif"
    preview=null
    if [ "$item" = repairpod ]; then preview=crop=176:99:22:30; fi
    ffmpeg -v error -y -framerate 24 -i "$frames/a-$item/%04d.png" -t 8 -an \
        -vf "$preview,scale=640:360:force_original_aspect_ratio=decrease:flags=neighbor,pad=640:360:-1:-1" \
        -c:v libx264 -preset fast -crf 22 -pix_fmt yuv420p -movflags +faststart "$root/previews/starter-$item.mp4"
done
