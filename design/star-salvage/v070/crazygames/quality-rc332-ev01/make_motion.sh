#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
shots=$1
media="$root/review/media"
python3 "$root/make_media.py" "$@"
ffmpeg -v error -y -framerate 24 -i "$shots/old-rail/%04d.png" -framerate 24 -i "$shots/a-rail/%04d.png" \
    -loop 1 -i "$shots/ev01-header.png" \
    -filter_complex '[0:v]split[of][oc];[1:v]split[af][ac];[of]scale=600:338:flags=neighbor[o1];[af]scale=600:338:flags=neighbor[a1];[oc]crop=566:182:568:278,scale=600:192:flags=neighbor[o2];[ac]crop=566:182:568:278,scale=600:192:flags=neighbor[a2];[o1][a1]hstack=inputs=2[full];[o2][a2]hstack=inputs=2[zoom];[2:v]fps=24,format=rgb24[title];[title][full][zoom]vstack=inputs=3[out]' \
    -map '[out]' -t 10 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/ev01.mp4"
ffmpeg -v error -y -i "$media/ev01.mp4" \
    -filter_complex 'fps=15,scale=1100:-2:flags=neighbor,split[i][j];[i]palettegen=max_colors=104:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/ev01.gif"
ffmpeg -v error -y -framerate 24 -i "$shots/a-rail/%04d.png" -t 10 -an \
    -vf 'scale=640:360:flags=neighbor' -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart "$root/previews/piercebeam.mp4"
