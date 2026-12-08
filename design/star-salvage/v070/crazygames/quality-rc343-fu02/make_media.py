"""Assemble the synchronized game frames without adding any combat effects."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / "review/media"
TAGS = (("old","原版 · RC3.4.2 B"), ("a","A · 爆裂双翼刃"), ("b","B · 裂甲重爆刃"))
BACKGROUND = "#101827"
CROP = (216, 24, 696, 480)
FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def text(image, x, y, value, size=18):
    ImageDraw.Draw(image).text((x,y),value,font=font(size),fill="#eef3fb")


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)


def raw(capture, tag, frame):
    with Image.open(capture/tag/f"{frame:04}.png") as image:
        return image.convert("RGB")


def gif(folder, target, width, fps, colors):
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-filter_complex_threads",2,"-filter_complex",
        f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];"
        "[j][p]paletteuse=dither=none:diff_mode=rectangle",
        "-loop",0,target)


def compare(root, scratch, job):
    label = "normal" if job == "film" else "dense"
    capture=root/job
    folder=scratch/label
    folder.mkdir(parents=True,exist_ok=True)
    plate=Image.new("RGB",(1464,494),BACKGROUND)
    for col,(_,title) in enumerate(TAGS):
        text(plate,6+488*col,7,title)
    for frame in range(264):
        panel=plate.copy()
        for col,(tag,_) in enumerate(TAGS):
            sample=raw(capture,tag,frame)
            panel.paste(sample.crop(CROP),(6+488*col,32))
        panel.save(folder/f"{frame:04}.png",compress_level=0)
        if frame == (84 if job=="film" else 60):
            panel.save(MEDIA/f"fu02-{label}.png",optimize=True)
    gif(folder,MEDIA/f"fu02-{label}.gif",900,15,96)
    gif(folder,MEDIA/f"fu02-{label}-full.gif",1464,20,137)
    if job=="film":
        for tag,_ in TAGS[1:]:
            ffmpeg("-framerate",24,"-i",capture/tag/"%04d.png","-an","-vf","scale=640:360:flags=neighbor",
                   "-c:v","libx264","-preset","fast","-b:v","570k","-maxrate","635k","-bufsize","720k",
                   "-threads",2,"-pix_fmt","yuv420p","-movflags","+faststart",ROOT/"previews"/f"blastwheel-{tag}.mp4")


def closeup(root):
    crops = (("film", 84, (242, 164, 386, 276), "普通敌群 · 实际切中"),
             ("dense", 60, (523, 167, 667, 279), "密集敌群 · 实际爆破"))
    panel = Image.new("RGB", (888, 552), BACKGROUND)
    for col, (tag, title) in enumerate(TAGS):
        x = 5 + col * 296
        text(panel, x, 4, title)
        for row, (job, frame, box, caption) in enumerate(crops):
            y = 31 + row * 257
            text(panel, x, y, caption, 15)
            sample = raw(root / job, tag, frame).crop(box)
            panel.paste(sample.resize((288, 224), Image.Resampling.NEAREST), (x, y + 22))
    panel.save(MEDIA / "fu02-near.png", optimize=True)


def icons(root):
    original=root/"old/assets"
    assets=(
        (original/"rc32/missile-128.png","W04 · 震荡导弹"),
        (original/"rc32/blade-128.png","W05 · 旋刃护卫"),
        (original/"rc32/meteorbarrage-128.png","EV04 · 彗星弹幕"),
        (original/"rc32/spiralsaw-128.png","EV05 · 磁旋收割阵"),
        (original/"rc3/blastwheel-64.png","原版 · 爆裂刃环"),
        (ROOT/"art/a/blastwheel-128.png","A · 爆裂双翼刃"),
        (ROOT/"art/b/blastwheel-128.png","B · 裂甲重爆刃"),
    )
    panel=Image.new("RGB",(1050,197),BACKGROUND)
    for i,(file,title) in enumerate(assets):
        with Image.open(file) as source:
            picture=source.convert("RGBA")
        panel.paste(picture,(150*i+(150-picture.width)//2,14+(128-picture.height)//2),picture)
        text(panel,150*i+5,161,title,15)
    panel.save(MEDIA/"fu02-icons.png",optimize=True)


def sources(root):
    panel=Image.new("RGB",(1200,428),BACKGROUND)
    for col,(label,title,folder) in enumerate((
        ("old-base.png","W04 / W05 · 实际攻击","source"),
        ("old-evo.png","EV04 / EV05 · 真实进化后","source"),
        ("b-fusion-tuned.png","FU02 B · 无尽专属强化已取得","checks"),
    )):
        sample=Image.open(root/folder/label).convert("RGB").crop((203,29,705,491))
        panel.paste(sample.resize((390,359),Image.Resampling.NEAREST),(3+400*col,34))
        text(panel,4+400*col,5,title)
    panel.save(MEDIA/"fu02-growth.png",optimize=True)
    tests=[]
    for case in ("base","evo"):
        with Image.open(root/"source"/f"old-{case}.png") as old:
            for tag,_ in TAGS[1:]:
                with Image.open(root/"source"/f"{tag}-{case}.png") as other:
                    assert ImageChops.difference(old.convert("RGB"),other.convert("RGB")).getbbox() is None
                tests.append({"case":case,"candidate":tag,"differentPixels":0})
    (ROOT/"review/tests/source-pixels.json").write_text(json.dumps(tests,indent=2)+"\n")


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    for kind in ("film","dense"):
        compare(args.capture,args.scratch,kind)
    closeup(args.capture)
    sources(args.capture)
    icons(args.capture)
