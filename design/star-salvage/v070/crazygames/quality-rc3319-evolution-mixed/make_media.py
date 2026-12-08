"""Encode game captures as review GIFs, MP4s, and paired full HUD stills."""
import argparse
import json
from hashlib import sha256
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
MEDIA=ROOT/"review/media"
REPORT=ROOT/"review/tests"
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
DARK="#111a29"
LIGHT="#f0f3ff"
MUTED="#b7c8e2"
GROUPS=["line","guard","boss"]
STILLS={
    "line":((17,"贯穿束与晶片"),(48,"机群与短链")),
    "guard":((17,"首轮反冲与切入"),(78,"引力收束与弹幕")),
    "boss":((30,"首轮多武器叠加"),(125,"六槽混装与 Boss 二阶段")),
}


def ffmpeg(*args):
    subprocess.run(["ffmpeg","-v","error","-y","-threads","2",*map(str,args)],check=True)


def meta(path):
    probe=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0",
        "-show_entries","stream=width,height,nb_frames:format=duration","-of","json",str(path)])
    parsed=json.loads(probe)
    return {**parsed["streams"][0],"duration":float(parsed["format"]["duration"]),
            "bytes":path.stat().st_size,"sha256":sha256(path.read_bytes()).hexdigest()}


def words(image,x,y,title,size=20,color=LIGHT):
    ImageDraw.Draw(image).text((x,y),title,font=ImageFont.truetype(FONT,size),fill=color)


def shot(folder,index,w,h):
    with Image.open(folder/f"{index:04}.png") as im:
        return im.convert("RGB").resize((w,h),Image.Resampling.NEAREST)


def overview(game,sample):
    recipes={row["evolution"]:row["name"] for report in sample["groups"].values() for row in report["receipts"]}
    assert len(recipes)==8 and len(set(recipes.values()))==8
    # This is the order of EVO in the signed game's manifest iconScope.
    manifest=json.loads((game/"round5-manifest.json").read_text())
    ids=[id for id in manifest["iconScope"] if id in recipes]
    assert len(ids)==8
    sheet=Image.new("RGB",(1008,505),DARK)
    words(sheet,18,13,"八件进化武器 · 签收图标",25)
    words(sheet,776,21,"128 px / HUD 16 px",17,MUTED)
    for i,id in enumerate(ids):
        x=16+(i%4)*249
        y=60+(i//4)*219
        ImageDraw.Draw(sheet).rectangle((x,y,x+229,y+198),fill="#182538",outline="#3a4e69")
        words(sheet,x+11,y+9,f"EV{i+1:02}  {recipes[id]}",20)
        for size,offset,down in ((128,16,57),(16,175,109)):
            filename=game/"assets/rc32"/f"{id}-{size}.png"
            with Image.open(filename) as raw:
                icon=raw.convert("RGBA")
                assert icon.size==(size,size) and icon.getchannel("A").getextrema()==(0,255)
                sheet.paste(icon,(x+offset,y+down),icon)
    sheet.save(MEDIA/"icons.png",optimize=True)


def stills(root,key):
    sheet=Image.new("RGB",(1240,780),DARK)
    for ix,(label,width) in enumerate((("完整桌面 1280×720",1280),("紧凑桌面 821×462",821))):
        x=14+ix*618
        words(sheet,x,9,label,23)
        for row,(frame,scene) in enumerate(STILLS[key]):
            y=48+row*359
            sheet.paste(shot(root/f"{key}-{width}",frame,598,336),(x,y+26))
            words(sheet,x,y-2,scene+"  "+f"{(frame+1)/24:.2f} s",18,MUTED)
    sheet.save(MEDIA/f"{key}-stills.png",optimize=True)


def make(root,game):
    result={"build":"0.7.0-rc3.3.18-a","fps":24,"groups":{}}
    source={"groups":{}}
    for key in GROUPS:
        log=json.loads((root/f"{key}-film-chrome.json").read_text())
        source["groups"].update(log["groups"])
        movie=MEDIA/f"{key}.mp4"
        gif=MEDIA/f"{key}.gif"
        ffmpeg("-framerate",24,"-start_number",0,"-i",root/f"{key}-1280"/"%04d.png",
               "-t",11,"-c:v","libx264","-preset","fast","-crf",16,"-threads",2,
               "-pix_fmt","yuv420p","-movflags","+faststart",movie)
        ffmpeg("-i",movie,"-filter_complex_threads",2,"-filter_complex",
            "fps=15,scale=704:-2:flags=neighbor,split[i][j];[i]palettegen=max_colors=72:stats_mode=diff[p];[j][p]paletteuse=dither=none:diff_mode=rectangle",
            "-loop",0,gif)
        stills(root,key)
        result["groups"][key]={"gif":meta(gif),"mp4":meta(movie),"stills":[row[0] for row in STILLS[key]]}
        assert all(result["groups"][key][item]["duration"] in (10.99,11,11.01) for item in ("gif","mp4"))
        (REPORT/f"{key}-trace.json").write_bytes((root/f"{key}-trace.json").read_bytes())
    overview(game,source)
    for setting,value in log.items():
        if setting!="groups":
            source[setting]=value
    (REPORT/"mixed-chrome.json").write_text(json.dumps(source,ensure_ascii=False,indent=2)+"\n")
    (REPORT/"media.json").write_text(json.dumps(result,indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("captures",type=Path)
    parser.add_argument("game",type=Path)
    args=parser.parse_args()
    make(args.captures,args.game)
