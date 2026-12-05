#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
base=$1
new=$2
output="$root/review/media"
mkdir -p "$output"
python3 "$root/make_evidence.py" --headers "$new"
for item in blade shield; do
    duration=5.5
    crop='crop=522:468:379:133,scale=480:402:force_original_aspect_ratio=decrease,pad=480:402:-1:-1'
    if [ "$item" = shield ]; then
        duration=12.1
        crop='crop=208:174:536:280,scale=480:402:flags=neighbor'
    fi
    ffmpeg -v error -y -ss 1.05 -i "$base/b-$item.webm" -ss 1.05 -i "$new/a-$item.webm" \
        -loop 1 -i "$new/$item-header.png" \
        -filter_complex "[0:v]fps=20,$crop[left];[1:v]fps=20,$crop[right];[left][right]hstack=inputs=2:shortest=1[play];[2:v]fps=20,format=yuv420p[banner];[banner][play]vstack=inputs=2:shortest=1[out]" \
        -map '[out]' -t "$duration" -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$output/$item.mp4"
    ffmpeg -v error -y -i "$output/$item.mp4" \
        -filter_complex 'fps=16,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer' \
        -loop 0 "$output/$item.gif"
done
