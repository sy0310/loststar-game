"""Encode complete engine-rendered frame sequences with their HUD at the recorded clock rate."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import shutil
import subprocess

ROOT=Path(__file__).parent
MEDIA=ROOT/"review/media"


def run(*args):
    subprocess.run(["ffmpeg","-y","-hide_banner","-loglevel","error","-filter_complex_threads","1",
                    "-threads","2",*map(str,args)],check=True)


def encode(source,dest,make_still=True):
    frames=sorted(source.glob("[0-9][0-9][0-9][0-9].png"))
    if len(frames)!=264 or frames[0].name!="0000.png" or frames[-1].name!="0263.png":
        raise ValueError(f"Incomplete 11-second capture {source} ({len(frames)} frames)")
    template=source/"%04d.png"
    run("-framerate",24,"-i",template,"-an","-c:v","libx264","-threads",2,
        "-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-crf",21,"-preset","fast","-pix_fmt","yuv420p",
        "-movflags","+faststart",dest.with_suffix(".mp4"))
    run("-framerate",24,"-i",template,"-filter_complex",
        "[0:v]fps=16,scale='min(640,iw)':-1:flags=area,split[a][b];"
        "[a]palettegen=max_colors=120:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
        "-loop",0,dest.with_suffix(".gif"))
    if make_still:
        shutil.copyfile(frames[28],dest.with_suffix(".png"))


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("capture",type=Path)
    cli.add_argument("scene",nargs="+")
    cli.add_argument("--prefix",default="")
    args=cli.parse_args()
    MEDIA.mkdir(parents=True,exist_ok=True)
    tasks=[(args.capture/f"{scene}-{width}",MEDIA/f"{args.prefix}{scene}-{width}")
           for scene in args.scene for width in (1280,821)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda task:encode(*task),tasks))
