"""Encode the synchronized old/A/B game captures and contact crops."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
TITLES=(("old","原版 · RC3.4.5 B"),("a","A · 星铠轨炮"),("b","B · 圣盾堡垒炮"))
CASES=(("film","normal",47),("dense","dense",48))
BG="#111725"
CROP=(158,24,818,486)


@lru_cache
def font(n):
    return ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Unicode.ttf",n)


def label(im,x,y,value,n=18):
    ImageDraw.Draw(im).text((x,y),value,font=font(n),fill="#edf3fa")


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)


def raw(root,tag,i):
    with Image.open(root/tag/f"{i:04d}.png") as im:
        return im.convert("RGB")


def gif(folder,destination,width,fps,color):
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-filter_complex_threads",2,
           "-filter_complex",f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];"
           f"[i]palettegen=max_colors={color}:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
           "-loop",0,destination)


def timeline(root,scratch):
    base=Image.new("RGB",(1434,366),BG)
    for i,(_,title) in enumerate(TITLES):
        label(base,6+478*i,5,title)
    for job,name,still in CASES:
        frame_dir=scratch/name
        frame_dir.mkdir(parents=True,exist_ok=True)
        for i in range(264):
            panel=base.copy()
            for col,(tag,_) in enumerate(TITLES):
                crop=raw(root/job,tag,i).crop(CROP).resize((466,326),Image.Resampling.NEAREST)
                panel.paste(crop,(6+478*col,32))
            panel.save(frame_dir/f"{i:04d}.png",compress_level=0)
            if i==still:
                panel.save(MEDIA/f"fu04-{name}.png",optimize=True)
        gif(frame_dir,MEDIA/f"fu04-{name}.gif",810,15,90)
        gif(frame_dir,MEDIA/f"fu04-{name}-full.gif",1434,20,127)

def previews(root):
    for tag in ("a","b"):
        ffmpeg("-framerate",24,"-start_number",24,"-i",root/"film"/tag/"%04d.png","-t","5.5",
               "-an","-vf","scale=640:360:flags=neighbor","-c:v","libx264","-preset","fast",
               "-b:v","164k","-maxrate","175k","-bufsize","240k","-threads",2,
               "-pix_fmt","yuv420p","-movflags","+faststart",ROOT/"previews"/f"ionbastion-{tag}.mp4")


def closeup(root):
    crops=((47,(374,193,522,317),"实际格挡与追加反击"),
            (81,(374,193,522,317),"冷却内船体受击"),
            (130,(374,193,522,317),"护盾回充"))
    plate=Image.new("RGB",(908,856),BG)
    for col,(tag,title) in enumerate(TITLES):
        x=6+302*col
        label(plate,x,5,title)
        for j,(frame,box,phase) in enumerate(crops):
            y=33+j*272
            label(plate,x,y,phase,15)
            sample=raw(root/"film",tag,frame).crop(box)
            plate.paste(sample.resize((296,248),Image.Resampling.NEAREST),(x,y+19))
    plate.save(MEDIA/"fu04-near.png",optimize=True)


def art_review(root):
    assets=(
        (root/"old/assets/rc32/piercebeam-128.png","EV01 贯星轨炮"),
        (root/"old/assets/rc32/reactiveaegis-128.png","EV06 反应壁垒"),
        (root/"old/assets/rc3/ionbastion-64.png","原版 星舰壁垒"),
        (ROOT/"art/a/ionbastion-128.png","A 星铠轨炮"),
        (ROOT/"art/b/ionbastion-128.png","B 圣盾堡垒炮"),
    )
    plate=Image.new("RGB",(950,190),BG)
    for col,(file,title) in enumerate(assets):
        with Image.open(file) as icon:
            icon=icon.convert("RGBA")
        plate.paste(icon,(190*col+(190-icon.width)//2,14+(128-icon.height)//2),icon)
        label(plate,190*col+17,158,title,16)
    plate.save(MEDIA/"fu04-icons.png",optimize=True)
    source=Image.new("RGB",(1140,312),BG)
    for col,(file,title) in enumerate((
        (root/"source/old-base.png","两件基础武器"),
        (root/"source/old-evo.png","两件签收进化"),
        (root/"checks/b-fusion-tuned.png","融合 B · 实际无尽专属强化"),
    )):
        with Image.open(file) as frame:
            reduced=frame.convert("RGB").crop(CROP).resize((368,258),Image.Resampling.NEAREST)
        x=6+380*col
        label(source,x,5,title)
        source.paste(reduced,(x,32))
    source.save(MEDIA/"fu04-growth.png",optimize=True)
    proof=[]
    for case in ("base","evo"):
        with Image.open(root/"source"/f"old-{case}.png") as a:
            for tag in ("a","b"):
                with Image.open(root/"source"/f"{tag}-{case}.png") as b:
                    assert ImageChops.difference(a.convert("RGB"),b.convert("RGB")).getbbox() is None
                    proof.append({"case":case,"candidate":tag,"differentPixels":0})
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps(proof,indent=2)+"\n")


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("capture",type=Path)
    p.add_argument("scratch",type=Path)
    args=p.parse_args()
    timeline(args.capture,args.scratch)
    previews(args.capture)
    closeup(args.capture)
    art_review(args.capture)
