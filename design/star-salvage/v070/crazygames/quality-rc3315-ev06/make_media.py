"""Compose UI and synchronized game footage from the three actual browser builds."""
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
DARK, ICE, MUTED="#101825","#f1f6ff","#acc4db"
BUILDS=(("old","RC3.3.14 原版"),("a","A · 六棱装甲盾"),("b","B · 四弧导能盾"))
NEAR=(308,124,602,394)


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def text(image,x,y,label,size=18,color=ICE):
    ImageDraw.Draw(image).text((x,y),label,font=font(size),fill=color)


def screenshot(file,size=None,crop=None):
    with Image.open(file) as raw:
        image=raw.convert("RGB")
    if crop:
        image=image.crop(crop)
    return image.resize(size,Image.Resampling.NEAREST) if size else image


def frame(folder,tag,number):
    return folder/tag/f"{number:04}.png"


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def mp4(folder,target,preview=False):
    scaling=["-vf","scale=640:360:flags=neighbor"] if preview else []
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-t",11,"-an",*scaling,
           "-c:v","libx264","-preset","fast","-crf",18,"-threads",2,"-pix_fmt","yuv420p",
           "-movflags","+faststart",target)


def gif(movie,target,width,colors):
    ffmpeg("-i",movie,"-filter_complex_threads",2,"-filter_complex",
           f"fps=20,scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,target)


def icons():
    source=ROOT/"art"
    files=((MEDIA/"w06-b.png","签收 W06 B"),(MEDIA/"old-icon.png","原 EV06"),
           (source/"a/reactiveaegis-128.png","A 六棱装甲盾"),
           (source/"b/reactiveaegis-128.png","B 四弧导能盾"))
    row=Image.new("RGB",(880,214),DARK)
    text(row,14,7,"反应壁垒 · 图标对照")
    for i,(file,label) in enumerate(files):
        x=220*i
        with Image.open(file) as raw:
            icon=raw.convert("RGBA")
            row.paste(icon,(x+(220-icon.width)//2,39+(136-icon.height)//2),icon)
        text(row,x+14,181,label,16,MUTED)
    row.save(MEDIA/"ev06-icons.png",optimize=True)


def phase(time,trace):
    recent=lambda key: next((row for row in reversed(trace[key]) if row["time"]<=time),None)
    blocked=recent("blocks")
    ready=recent("ready")
    hull=recent("hull")
    if blocked and time-blocked["time"]<.36:
        return "拦截 · 护盾耗尽并反冲"
    if hull and time-hull["time"]<.6:
        return "冷却中 · 船体受击"
    if ready and ready["time"]>96.2 and time-ready["time"]<.7:
        return "回充完成 · 护盾重新上线"
    if blocked and (not ready or ready["time"]<blocked["time"]):
        return "冷却中 · 发生器保留"
    return "护盾在线"


def comparison(capture,scratch):
    trace=json.loads((capture/"ev06-film-chrome.json").read_text())["rows"][0]["trace"]
    rendered=scratch/"compare-frames"
    rendered.mkdir(exist_ok=True)
    for i in range(264):
        panel=Image.new("RGB",(1128,626),DARK)
        for index,(tag,label) in enumerate(BUILDS):
            x=7+376*index
            text(panel,x,5,label,19)
            real=frame(capture,tag,i)
            panel.paste(screenshot(real,(362,204)),(x,32))
            text(panel,x,240,"同一帧的舰体与防护近景",14,MUTED)
            panel.paste(screenshot(real,(362,331),NEAR),(x,264))
        time=96+(i+1)/24
        text(panel,450,603,phase(time+1e-5,trace),14,ICE)
        panel.save(rendered/f"{i:04}.png",compress_level=1)
    mp4(rendered,MEDIA/"ev06.mp4")
    gif(MEDIA/"ev06.mp4",MEDIA/"ev06.gif",870,75)
    gif(MEDIA/"ev06.mp4",MEDIA/"ev06-full.gif",1128,95)
    for tag in ("a","b"):
        mp4(capture/tag,ROOT/"previews"/f"reactiveaegis-{tag}.mp4",preview=True)
    phases=((97.17,"护盾在线"),(trace["blocks"][0]["time"]+.23,"拦截消耗与真实反冲"),
            (trace["hull"][0]["time"]+.14,"冷却中船体受击"),(trace["ready"][1]["time"]+.10,"真实回充"))
    board=Image.new("RGB",(1128,1176),DARK)
    for index,(tag,label) in enumerate(BUILDS):
        x=8+376*index
        text(board,x,5,label,20)
        for row,(time,caption) in enumerate(phases):
            y=37+283*row
            text(board,x,y,caption,16,MUTED)
            number=ceil((time-96)*24)-1
            board.paste(screenshot(frame(capture,tag,number),(280,257),NEAR),(x+37,y+22))
    board.save(MEDIA/"ev06.png",optimize=True)
    icons()


def protect(capture):
    region=(258,180,1020,592)
    cases=("base","approved","fusion")
    for scene in cases:
        reference=screenshot(capture/f"old-{scene}.png",crop=region)
        for tag in ("a","b"):
            other=screenshot(capture/f"{tag}-{scene}.png",crop=region)
            assert ImageChops.difference(reference,other).getbbox() is None,(tag,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":cases,"region":region,"differentPixels":0,
    },indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","protect"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="protect":
        protect(args.capture)
    else:
        comparison(args.capture,args.scratch)
