#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
clips=$1
output="$root/review/motion"
mkdir -p "$output"
python3 "$root/make_review.py" --headers "$clips"
for weapon in missile blade shield; do
    duration=5.55
    if [ "$weapon" = shield ]; then duration=12.15; fi
    view=crop=420:296:443:220
    if [ "$weapon" = blade ]; then view=crop=536:486:372:116,scale=420:296:force_original_aspect_ratio=decrease,pad=420:296:-1:-1; fi
    ffmpeg -hide_banner -loglevel error -y \
        -ss 1.05 -i "$clips/old-$weapon.webm" \
        -ss 1.05 -i "$clips/a-$weapon.webm" \
        -ss 1.05 -i "$clips/b-$weapon.webm" \
        -loop 1 -i "$clips/$weapon-header.png" \
        -filter_complex "[0:v]fps=20,$view[x];[1:v]fps=20,$view[y];[2:v]fps=20,$view[z];[x][y][z]hstack=inputs=3:shortest=1[play];[3:v]fps=20,format=yuv420p[title];[title][play]vstack=inputs=2:shortest=1[out]" \
        -map '[out]' -t "$duration" -an -c:v libx264 -preset fast -crf 20 -pix_fmt yuv420p -movflags +faststart "$output/$weapon.mp4"
    ffmpeg -hide_banner -loglevel error -y -i "$output/$weapon.mp4" \
        -filter_complex 'fps=14,scale=1050:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors=80:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
        -loop 0 "$output/$weapon.gif"
done
