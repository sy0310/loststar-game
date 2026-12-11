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
BUILDS=(("old","RC3.3.16 B 原版"),("a","A · 三爪压核"),("b","B · 对合重阱"))
NEAR=(365,33,907,488)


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
    files=((MEDIA/"w08.png","签收 W08"),(MEDIA/"old-icon.png","原 EV08"),
           (source/"a/collapse-128.png","A 三爪压核"),
           (source/"b/collapse-128.png","B 对合重阱"))
    row=Image.new("RGB",(880,214),DARK)
    text(row,14,7,"坍缩星核 · 图标对照")
    for i,(file,label) in enumerate(files):
        x=220*i
        with Image.open(file) as raw:
            icon=raw.convert("RGBA")
            row.paste(icon,(x+(220-icon.width)//2,39+(136-icon.height)//2),icon)
        text(row,x+14,181,label,16,MUTED)
    row.save(MEDIA/"ev08-icons.png",optimize=True)


def phase(time, trace):
    if any(0 <= time - event["time"] < .22 for event in trace["end"]):
        return "终段坍缩 · 原有终结伤害"
    if any(0 <= time - event["time"] < .16 for event in trace["casts"]):
        return "落点生成 · 真实引力中心"
    return "稳定阶段 · 外缘刻线与向心压力波"


def comparison(capture,scratch):
    trace=json.loads((capture/"ev08-film-chrome.json").read_text())["rows"][0]["trace"]
    rendered=scratch/"compare-frames"
    rendered.mkdir(exist_ok=True)
    template = Image.new("RGB", (1128, 626), DARK)
    for index, (_, label) in enumerate(BUILDS):
        x = 7 + 376 * index
        text(template, x, 5, label, 19)
        text(template, x, 240, "引力边界与真实坍缩近景", 14, MUTED)
    for i in range(264):
        panel = template.copy()
        for index, (tag, _) in enumerate(BUILDS):
            x = 7 + 376 * index
            real = frame(capture, tag, i)
            panel.paste(screenshot(real, (362, 204)), (x, 32))
            panel.paste(screenshot(real, (362, 310), NEAR), (x, 264))
        time = 96 + (i + 1) / 24
        text(panel, 408, 603, phase(time + 1e-5, trace), 14, ICE)
        panel.save(rendered / f"{i:04}.png", compress_level=0)
    mp4(rendered,MEDIA/"ev08.mp4")
    gif(MEDIA/"ev08.mp4",MEDIA/"ev08.gif",870,75)
    gif(MEDIA/"ev08.mp4",MEDIA/"ev08-full.gif",1128,95)
    for tag in ("a","b"):
        mp4(capture/tag,ROOT/"previews"/f"collapse-{tag}.mp4",preview=True)
    stills(capture, trace)
    icons()


def stills(capture, trace=None):
    if trace is None:
        trace = json.loads((capture/"ev08-film-chrome.json").read_text())["rows"][0]["trace"]
    phases = (
        (trace["casts"][0]["time"] + .09, "落点与实际半径"),
        (trace["casts"][0]["time"] + .78, "引力持续向心收拢"),
        (trace["end"][0]["time"] + .09, "终段坍缩"),
    )
    board = Image.new("RGB", (1128, 32 + 550 * len(phases)), DARK)
    for index, (tag, label) in enumerate(BUILDS):
        x = 8 + 376 * index
        text(board, x, 5, label, 20)
        for row, (time, caption) in enumerate(phases):
            y = 32 + 550 * row
            text(board, x, y, caption, 16, MUTED)
            number = min(263, max(0, ceil((time-96)*24)-1))
            real = frame(capture, tag, number)
            board.paste(screenshot(real, (360, 202)), (x, y + 25))
            board.paste(screenshot(real, (360, 309), NEAR), (x, y + 231))
    board.save(MEDIA/"ev08.png", optimize=True)


def protect(capture):
    rows = []
    for scene in ("base", "approved", "fusion"):
        reference = screenshot(capture / f"old-{scene}.png")
        for tag in ("a", "b"):
            other = screenshot(capture / f"{tag}-{scene}.png")
            assert reference.size == other.size
            diff = ImageChops.difference(reference, other)
            assert diff.getbbox() is None, (tag, scene)
            rows.append({"candidate": tag, "case": scene, "rasterizer": "Chrome --disable-gpu",
                         "canvas": list(reference.size), "differentPixels": 0})
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps(rows, indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","protect","stills"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="protect":
        protect(args.capture)
    elif args.job=="stills":
        stills(args.capture)
    else:
        comparison(args.capture,args.scratch)
