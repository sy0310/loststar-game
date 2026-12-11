"""Produce EV04 review evidence from synchronized actual-game frames."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

TAGS=(("old","RC3.3.8 · 原进化"),("a","A · 长矛追踪弹"),("b","B · 重装彗星弹"))
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


def protect(probe,broad,ev01,ev02,ev03):
    bounds=(275,185,1110,590)
    cases=[(probe,scene) for scene in ("base","fusion")]
    cases.extend((ev01,scene) for scene in ("rail","turn","fusion"))
    cases.extend((ev02,scene) for scene in ("rail","base"))
    cases.extend((ev03,scene) for scene in ("rail","base"))
    cases.extend((broad,f"{weapon}-{stage}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                 for stage in ("idle","action"))
    for folder,scene in cases:
        base,*others=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert all(ImageChops.difference(base,im).getbbox() is None for im in others),(folder,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "region":bounds,"differentPixels":0,
        "cases":[{"source":folder.name,"scene":scene} for folder,scene in cases],
    },indent=2)+"\n")


def build(shots,base):
    result=json.loads((shots/"ev04-film-chrome.json").read_text())["rows"][0]["episodes"]
    launch=result["launches"][3]["frame"]
    impact=result["blasts"][0]["frame"]
    root=ROOT/"art"
    mother=ROOT.parent/"quality-rc324-weapons/review/art/missile/a/128.png"
    board=Board(1260,FONT)
    board.header("LOSTSHIP / RC3.3.9 / EV04","彗星弹幕 · 震荡导弹进化",
                 "W04 A 定稿母版 · 同条件原引擎四连发与弹着")
    items=((mother,"W04 A 定稿母版",1),(base/"assets/rc3/meteorbarrage-64.png","原彗星弹幕",2),
           (root/"a/meteorbarrage-128.png","A · 长矛追踪弹",1),
           (root/"b/meteorbarrage-128.png","B · 重装彗星弹",1))
    for index,(icon,title,scale) in enumerate(items):
        x=26+342*index
        board.asset(icon,x,127,324,130,scale)
        board.text(x+7,262,title,19,"ice")
    sequence=(
        (launch,(350,179,874,604),"首轮第四枚出射"),
        (min(launch+3,impact-1),(329,190,882,620),"真实飞行与尾喷"),
        (impact+2,(275,188,932,674),"原爆点与冲击波"),
    )
    for index,(tag,title) in enumerate(TAGS):
        x=26+458*index
        for row,(frame,crop,phase) in enumerate(sequence):
            file=shots/f"{tag}-rail/{(frame+1)//2:04}.png"
            with Image.open(file) as source:
                width,height=source.size
            actual=tuple(round(value*(width/1280 if index%2==0 else height/720)) for index,value in enumerate(crop))
            board.shot(file,x,308+305*row,443,270,title+" · "+phase,actual)
    board.text(27,1232,"场景、弹道与命中由实际游戏计算 · 隔离 QA",16,"muted")
    board.image.save(ROOT/"review/media/ev04.png",optimize=True)

    header=Board(52,FONT)
    for idx,(_,label) in enumerate(TAGS):
        header.text(15+380*idx,8,label,19,"ice")
        header.text(15+380*idx,34,"完整战斗（上） · 同帧导弹近景（下）",12,"muted")
    header.image.crop((0,0,1140,52)).save(shots/"header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for name in ("shots","base","probe","broad","ev01","ev02","ev03"):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    protect(args.probe,args.broad,args.ev01,args.ev02,args.ev03)
    build(args.shots,args.base)
