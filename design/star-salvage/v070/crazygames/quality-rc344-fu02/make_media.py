"""Encode old and refined B from synchronized browser captures."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / "review/media"
TAGS = (("a","RC3.4.3 B · 上轮"), ("b","RC3.4.4 B · 精修"))
CASES = (("film","normal",84), ("dense","dense",60))
BACKGROUND = "#101827"
CROP = (211,28,699,484)


@lru_cache
def font(size):
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Unicode.ttf",size)


def text(image,x,y,label,size=18):
    ImageDraw.Draw(image).text((x,y),label,font=font(size),fill="#eef3fb")


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)


def raw(folder,tag,index):
    with Image.open(folder/tag/f"{index:04}.png") as frame:
        return frame.convert("RGB")


def gif(folder,target,width,fps,colors):
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-filter_complex_threads",2,"-filter_complex",
           f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];"
           "[j][p]paletteuse=dither=none:diff_mode=rectangle","-loop",0,target)


def compare(root,scratch):
    plate=Image.new("RGB",(1000,494),BACKGROUND)
    for col,(_,label) in enumerate(TAGS):
        text(plate,6+500*col,6,label)
    for job,name,still in CASES:
        folder=scratch/name
        folder.mkdir(parents=True,exist_ok=True)
        for i in range(264):
            panel=plate.copy()
            for col,(tag,_) in enumerate(TAGS):
                panel.paste(raw(root/job,tag,i).crop(CROP),(6+500*col,32))
            panel.save(folder/f"{i:04}.png",compress_level=0)
            if i==still:
                panel.save(MEDIA/f"fu02-{name}.png",optimize=True)
        gif(folder,MEDIA/f"fu02-{name}.gif",758,15,88)
        gif(folder,MEDIA/f"fu02-{name}-full.gif",1000,22,140)
    ffmpeg("-framerate",24,"-i",root/"film/b/%04d.png","-an","-vf","scale=640:360:flags=neighbor",
           "-c:v","libx264","-preset","fast","-b:v","570k","-maxrate","635k","-bufsize","720k",
           "-threads",2,"-pix_fmt","yuv420p","-movflags","+faststart",ROOT/"previews/blastwheel-refined.mp4")


def closeup(root):
    crops=(("film",84,(244,171,390,281),"普通敌群 · 实际切中"),
           ("dense",60,(523,167,669,277),"密集敌群 · 实际爆裂"))
    panel=Image.new("RGB",(600,538),BACKGROUND)
    for col,(tag,title) in enumerate(TAGS):
        x=5+300*col
        text(panel,x,5,title)
        for row,(job,frame,box,caption) in enumerate(crops):
            y=33+251*row
            text(panel,x,y,caption,15)
            image=raw(root/job,tag,frame).crop(box)
            panel.paste(image.resize((292,220),Image.Resampling.NEAREST),(x,y+22))
    panel.save(MEDIA/"fu02-near.png",optimize=True)


def evolution(root):
    plate=Image.new("RGB",(1080,346),BACKGROUND)
    with Image.open(root/"source/b-evo.png") as im:
        before=im.convert("RGB").crop(CROP)
    with Image.open(root/"film/b-card.png") as im:
        card=im.convert("RGB").crop((37,95,310,321))
    after=raw(root/"film","b",85).crop(CROP)
    for col,(image,label) in enumerate(((before,"融合前 · 已取得两件进化"),
            (card,"合法 Boss 奖励 · 实际选卡"),(after,"融合后 · 八刃接触爆破"))):
        x=6+360*col
        text(plate,x,6,label,16)
        image.thumbnail((348,307),Image.Resampling.NEAREST)
        plate.paste(image,(x+(348-image.width)//2,32))
    plate.save(MEDIA/"fu02-growth.png",optimize=True)


def parity(root):
    original=[]
    for label in ("base","evo"):
        with Image.open(root/"source"/f"a-{label}.png") as old,Image.open(root/"source"/f"b-{label}.png") as new:
            assert ImageChops.difference(old.convert("RGB"),new.convert("RGB")).getbbox() is None, label
        original.append({"case":label,"differentPixels":0})
    (ROOT/"review/tests/source-pixels.json").write_text(json.dumps(original,indent=2)+"\n")


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    compare(args.capture,args.scratch)
    closeup(args.capture)
    evolution(args.capture)
    parity(args.capture)
