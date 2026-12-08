"""Encode unchanged game captures for review at both desktop viewports."""
import argparse
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
import subprocess

from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
TESTS=ROOT/"review/tests"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
BG="#111924"
WHITE="#eff4fb"
NAMES=(("thunderhive","FU01 雷暴蜂群"),("blastwheel","FU02 爆裂刃环"),
       ("eventhorizon","FU03 星环奇点"),("ionbastion","FU04 星舰壁垒"))
STILLS={
    "gold":((21,"金链与贯穿交会"),(116,"格挡与冷青反击")),
    "orbit":((27,"橙铜刃爆与粉晶吸附"),(84,"井心坍缩与弹群分层")),
    "boss":((23,"Boss 二阶段与 HUD"),(134,"格挡后的反击与维修")),
}


@lru_cache
def font(size):
    return ImageFont.truetype(FONT,size)


def label(image,x,y,text,size=18):
    ImageDraw.Draw(image).text((x,y),text,font=font(size),fill=WHITE)


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y",*map(str,args)],check=True)


def details(file):
    info=json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0",
        "-show_entries","stream=width,height,nb_frames:format=duration","-of","json",str(file)]))
    return {**info["streams"][0],"duration":float(info["format"]["duration"]),
            "bytes":file.stat().st_size,"sha256":sha256(file.read_bytes()).hexdigest()}


def gif(folder,file,width,fps,colors):
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-filter_complex_threads",2,"-filter_complex",
           f"fps={fps},scale={width}:-1:flags=neighbor,split[i][j];[i]palettegen=max_colors={colors}:stats_mode=diff[p];"
           "[j][p]paletteuse=dither=none:diff_mode=rectangle","-loop",0,file)


def mp4(folder,file,seconds):
    ffmpeg("-framerate",24,"-i",folder/"%04d.png","-t",seconds,"-an","-c:v","libx264","-preset","fast","-crf",22,
           "-threads",2,"-pix_fmt","yuv420p","-movflags","+faststart",file)


def frame(folder,index):
    with Image.open(folder/f"{index:04}.png") as im:
        return im.convert("RGB")


def icons(game):
    image=Image.new("RGB",(960,224),BG)
    for col,(weapon,name) in enumerate(NAMES):
        x=9+240*col
        label(image,x,7,name)
        for px,at,y in ((128,18,40),(32,168,62),(16,175,134)):
            with Image.open(game/"assets/rc32"/f"{weapon}-{px}.png") as icon:
                icon=icon.convert("RGBA")
                assert icon.size==(px,px) and icon.getchannel("A").getextrema()==(0,255)
                image.paste(icon,(x+at,y),icon)
            label(image,x+at-1,y+px+7,f"{px}px",13)
    image.save(MEDIA/"icons.png",optimize=True)


def stills(root,key):
    image=Image.new("RGB",(1240,790),BG)
    for col,(w,head) in enumerate(((1280,"桌面 1280×720"),(821,"紧凑 821×462"))):
        x=8+620*col
        label(image,x,7,head,21)
        for row,(i,text) in enumerate(STILLS[key]):
            y=41+370*row
            label(image,x,y,f"{text} · {(i+1)/24:.2f}s")
            sample=frame(root/f"{key}-{w}",i).resize((604,340),Image.Resampling.NEAREST)
            image.paste(sample,(x,y+24))
    image.save(MEDIA/f"{key}-stills.png",optimize=True)


def closeups(root):
    cases=(("gold",21,(235,92,560,357),"金链与贯穿交会"),
           ("orbit",27,(371,129,651,359),"刃爆、粉晶与受击数字"),
           ("boss",134,(320,97,622,357),"反击、敌弹与 Boss"))
    image=Image.new("RGB",(1200,355),BG)
    for col,(key,i,box,title) in enumerate(cases):
        x=6+400*col
        label(image,x,5,title,19)
        sample=frame(root/f"{key}-821",i).crop(box)
        sample.thumbnail((388,308),Image.Resampling.NEAREST)
        image.paste(sample,(x+(388-sample.width)//2,31))
        label(image,x,327,f"821×462 · {(i+1)/24:.2f}s",14)
    image.save(MEDIA/"near.png",optimize=True)


def fresh(folder):
    film=folder/"frames"
    image=Image.new("RGB",(1230,262),BG)
    for col,(name,title) in enumerate((("start.png","默认武装"),("offer.png","真实融合奖励"),("0079.png","取得后实战"))):
        with Image.open(film/name) as source:
            thumb=source.convert("RGB").resize((400,225),Image.Resampling.NEAREST)
        x=5+410*col
        image.paste(thumb,(x,28))
        label(image,x,5,title)
    image.save(MEDIA/"fresh.png",optimize=True)
    movie=MEDIA/"fresh.mp4"
    mp4(film,movie,5.5)
    (TESTS/"fresh.json").write_bytes((folder/"fresh.json").read_bytes())
    return details(movie)


def build(captures,game,fresh_folder):
    review={"review":"RC3.4.7","build":"0.7.0-rc3.4.6-b","groups":{}}
    catalog={"groups":{}}
    for key in STILLS:
        rows={}
        folder=captures/f"{key}-1280"
        gif(folder,MEDIA/f"{key}.gif",720,15,82)
        rows["light"]=details(MEDIA/f"{key}.gif")
        for width in (1280,821):
            movie=MEDIA/f"{key}-{width}.gif"
            gif(captures/f"{key}-{width}",movie,width,16,88)
            rows[str(width)]=details(movie)
        mp4(folder,MEDIA/f"{key}.mp4",11)
        rows["mp4"]=details(MEDIA/f"{key}.mp4")
        assert all(abs(item["duration"]-11)<.02 for item in rows.values())
        assert all(rows[str(w)]["width"]==w for w in (821,1280))
        stills(captures,key)
        review["groups"][key]=json.loads((captures/f"{key}-film-chrome.json").read_text())["groups"][key]
        (TESTS/f"{key}-trace.json").write_bytes((captures/f"{key}-film-trace.json").read_bytes())
        catalog["groups"][key]=rows
    closeups(captures)
    icons(game)
    catalog["fresh"]=fresh(fresh_folder)
    (TESTS/"film.json").write_text(json.dumps(review,ensure_ascii=False,indent=2)+"\n")
    (TESTS/"media.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("captures",type=Path)
    parser.add_argument("game",type=Path)
    parser.add_argument("fresh",type=Path)
    args=parser.parse_args()
    build(args.captures,args.game,args.fresh)
