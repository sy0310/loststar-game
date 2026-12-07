#!/bin/sh
set -eu
root=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)
shots=$1
media="$root/review/media"
python3 "$root/make_media.py" "$@"
ffmpeg -v error -y -framerate 12 -i "$shots/old-rail/%04d.png" -framerate 12 -i "$shots/a-rail/%04d.png"     -framerate 12 -i "$shots/b-rail/%04d.png" -loop 1 -i "$shots/header.png"     -filter_complex '[0:v]scale=1280:720:flags=neighbor,split[o][oc];[1:v]scale=1280:720:flags=neighbor,split[a][ac];[2:v]scale=1280:720:flags=neighbor,split[b][bc];[o]scale=380:214:flags=neighbor[of];[a]scale=380:214:flags=neighbor[af];[b]scale=380:214:flags=neighbor[bf];[oc]crop=700:410:286:155,scale=380:220:flags=neighbor[od];[ac]crop=700:410:286:155,scale=380:220:flags=neighbor[ad];[bc]crop=700:410:286:155,scale=380:220:flags=neighbor[bd];[of][af][bf]hstack=inputs=3[full];[od][ad][bd]hstack=inputs=3[detail];[3:v]fps=12,format=rgb24[title];[title][full][detail]vstack=inputs=3[out]'     -map '[out]' -t 11 -an -c:v libx264 -preset fast -crf 19 -pix_fmt yuv420p -movflags +faststart "$media/ev04.mp4"
ffmpeg -v error -y -i "$media/ev04.mp4"     -filter_complex 'fps=12,split[i][j];[i]palettegen=max_colors=92:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle'     -loop 0 "$media/ev04-full.gif"
ffmpeg -v error -y -i "$media/ev04.mp4"     -filter_complex 'fps=12,scale=900:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors=80:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle'     -loop 0 "$media/ev04.gif"
for tag in a b; do
    ffmpeg -v error -y -framerate 12 -i "$shots/$tag-rail/%04d.png" -t 11 -an         -vf 'scale=640:360:flags=neighbor' -c:v libx264 -preset fast -crf 21 -pix_fmt yuv420p -movflags +faststart         "$root/previews/meteorbarrage-$tag.mp4"
done
