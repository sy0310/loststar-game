#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
shots=$1
media="$root/review/media"
python3 "$root/make_media.py" "$@"
ffmpeg -v error -y -framerate 24 -i "$shots/old/%04d.png" -framerate 24 -i "$shots/a/%04d.png"   -framerate 24 -i "$shots/b/%04d.png" -loop 1 -i "$shots/header.png"   -filter_complex '[0:v]split[o][oc];[1:v]split[a][ac];[2:v]split[b][bc];[o]scale=396:224:flags=neighbor[of];[a]scale=396:224:flags=neighbor[af];[b]scale=396:224:flags=neighbor[bf];[oc]crop=580:356:350:181,scale=396:244:flags=neighbor[od];[ac]crop=580:356:350:181,scale=396:244:flags=neighbor[ad];[bc]crop=580:356:350:181,scale=396:244:flags=neighbor[bd];[of][af][bf]hstack=inputs=3[full];[od][ad][bd]hstack=inputs=3[detail];[3:v]fps=24,format=rgb24[title];[title][full][detail]vstack=inputs=3[out]'   -map '[out]' -t 11 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/ev02.mp4"
ffmpeg -v error -y -i "$media/ev02.mp4"   -filter_complex 'fps=15,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer'   -loop 0 "$media/ev02.gif"
ffmpeg -v error -y -i "$media/ev02.mp4"   -filter_complex 'fps=12,scale=891:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors=80:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle'   -loop 0 "$media/ev02-light.gif"
ffmpeg -v error -y -i "$media/ev02.mp4" -t 1.75   -filter_complex 'fps=15,crop=1188:244:0:278,split[i][j];[i]palettegen=max_colors=96:stats_mode=diff[p];[j][p]paletteuse=dither=bayer'   -loop 0 "$media/idle.gif"
for tag in a b; do
  ffmpeg -v error -y -framerate 24 -i "$shots/$tag/%04d.png" -t 11 -an     -vf 'scale=640:360:flags=neighbor' -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart     "$root/previews/hunterswarm-$tag.mp4"
done
