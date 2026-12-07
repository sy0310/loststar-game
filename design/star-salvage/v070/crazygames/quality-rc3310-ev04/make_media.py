"""Build review comparisons from the browser capture PNGs."""
import argparse
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / "review/media"
FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
DARK, ICE, PALE = "#101825", "#eff3f6", "#a9c1d6"
TAGS = (("old","RC3.3.9 B"),("a","RC3.3.10 B 精修"))
SCENES = (
    ("lv1","Lv1 · 单发"),
    ("lv3","Lv3 · 双发"),
    ("lv5","Lv5 · 双发，无冷却矩阵"),
    ("ev04","刚进化 · 四发追踪"),
    ("fusion","融合 · 爆裂刃环"),
    ("endless","无尽 · 输出校准 I"),
)
CROP = (264,151,678,396)


def image(file, size=None, bounds=None):
    with Image.open(file) as loaded:
        result = loaded.convert("RGB")
    if bounds:
        result = result.crop(bounds)
    if size:
        result = result.resize(size,Image.Resampling.NEAREST)
    return result


def heading(im,xy,label,size=19,fill=ICE):
    ImageDraw.Draw(im).text(xy,label,font=ImageFont.truetype(FONT,size),fill=fill)


def shot(folder,tag,i):
    return folder/f"{tag}-rail/{i:04}.png"


def command(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def video(folder,target,seconds=11):
    command("-framerate",12,"-i",folder/"%04d.png","-t",seconds,"-an","-c:v","libx264",
            "-threads",2,"-preset","fast","-crf",18,"-pix_fmt","yuv420p","-movflags","+faststart",target)


def gif(source,target,width,colors=110):
    command("-i",source,"-filter_complex_threads",2,"-filter_complex",
            f"scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
            "-loop",0,target)


def comparison(film,scratch):
    folder=scratch/"compare-frames"
    folder.mkdir(exist_ok=True)
    for i in range(132):
        im=Image.new("RGB",(1080,686),DARK)
        for index,(tag,label) in enumerate(TAGS):
            x=10+540*index
            heading(im,(x,5),label)
            file=shot(film,tag,i)
            im.paste(image(file,(520,292)),(x,32))
            heading(im,(x,328),"同帧近景 · 保持原始轨迹",15,PALE)
            detail=image(file,bounds=CROP)
            im.paste(detail.resize((520,308),Image.Resampling.NEAREST),(x,350))
        heading(im,(10,663),"实际游戏隔离场景 · 同种子和输入 · 满级震荡导弹＋冷却矩阵，经 Boss 奖励取得",14,PALE)
        im.save(folder/f"{i:04}.png",compress_level=1)
    video(folder,MEDIA/"ev04.mp4")
    gif(MEDIA/"ev04.mp4",MEDIA/"ev04-full.gif",1080)
    gif(MEDIA/"ev04.mp4",MEDIA/"ev04.gif",840,78)
    command("-framerate",12,"-i",film/"a-rail/%04d.png","-t",11,"-an",
            "-vf","scale=640:360:flags=neighbor","-c:v","libx264","-threads",2,
            "-preset","fast","-crf",20,"-pix_fmt","yuv420p","-movflags","+faststart",
            ROOT/"previews/meteorbarrage.mp4")
    data=json.loads((film/"ev04-film-chrome.json").read_text())["rows"][0]["episodes"]
    first_hit=(data["blasts"][0]["frame"]+1)//2
    last_launch=(data["launches"][3]["frame"]+1)//2
    pairs=((last_launch+1,"四枚接续飞行"),(first_hit+1,"第一枚在真实目标处爆破"),
           (first_hit+4,"后续弹着与冲击波"))
    report=Image.new("RGB",(1080,1056),DARK)
    for index,(tag,label) in enumerate(TAGS):
        x=10+540*index
        heading(report,(x,7),label,21)
        for row,(i,text) in enumerate(pairs):
            y=42+332*row
            heading(report,(x,y),text,16,PALE)
            report.paste(image(shot(film,tag,i),(520,308),CROP),(x,y+19))
    report.save(MEDIA/"ev04.png",optimize=True)


def growth(film,scratch):
    folder=scratch/"growth-frames"
    folder.mkdir(exist_ok=True)
    for i in range(120):
        im=Image.new("RGB",(1068,460),DARK)
        for index,(tag,label) in enumerate(SCENES):
            x=6+(index%3)*356
            y=5+(index//3)*224
            heading(im,(x,y),label,18)
            frame=film/f"{tag}/{i:04}.png"
            im.paste(image(frame,(344,194),bounds=(202,116,736,414)),(x,y+28))
        im.save(folder/f"{i:04}.png",compress_level=1)
    video(folder,MEDIA/"growth.mp4",10)
    gif(MEDIA/"growth.mp4",MEDIA/"growth.gif",936,86)


def protected(probe):
    region=(275,185,1110,590)
    for name in ("base","fusion"):
        old=image(probe/f"old-{name}.png",bounds=region)
        new=image(probe/f"a-{name}.png",bounds=region)
        assert ImageChops.difference(old,new).getbbox() is None,name
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":["base","fusion"],"screenshotRegion":region,"differentPixels":0
    },indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for name in ("kind","folder","scratch"):
        parser.add_argument(name,type=Path if name!="kind" else str)
    args=parser.parse_args()
    if args.kind=="protect":
        protected(args.folder)
    else:
        {"comparison":comparison,"growth":growth}[args.kind](args.folder,args.scratch)
