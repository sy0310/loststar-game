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
BUILDS=(("old","RC3.3.15 B 原版"),("a","A · 六棱聚晶阵"),("b","B · 折光星冠"))
NEAR=(244,75,663,435)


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
    files=((MEDIA/"w07.png","签收 W07"),(MEDIA/"old-icon.png","原 EV07"),
           (source/"a/kaleidoscope-128.png","A 六棱聚晶阵"),
           (source/"b/kaleidoscope-128.png","B 折光星冠"))
    row=Image.new("RGB",(880,214),DARK)
    text(row,14,7,"万花星阵 · 图标对照")
    for i,(file,label) in enumerate(files):
        x=220*i
        with Image.open(file) as raw:
            icon=raw.convert("RGBA")
            row.paste(icon,(x+(220-icon.width)//2,39+(136-icon.height)//2),icon)
        text(row,x+14,181,label,16,MUTED)
    row.save(MEDIA/"ev07-icons.png",optimize=True)


def phase(time, trace):
    events = [
        (event["time"], caption)
        for key, caption in (("hit", "真实命中"), ("turn", "命中后改变方向"), ("launch", "六节点各自出射"))
        for event in trace[key] if 0 <= time - event["time"] < .18
    ]
    if events:
        return max(events)[1]
    return "各节点独立公转 · 离散晶片"


def comparison(capture,scratch):
    trace=json.loads((capture/"ev07-film-chrome.json").read_text())["rows"][0]["trace"]
    rendered=scratch/"compare-frames"
    rendered.mkdir(exist_ok=True)
    for i in range(264):
        panel=Image.new("RGB",(1128,626),DARK)
        for index,(tag,label) in enumerate(BUILDS):
            x=7+376*index
            text(panel,x,5,label,19)
            real=frame(capture,tag,i)
            panel.paste(screenshot(real,(362,204)),(x,32))
            text(panel,x,240,"同一帧的晶片轨迹与折射近景",14,MUTED)
            panel.paste(screenshot(real,(362,311),NEAR),(x,264))
        time=96+(i+1)/24
        text(panel,450,603,phase(time+1e-5,trace),14,ICE)
        panel.save(rendered/f"{i:04}.png",compress_level=1)
    mp4(rendered,MEDIA/"ev07.mp4")
    gif(MEDIA/"ev07.mp4",MEDIA/"ev07.gif",870,75)
    gif(MEDIA/"ev07.mp4",MEDIA/"ev07-full.gif",1128,95)
    for tag in ("a","b"):
        mp4(capture/tag,ROOT/"previews"/f"kaleidoscope-{tag}.mp4",preview=True)
    stills(capture, trace)
    icons()


def stills(capture, trace=None):
    if trace is None:
        trace = json.loads((capture/"ev07-film-chrome.json").read_text())["rows"][0]["trace"]
    first_launch = trace["launch"][0]["time"]
    first_turn = trace["turn"][34]["time"]
    phases = (
        (first_launch + .038, "按实际节点出射"),
        (first_turn + .06, "命中后真实折射"),
        (trace["turn"][102]["time"] + .10, "后续命中与离散晶片"),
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
    board.save(MEDIA/"ev07.png", optimize=True)


def protect(hardware, software):
    cases = ("base", "approved", "fusion")
    rows = []
    for rasterizer, folder, scenarios in (
        ("default Chrome", hardware, cases),
        ("Chrome --disable-gpu", software, ("fusion",)),
    ):
        for scene in scenarios:
            reference = screenshot(folder / f"old-{scene}.png")
            for tag in ("a", "b"):
                other = screenshot(folder / f"{tag}-{scene}.png")
                assert reference.size == other.size
                diff = ImageChops.difference(reference, other)
                different = sum(pixel != (0, 0, 0) for pixel in diff.getdata())
                rows.append({
                    "candidate": tag, "case": scene, "rasterizer": rasterizer,
                    "canvas": list(reference.size), "differentPixels": different, "bounds": diff.getbbox(),
                })
                if scene != "fusion" or rasterizer != "default Chrome":
                    assert different == 0, (tag, scene, rasterizer)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps(rows, indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","protect","stills"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="protect":
        protect(args.capture,args.scratch)
    elif args.job=="stills":
        stills(args.capture)
    else:
        comparison(args.capture,args.scratch)
