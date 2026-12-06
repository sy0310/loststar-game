#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
shots=$1
media="$root/review/media"
python3 "$root/make_media.py" "$@"
ffmpeg -v error -y -framerate 24 -i "$shots/old-rail/%04d.png" -framerate 24 -i "$shots/a-rail/%04d.png"     -loop 1 -i "$shots/ev02-header.png"     -filter_complex '[0:v]split[o][oc];[1:v]split[n][nc];[o]scale=560:315:flags=neighbor[old];[n]scale=560:315:flags=neighbor[new];[oc]crop=558:338:362:196,scale=560:340:flags=neighbor[oldclose];[nc]crop=558:338:362:196,scale=560:340:flags=neighbor[newclose];[old][new]hstack[full];[oldclose][newclose]hstack[detail];[2:v]fps=24,format=rgb24[title];[title][full][detail]vstack=inputs=3,pad=iw:ih+1[out]'     -map '[out]' -t 10 -an -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p -movflags +faststart "$media/ev02.mp4"
ffmpeg -v error -y -i "$media/ev02.mp4"     -filter_complex 'fps=15,split[i][j];[i]palettegen=max_colors=112:stats_mode=diff[p];[j][p]paletteuse=dither=bayer'     -loop 0 "$media/ev02.gif"
ffmpeg -v error -y -framerate 24 -i "$shots/a-rail/%04d.png" -t 10 -an     -vf 'scale=640:360:flags=neighbor' -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart     "$root/previews/hunterswarm.mp4"
