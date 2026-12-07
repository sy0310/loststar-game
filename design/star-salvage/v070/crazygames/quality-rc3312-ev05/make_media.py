"""Compose the comparison from paired, synchronized production canvas captures."""
import argparse
from functools import lru_cache
import json
from math import ceil
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
DARK, ICE, MUTED="#101825","#f1f4fa","#afc2d6"
BUILDS=(("old","RC3.3.11 B"),("a","RC3.3.12 B 精修"))
CROP=(238,66,673,450)


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def text(im,x,y,label,size=18,color=ICE):
    ImageDraw.Draw(im).text((x,y),label,font=font(size),fill=color)


def frame(file,size=None,crop=None):
    with Image.open(file) as raw:
        result=raw.convert("RGB")
    if crop:
        result=result.crop(crop)
    return result.resize(size,Image.Resampling.NEAREST) if size else result


def source(folder,tag,i):
    return folder/tag/f"{i:04}.png"


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def video(directory,target,resize=None):
    filter_args=["-vf",f"scale={resize}:360:flags=neighbor"] if resize else []
    ffmpeg("-framerate",12,"-i",directory/"%04d.png","-t",11,"-an",*filter_args,
           "-c:v","libx264","-preset","fast","-crf",18,"-threads",2,"-pix_fmt","yuv420p",
           "-movflags","+faststart",target)


def gif(movie,target,width,colors):
    ffmpeg("-i",movie,"-filter_complex_threads",2,"-filter_complex",
           f"scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,target)


def comparison(folder,scratch):
    rendered=scratch/"compare-frames"
    rendered.mkdir(exist_ok=True)
    for i in range(132):
        image=Image.new("RGB",(1060,802),DARK)
        for index,(tag,label) in enumerate(BUILDS):
            x=8+530*index
            text(image,x,4,label,20)
            shot=source(folder,tag,i)
            image.paste(frame(shot,(510,287)),(x,32))
            text(image,x,323,"同帧轨道与切中近景",15,MUTED)
            image.paste(frame(shot,(510,450),CROP),(x,347))
        image.save(rendered/f"{i:04}.png",compress_level=1)
    video(rendered,MEDIA/"ev05.mp4")
    gif(MEDIA/"ev05.mp4",MEDIA/"ev05-full.gif",1060,96)
    gif(MEDIA/"ev05.mp4",MEDIA/"ev05.gif",840,76)
    video(folder/"a",ROOT/"previews/spiralsaw.mp4",640)
    evidence=json.loads((folder/"ev05-film-chrome.json").read_text())["rows"][0]
    passes=[event["time"] for event in evidence["events"]["contacts"] if 98.25<event["time"]<98.8]
    contact_frame=ceil((passes[0]-96-1/24)*12)
    frames=((12,"五刃巡航"),(contact_frame,"真实切中瞬间"),(75,"移动中的五刃"))
    image=Image.new("RGB",(1060,1136),DARK)
    for index,(tag,label) in enumerate(BUILDS):
        x=8+530*index
        text(image,x,5,label,21)
        for row,(i,caption) in enumerate(frames):
            y=40+365*row
            text(image,x,y,caption,17,MUTED)
            image.paste(frame(source(folder,tag,i),(380,336),CROP),(x+65,y+22))
    image.save(MEDIA/"ev05.png",optimize=True)


def dense(folder,scratch):
    rendered=scratch/"dense-frames"
    rendered.mkdir(exist_ok=True)
    for i in range(132):
        image=Image.new("RGB",(844,410),DARK)
        for index,(tag,label) in enumerate(BUILDS):
            x=4+422*index
            text(image,x,5,label+" · 密集场景",16)
            image.paste(frame(source(folder,tag,i),(412,364),CROP),(x,30))
        image.save(rendered/f"{i:04}.png",compress_level=1)
    video(rendered,scratch/"dense.mp4")
    gif(scratch/"dense.mp4",MEDIA/"ev05-dense.gif",740,72)


def protect(folder):
    game=(258,180,1020,592)
    fixtures=("lv1","lv5","fusion")
    for name in fixtures:
        a=frame(folder/f"old-{name}.png",crop=game)
        b=frame(folder/f"a-{name}.png",crop=game)
        assert ImageChops.difference(a,b).getbbox() is None,name
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":fixtures,"region":game,"differentPixels":0,
    },indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","dense","protect"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="protect":
        protect(args.capture)
    else:
        {"compare":comparison,"dense":dense}[args.job](args.capture,args.scratch)
