#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
python3 "$root/make_media.py" "$frames"
for variant in a b; do
    ffmpeg -v error -y -framerate 30 -i "$frames/$variant/%04d.png" -t 9 \
        -vf 'scale=360:360:flags=neighbor,pad=640:360:140:0' -an -c:v libx264 -pix_fmt yuv420p \
        -preset fast -crf 21 -movflags +faststart "$root/previews/starter-blade-$variant.mp4"
done
for view in orbit contact; do
    crop=null
    if [ "$view" = contact ]; then crop='crop=124:128:304:154,scale=372:384:flags=neighbor'; fi
    ffmpeg -v error -y -framerate 30 -i "$frames/old/%04d.png" -framerate 30 -i "$frames/a/%04d.png" \
        -framerate 30 -i "$frames/b/%04d.png" -loop 1 -i "$frames/$view-header.png" \
        -filter_complex "[0:v]$crop[x];[1:v]$crop[y];[2:v]$crop[z];[x][y][z]hstack=inputs=3[stills];[3:v]fps=30,format=rgb24[title];[title][stills]vstack=inputs=2[out]" \
        -map '[out]' -t 9 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/$view.mp4"
done
ffmpeg -v error -y -i "$media/orbit.mp4" -t 6 \
    -filter_complex 'fps=12,scale=1128:-2:flags=neighbor,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/orbit.gif"
ffmpeg -v error -y -i "$media/contact.mp4" -t 6 \
    -filter_complex 'fps=15,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/contact.gif"
