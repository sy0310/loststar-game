#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
shots=$1
media="$root/review/media"
python3 "$root/make_media.py" "$@"
ffmpeg -v error -y -framerate 24 -i "$shots/old-rail/%04d.png" -framerate 24 -i "$shots/a-rail/%04d.png" \
    -framerate 24 -i "$shots/b-rail/%04d.png" -loop 1 -i "$shots/ev01-header.png" \
    -filter_complex '[0:v]split[of][oc];[1:v]split[af][ac];[2:v]split[bf][bc];[of]scale=426:240:flags=neighbor[o1];[af]scale=426:240:flags=neighbor[a1];[bf]scale=426:240:flags=neighbor[b1];[oc]crop=610:202:572:266,scale=426:142:flags=neighbor[o2];[ac]crop=610:202:572:266,scale=426:142:flags=neighbor[a2];[bc]crop=610:202:572:266,scale=426:142:flags=neighbor[b2];[o1][a1][b1]hstack=inputs=3[full];[o2][a2][b2]hstack=inputs=3[zoom];[3:v]fps=24,format=rgb24[title];[title][full][zoom]vstack=inputs=3[out]' \
    -map '[out]' -t 10 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/ev01.mp4"
ffmpeg -v error -y -i "$media/ev01.mp4" \
    -filter_complex 'fps=16,split[i][j];[i]palettegen=max_colors=112:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
    -loop 0 "$media/ev01.gif"
for tag in a b; do
    ffmpeg -v error -y -framerate 24 -i "$shots/$tag-rail/%04d.png" -t 10 -an \
        -vf 'scale=640:360:flags=neighbor' \
        -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart "$root/previews/piercebeam-$tag.mp4"
done
