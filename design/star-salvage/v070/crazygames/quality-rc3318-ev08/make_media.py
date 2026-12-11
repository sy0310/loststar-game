"""Compose synchronized real Chrome frames and the six transparent EV08 UI sizes."""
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
BUILDS=(("old","RC3.3.17 A"),("a","RC3.3.18 · A 精修"))
NEAR=(340,28,907,484)
SIZES=(16,24,32,64,96,128)
WIDTH=1120
HEIGHT=826
GAP=14
PANEL=538


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def label(canvas,x,y,value,size=18,color=ICE):
    ImageDraw.Draw(canvas).text((x,y),value,font=font(size),fill=color)


def screenshot(file):
    with Image.open(file) as im:
        return im.convert("RGB")


def real_frame(folder,tag,index):
    return screenshot(folder/tag/f"{index:04}.png")


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def mp4(folder,target,start=0,seconds=11,preview=False):
    scale=["-vf","scale=640:360:flags=neighbor"] if preview else []
    ffmpeg("-framerate",24,"-start_number",start,"-i",folder/"%04d.png","-t",seconds,
           *scale,"-an","-c:v","libx264","-preset","fast","-crf",17,"-threads",2,
           "-pix_fmt","yuv420p","-movflags","+faststart",target)


def gif(movie,target,width,colors,fps=20):
    ffmpeg("-i",movie,"-filter_complex_threads",2,"-filter_complex",
           f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,target)


def phase(time,trace):
    if any(0 <= time-event["time"] < .27 for event in trace["end"]):
        return "终段坍缩 · 实际终结时刻"
    if any(0 <= time-event["time"] < .24 for event in trace["casts"]):
        return "实际施放 · 小范围落点 / 外侧吸附边界"
    return "持续吸附 · 厚压力弧与离散向心流"


def panel_template():
    canvas=Image.new("RGB",(WIDTH,HEIGHT),DARK)
    for slot,(_,title) in enumerate(BUILDS):
        x=GAP+slot*(WIDTH//2)
        label(canvas,x,5,title,20)
        label(canvas,x,343,"同帧局部 · 近邻显示",15,MUTED)
    return canvas


def put_frame(canvas,images):
    for slot,im in enumerate(images):
        x=GAP+slot*(WIDTH//2)
        canvas.paste(im.resize((PANEL,303),Image.Resampling.NEAREST),(x,33))
        canvas.paste(im.crop(NEAR).resize((PANEL,431),Image.Resampling.NEAREST),(x,364))


def icons(old):
    canvas=Image.new("RGB",(1000,372),DARK)
    label(canvas,14,8,"EV08 三爪压核 · 六档透明素材同尺度对比")
    label(canvas,14,131,"RC3.3.17 A",17)
    label(canvas,14,284,"RC3.3.18",17)
    for index,size in enumerate(SIZES):
        cx=177+index*145
        label(canvas,cx-24,44,f"{size} px",15,MUTED)
        for data,y in ((old/"assets/rc32",127),(ROOT/"art",282)):
            with Image.open(data/f"collapse-{size}.png") as raw:
                im=raw.convert("RGBA")
                canvas.paste(im,(cx-im.width//2,y-im.height//2),im)
    canvas.save(MEDIA/"ev08-icons.png",optimize=True)


def stills(capture,trace):
    times=[
        (trace["casts"][0]["time"]+.096,"实际施放与大小边界"),
        (trace["casts"][0]["time"]+.84,"持续吸附与三段压力面"),
        (trace["end"][0]["time"]+.075,"终结时三爪急收"),
    ]
    canvas=Image.new("RGB",(WIDTH,39+307*len(times)),DARK)
    for slot, (tag,title) in enumerate(BUILDS):
        x=GAP+slot*(WIDTH//2)
        label(canvas,x,6,title,19)
        for row,(time,title) in enumerate(times):
            y=38+307*row
            label(canvas,x,y,title,16,MUTED)
            i=min(263,max(0,ceil((time-96)*24)-1))
            frame=real_frame(capture,tag,i)
            thumb=frame.resize((190,107),Image.Resampling.NEAREST)
            canvas.paste(thumb,(x,y+29))
            crop=frame.crop(NEAR).resize((335,269),Image.Resampling.NEAREST)
            canvas.paste(crop,(x+201,y+29))
    canvas.save(MEDIA/"ev08.png",optimize=True)


def compare(capture,scratch,old):
    trace=json.loads((capture/"ev08-film-chrome.json").read_text())["rows"][0]["trace"]
    render=scratch/"normal-frames"
    render.mkdir(exist_ok=True)
    template=panel_template()
    for i in range(264):
        panel=template.copy()
        put_frame(panel,[real_frame(capture,tag,i) for tag,_ in BUILDS])
        time=96+(i+1)/24
        label(panel,411,802,phase(time+1e-5,trace),15)
        panel.save(render/f"{i:04}.png",compress_level=0)
    mp4(render,MEDIA/"ev08.mp4")
    gif(MEDIA/"ev08.mp4",MEDIA/"ev08.gif",832,79)
    gif(MEDIA/"ev08.mp4",MEDIA/"ev08-full.gif",1120,97)
    mp4(capture/"a",ROOT/"previews/collapse.mp4",preview=True)
    stills(capture,trace)
    icons(old)


def dense(capture,scratch):
    trace=json.loads((capture/"ev08-dense-chrome.json").read_text())["rows"][0]["trace"]
    start=max(0,ceil((trace["end"][0]["time"]-96)*24)-49)
    render=scratch/"dense-frames"
    render.mkdir(exist_ok=True)
    for i in range(96):
        frame=Image.new("RGB",(1120,424),DARK)
        for slot,(tag,title) in enumerate(BUILDS):
            x=GAP+slot*(WIDTH//2)
            label(frame,x,4,title,20)
            raw=real_frame(capture,tag,start+i)
            frame.paste(raw.crop(NEAR).resize((490,394),Image.Resampling.NEAREST),(x+24,29))
        frame.save(render/f"{i:04}.png",compress_level=0)
    mp4(render,scratch/"dense.mp4",seconds=4)
    gif(scratch/"dense.mp4",MEDIA/"ev08-dense.gif",824,78)


def protected(cpu,gpu):
    report=[]
    for name,folder in (("Chrome software",cpu),("Chrome default GPU path",gpu)):
        for scene in ("base","approved","fusion"):
            old=screenshot(folder/f"old-{scene}.png")
            new=screenshot(folder/f"a-{scene}.png")
            assert old.size == new.size
            difference=ImageChops.difference(old,new)
            count=sum(pixel != (0,0,0) for pixel in difference.getdata())
            if folder==cpu:
                assert count == 0, (scene,count)
            report.append({"case":scene,"renderer":name,"canvas":old.size,"differentPixels":count,
                           "bounds":difference.getbbox()})
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps(report,indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("job",choices=("compare","dense","protected"))
    parser.add_argument("capture",type=Path)
    parser.add_argument("scratch",type=Path)
    parser.add_argument("--old",type=Path)
    args=parser.parse_args()
    if args.job=="compare":
        compare(args.capture,args.scratch,args.old)
    elif args.job=="dense":
        dense(args.capture,args.scratch)
    else:
        protected(args.capture,args.scratch)
