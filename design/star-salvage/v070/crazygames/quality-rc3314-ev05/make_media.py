"""Compare the old candidate and the two redesigns using actual synchronized frames."""
import argparse
from functools import lru_cache
import json
from math import ceil, cos, sin, tau
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
DARK, ICE, MUTED="#101825","#f1f4fa","#afc3d5"
BUILDS=(("old","RC3.3.13 原版"),("a","A · 双翼斩镰"),("b","B · 折锋裂刃"))
NEAR=(239,66,673,451)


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


def comparison(capture,scratch,kind):
    dense=kind=="dense"
    rendered=scratch/f"{kind}-frames"
    rendered.mkdir(exist_ok=True)
    for i in range(264):
        panel=Image.new("RGB",(1128,586),DARK)
        for index,(tag,label) in enumerate(BUILDS):
            x=7+376*index
            text(panel,x,5,label,19)
            real=frame(capture,tag,i)
            panel.paste(screenshot(real,(362,204)),(x,32))
            text(panel,x,240,"密集切中近景" if dense else "同帧战斗近景",14,MUTED)
            panel.paste(screenshot(real,(362,321),NEAR),(x,260))
        panel.save(rendered/f"{i:04}.png",compress_level=1)
    stem="ev05-dense" if dense else "ev05"
    movie=MEDIA/f"{stem}.mp4"
    mp4(rendered,movie)
    gif(movie,MEDIA/f"{stem}.gif",870,73)
    gif(movie,MEDIA/f"{stem}-full.gif",1128,92)
    if not dense:
        for tag in ("a","b"):
            mp4(capture/tag,ROOT/"previews"/f"spiralsaw-{tag}.mp4",preview=True)
        stills(capture)


def stills(capture):
    card=Image.new("RGB",(1128,1030),DARK)
    with Image.open(MEDIA/"signed-icon.png") as image:
        signed=image.convert("RGBA")
        card.paste(signed,(16,7),signed)
    text(card,163,39,"已签收 UI 图标 · 三版共用",23)
    text(card,163,78,"下图为实际战斗原画布及同帧像素局部",17,MUTED)
    orbit_frame=24
    heading=(96+(orbit_frame+1)/24)*2.7+2*tau/5
    x0=round(454+cos(heading)*156)
    y0=round(260+sin(heading)*156)
    blade=(x0-34,y0-34,x0+34,y0+34)
    events=json.loads((capture/"ev05-film-chrome.json").read_text())["rows"][0]["events"]["contacts"]
    hit=next(row for row in events if 98.1<row["time"]<98.55)
    hit_frame=ceil((hit["time"]-96-1/24)*24)
    x1=round(454+hit["x"])
    y1=round(260+hit["y"])
    impact=(x1-39,y1-39,x1+39,y1+39)
    for index,(tag,label) in enumerate(BUILDS):
        x=8+376*index
        text(card,x,147,label,21)
        view=frame(capture,tag,orbit_frame)
        card.paste(screenshot(view,(360,319),NEAR),(x,177))
        text(card,x,511,"同帧单枚刃体放大",17,MUTED)
        card.paste(screenshot(view,(222,222),blade),(x+68,537))
        text(card,x,769,"实际命中点像素放大",17,MUTED)
        card.paste(screenshot(frame(capture,tag,hit_frame),(218,218),impact),(x+69,798))
    card.save(MEDIA/"ev05.png",optimize=True)


def protect(capture):
    region=(258,180,1020,592)
    checks=("lv1","lv5","fusion")
    for scene in checks:
        baseline=screenshot(capture/f"old-{scene}.png",crop=region)
        for tag in ("a","b"):
            other=screenshot(capture/f"{tag}-{scene}.png",crop=region)
            assert ImageChops.difference(baseline,other).getbbox() is None,(tag,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "scenes":checks,"region":region,"differentPixels":0,"variants":["a","b"],
    },indent=2)+"\n")


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("job",choices=("compare","dense","protect"))
    cli.add_argument("capture",type=Path)
    cli.add_argument("scratch",type=Path)
    args=cli.parse_args()
    if args.job=="protect":
        protect(args.capture)
    else:
        comparison(args.capture,args.scratch,args.job)
