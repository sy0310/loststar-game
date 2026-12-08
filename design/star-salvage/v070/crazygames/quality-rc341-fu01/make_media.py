"""Encode synchronized captures from the old, A and B game builds."""
import argparse
from functools import lru_cache
import json
from math import ceil
from pathlib import Path
import subprocess

from PIL import Image,ImageChops,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
BUILDS=(("old","RC3.3.18 原融合"),("a","A · 雷霆护航阵"),("b","B · 聚雷猎机"))
DARK,WHITE,MUTED="#101825","#f1f6ff","#acc4db"
NEAR=(263,93,644,418)


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def text(image,x,y,label,size=18,color=WHITE):
    ImageDraw.Draw(image).text((x,y),label,font=font(size),fill=color)


def frame(root,tag,index):
    with Image.open(root/tag/f"{index:04}.png") as im:
        return im.convert("RGB")


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def mp4(folder,target,seconds=11,preview=False):
    resize=["-vf","scale=640:360:flags=neighbor"] if preview else []
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-t",seconds,"-an",*resize,
           "-c:v","libx264","-preset","fast","-crf",21 if preview else 17,"-threads",2,
           "-pix_fmt","yuv420p","-movflags","+faststart",target)


def gif(movie,target,width,colors,fps=20):
    ffmpeg("-i",movie,"-filter_complex_threads",2,"-filter_complex",
           f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,target)


def icons(game):
    art=ROOT/"art"
    entries=(
        (game/"assets/rc32/hunterswarm-128.png","签收 EV02"),
        (game/"assets/rc32/chainstorm-128.png","签收 EV03"),
        (game/"assets/rc3/thunderhive-64.png","原 FU01"),
        (art/"a/thunderhive-128.png","A 雷霆护航阵"),
        (art/"b/thunderhive-128.png","B 聚雷猎机"),
    )
    row=Image.new("RGB",(1010,211),DARK)
    text(row,13,6,"雷暴蜂群 · 来源与候选图标")
    for i,(file,label) in enumerate(entries):
        x=202*i
        with Image.open(file) as raw:
            icon=raw.convert("RGBA")
            row.paste(icon,(x+(202-icon.width)//2,35+(136-icon.height)//2),icon)
        text(row,x+12,177,label,16,MUTED)
    row.save(MEDIA/"fu01-icons.png",optimize=True)


def phase(time,trace):
    if time<trace["shots"][0]["time"]:
        return "无目标巡航 · 六机稳定编队"
    if any(0<=time-row["time"]<.14 for row in trace["chains"]):
        return "实际弹着 · 从受击敌机跳链"
    return "实际齐射 · 炮塔独立瞄准"


def stills(root,trace):
    first_shot=trace["shots"][0]["time"]
    first_chain=trace["chains"][0]["time"]
    phases=((96.76,"无目标巡航"),(first_shot+.041,"六机真实出射"),(first_chain+.16,"实际弹着与多目标跳链"))
    result=Image.new("RGB",(1128,37+550*len(phases)),DARK)
    for column,(tag,title) in enumerate(BUILDS):
        x=8+376*column
        text(result,x,5,title,20)
        for row,(time,caption) in enumerate(phases):
            y=37+550*row
            text(result,x,y,caption,16,MUTED)
            index=max(0,min(263,ceil((time-96)*24)-1))
            original=frame(root,tag,index)
            result.paste(original.resize((360,202),Image.Resampling.NEAREST),(x,y+25))
            result.paste(original.crop(NEAR).resize((360,307),Image.Resampling.NEAREST),(x,y+231))
    result.save(MEDIA/"fu01.png",optimize=True)


def film(root,scratch):
    trace=json.loads((root/"fu01-film-chrome.json").read_text())["rows"][0]["trace"]
    folder=scratch/"normal-frames"
    folder.mkdir(exist_ok=True)
    base=Image.new("RGB",(1128,626),DARK)
    for column,(_,title) in enumerate(BUILDS):
        x=7+376*column
        text(base,x,5,title,19)
        text(base,x,240,"同帧六机与弹着近景",14,MUTED)
    for i in range(264):
        panel=base.copy()
        for column,(tag,_) in enumerate(BUILDS):
            x=7+376*column
            original=frame(root,tag,i)
            panel.paste(original.resize((362,204),Image.Resampling.NEAREST),(x,32))
            panel.paste(original.crop(NEAR).resize((362,309),Image.Resampling.NEAREST),(x,264))
        text(panel,425,603,phase(96+(i+1)/24+1e-6,trace),14)
        panel.save(folder/f"{i:04}.png",compress_level=0)
    mp4(folder,MEDIA/"fu01.mp4")
    gif(MEDIA/"fu01.mp4",MEDIA/"fu01.gif",780,78,fps=15)
    gif(MEDIA/"fu01.mp4",MEDIA/"fu01-full.gif",1128,95)
    for tag in ("a","b"):
        mp4(root/tag,ROOT/"previews"/f"thunderhive-{tag}.mp4",preview=True)
    stills(root,trace)
    icons(root/"old")


def dense(root,scratch):
    folder=scratch/"dense-frames"
    folder.mkdir(exist_ok=True)
    for i in range(108):
        panel=Image.new("RGB",(1128,336),DARK)
        for col,(tag,title) in enumerate(BUILDS):
            x=7+376*col
            text(panel,x,5,title,19)
            copy=frame(root,tag,i+31).crop((220,60,704,462))
            panel.paste(copy.resize((362,301),Image.Resampling.NEAREST),(x,31))
        panel.save(folder/f"{i:04}.png",compress_level=0)
    mp4(folder,scratch/"dense.mp4",seconds=4.5)
    gif(scratch/"dense.mp4",MEDIA/"fu01-dense.gif",832,78)


def protected(capture):
    records=[]
    for case in ("baseDrone","hunter","chain","protected","blastwheel","eventhorizon","ionbastion"):
        a=Image.open(capture/f"old-{case}.png").convert("RGB")
        for tag in ("a","b"):
            b=Image.open(capture/f"{tag}-{case}.png").convert("RGB")
            assert a.size==b.size
            difference=ImageChops.difference(a,b)
            assert difference.getbbox() is None,(case,tag)
            records.append({"case":case,"candidate":tag,"pixelsDifferent":0,"viewport":a.size})
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps(records,indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("film","dense","protected"))
    parser.add_argument("input",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="film":
        film(args.input,args.scratch)
    elif args.job=="dense":
        dense(args.input,args.scratch)
    else:
        protected(args.input)
