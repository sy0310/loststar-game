"""Build EV03 review images from synchronized running game captures."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

TAGS=(("old","RC3.3.6 · 原进化"),("a","A · 串级线圈"),("b","B · 双舱电容"))


def protect(probe,broad,rail,hunter):
    bounds=(275,185,1110,590)
    cases=[(probe,key) for key in ("base","fusion")]
    cases.extend((rail,key) for key in ("rail","turn","fusion"))
    cases.extend((hunter,key) for key in ("rail","base"))
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield","prism","gravity")
                 for phase in ("idle","action"))
    for folder,scene in cases:
        old,*others=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert all(ImageChops.difference(old,im).getbbox() is None for im in others),(folder,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":[{"fixture":folder.name,"scene":scene} for folder,scene in cases],
        "region":bounds,"differentPixels":0,
    },indent=2)+"\n")


def build(shots,base):
    row=json.loads((shots/"ev03-film-chrome.json").read_text())["rows"][0]
    event=row["barrages"]["rows"][0]["frame"]
    subsequent=row["barrages"]["rows"][4]["frame"]
    mother=ROOT.parent/"quality-rc32-weapons/review/art/arc/a/128.png"
    old=base/"assets/rc3/chainstorm-64.png"
    font="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
    board=Board(1020,font)
    board.header("LOSTSHIP / RC3.3.7 / EV03","星链雷网 · 电弧线圈进化",
                 "W03 A 母版 · 原真实四段跳链 · 同条件实机")
    for col,(file,title,scale) in enumerate(((mother,"W03 A 定稿母版",1),
             (old,"原星链雷网",2),(ROOT/"art/a/chainstorm-128.png","A · 串级线圈",1),
             (ROOT/"art/b/chainstorm-128.png","B · 双舱电容",1))):
        x=26+342*col
        board.asset(file,x,127,324,130,scale)
        board.text(x+7,262,title,19,"ice")
    for col,(tag,title) in enumerate(TAGS):
        x=26+458*col
        for row_no,(frame,crop,key) in enumerate((
            (event+1,(124,139,944,561),"首轮实际跳链"),
            (subsequent+1,(114,145,1126,616),"移舰后的实际放电"),
        )):
            board.shot(shots/f"{tag}-rail/{frame:04d}.png",x,309+310*row_no,443,267,title+" · "+key,crop)
    board.text(26,944,"实际首段由发射器出口绘制 · 后续每段接续原命中位置",18,"ice")
    board.text(26,975,"同种子同帧 · 隔离 QA · 原引擎伤害与短暂停敌",16,"muted")
    board.image.save(ROOT/"review/media/ev03.png",optimize=True)

    header=Board(52,font)
    for col,(_,title) in enumerate(TAGS):
        header.text(15+col*380,8,title,20,"ice")
        header.text(15+col*380,34,"完整战斗（上） · 同帧链路近景（下）",12,"muted")
    header.image.crop((0,0,1140,52)).save(shots/"header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for name in ("shots","base","probe","broad","rail","hunter"):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    protect(args.probe,args.broad,args.rail,args.hunter)
    build(args.shots,args.base)
