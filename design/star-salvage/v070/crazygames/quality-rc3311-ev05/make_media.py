"""Compose review material exclusively from synchronized browser-captured battle frames."""
import argparse
from functools import lru_cache
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
DARK, WHITE, MUTED="#101825","#f1f4fa","#aec1d3"
VARIANTS=(("old","RC3.3.10 · 原版"),("a","A · 延展弧刃"),("b","B · 分段重刃"))
STAGES=(("lv1","Lv1 · 两刃"),("lv3","Lv3 · 四刃"),("lv5","Lv5 · 四刃"),
        ("ev05","进化 · 五刃"),("fusion","融合 · 八刃"),("endless","无尽 · 输出校准 I"))
COMBAT=(236,52,673,455)
GROWTH=(248,64,663,447)

@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)

def draw_text(im,x,y,label,size=18,color=WHITE):
    ImageDraw.Draw(im).text((x,y),label,font=font(size),fill=color)

def frame(source, size=None, crop=None):
    with Image.open(source) as raw:
        image=raw.convert("RGB")
    if crop:
        image=image.crop(crop)
    return image.resize(size,Image.Resampling.NEAREST) if size else image

def tile(source, tag, index):
    return source/tag/f"{index:04}.png"

def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)

def video(source,target,seconds,width=None):
    scaling=["-vf",f"scale={width}:-2:flags=neighbor"] if width else []
    ffmpeg("-framerate",12,"-i",source/"%04d.png","-t",seconds,"-an",*scaling,
           "-c:v","libx264","-preset","fast","-crf",19,"-threads",2,"-movflags","+faststart",
           "-pix_fmt","yuv420p",target)

def gif(source,target,width,colors):
    ffmpeg("-i",source,"-filter_complex_threads",2,"-filter_complex",
           f"scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,target)

def compare(source,scratch):
    out=scratch/"comparison-frames"
    out.mkdir(exist_ok=True)
    for i in range(132):
        panel=Image.new("RGB",(1080,588),DARK)
        for column,(tag,label) in enumerate(VARIANTS):
            x=5+360*column
            draw_text(panel,x,4,label)
            file=tile(source,tag,i)
            panel.paste(frame(file,(350,197)),(x,30))
            draw_text(panel,x,234,"同帧轨道与接触近景",14,MUTED)
            panel.paste(frame(file,(350,323),COMBAT),(x,255))
        panel.save(out/f"{i:04}.png",compress_level=1)
    video(out,MEDIA/"ev05.mp4",11)
    gif(MEDIA/"ev05.mp4",MEDIA/"ev05-full.gif",1080,96)
    gif(MEDIA/"ev05.mp4",MEDIA/"ev05.gif",840,72)
    for tag in ("a","b"):
        video(source/tag,ROOT/"previews"/f"spiralsaw-{tag}.mp4",11,640)
    panel=Image.new("RGB",(1080,1088),DARK)
    for column,(tag,label) in enumerate(VARIANTS):
        x=5+360*column
        draw_text(panel,x,5,label,20)
        for row,(i,title) in enumerate(((12,"五刃轨道"),(32,"命中与切削"),(75,"移动中的真实轨道"))):
            y=38+row*348
            draw_text(panel,x,y,title,17,MUTED)
            panel.paste(frame(tile(source,tag,i),(350,323),COMBAT),(x,y+22))
    panel.save(MEDIA/"ev05.png",optimize=True)

def growth(source,scratch):
    out=scratch/"growth-frames"
    out.mkdir(exist_ok=True)
    for i in range(120):
        panel=Image.new("RGB",(1050,672),DARK)
        for k,(tag,label) in enumerate(STAGES):
            x=5+350*(k%3)
            y=6+333*(k//3)
            draw_text(panel,x,y,label)
            panel.paste(frame(tile(source,tag,i),(338,312),GROWTH),(x,y+24))
        panel.save(out/f"{i:04}.png",compress_level=1)
    video(out,MEDIA/"growth.mp4",10)
    gif(MEDIA/"growth.mp4",MEDIA/"growth.gif",870,76)

def protect(source):
    from json import dumps
    region=(258,180,1020,592)
    checks=("lv1","lv5","fusion")
    for fixture in checks:
        baseline=frame(source/f"old-{fixture}.png",crop=region)
        for tag in ("a","b"):
            assert ImageChops.difference(baseline,frame(source/f"{tag}-{fixture}.png",crop=region)).getbbox() is None,fixture
    (ROOT/"review/tests/protected-pixels.json").write_text(dumps({
        "cases":checks,"screenshotRegion":region,"differentPixels":0
    },indent=2)+"\n")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","growth","protect"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    args=parser.parse_args()
    if args.job=="protect":
        protect(args.capture)
    else:
        {"compare":compare,"growth":growth}[args.job](args.capture,args.scratch)
