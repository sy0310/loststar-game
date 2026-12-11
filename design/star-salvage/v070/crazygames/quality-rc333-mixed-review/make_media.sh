#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
frames=$1
media="$root/review/media"
for group in group-1 group-2; do
    ffmpeg -v error -y -framerate 24 -i "$frames/$group-1280/%04d.png" \
        -frames:v 288 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/$group.mp4"
    frame=0025
    if [ "$group" = group-2 ]; then frame=0258; fi
    for width in 1280 821; do
        cp "$frames/$group-$width/$frame.png" "$media/$group-$width.png"
    done
done
python3 "$root/verify_evidence.py" --record-media
