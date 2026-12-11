#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
for weapon in prism gravity repairpod; do
    crop=null
    if [ "$weapon" = repairpod ]; then crop='crop=132:88:44:36,scale=330:220:flags=neighbor'; fi
    ffmpeg -v error -y -framerate 24 -i "$frames/old-$weapon/%04d.png" -framerate 24 -i "$frames/a-$weapon/%04d.png" \
        -framerate 24 -i "$frames/b-$weapon/%04d.png" -loop 1 -i "$frames/$weapon-header.png" \
        -filter_complex "[0:v]$crop[x];[1:v]$crop[y];[2:v]$crop[z];[x][y][z]hstack=inputs=3[stills];[3:v]fps=24,format=rgb24[title];[title][stills]vstack=inputs=2[out]" \
        -map '[out]' -t 8 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/$weapon.mp4"
    ffmpeg -v error -y -i "$media/$weapon.mp4" \
        -filter_complex 'fps=15,scale=1050:-2:flags=neighbor,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
        -loop 0 "$media/$weapon.gif"
    for variant in a b; do
        mkdir -p "$root/art/previews/$variant"
        ffmpeg -v error -y -framerate 24 -i "$frames/$variant-$weapon/%04d.png" -t 8 -an \
            -vf 'scale=640:360:force_original_aspect_ratio=decrease:flags=neighbor,pad=640:360:-1:-1' \
            -c:v libx264 -preset fast -crf 22 -pix_fmt yuv420p -movflags +faststart "$root/art/previews/$variant/starter-$weapon.mp4"
    done
done
