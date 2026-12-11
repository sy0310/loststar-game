"""Compare protected canvas regions and compose EV03 firing-direction evidence."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

TAGS=(("old","RC3.3.7 B · 返修前"),("revision","RC3.3.8 · 持续朝向"))
FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


def protect(probe,broad,rail,hunter):
    bounds=(275,185,1110,590)
    cases=[(probe,key) for key in ("base","fusion")]
    cases.extend((rail,key) for key in ("rail","turn","fusion"))
    cases.extend((hunter,key) for key in ("rail","base"))
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield","prism","gravity")
                 for phase in ("idle","action"))
    for folder,scene in cases:
        a,b=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag in ("old","a")]
        assert ImageChops.difference(a,b).getbbox() is None,(folder,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
      "region":bounds,"differentPixels":0,"cases":[{"fixture":folder.name,"scene":scene} for folder,scene in cases],
    },indent=2)+"\n")


def build(shots):
    motion=json.loads((shots/"hold-film.json").read_text())
    board=Board(1118,FONT)
    board.header("LOSTSHIP / RC3.3.8 / EV03","星链雷网 · 持续放电朝向",
                 "沿用 B 版双舱电容 · 已签收图标保留 · 同条件实机")
    cases=(
        (motion["first"]+1,(142,180,915,510),"原左向放电"),
        (121,(430,218,851,520),"主舰转向后的无目标间隔"),
        (motion["change"]+2,(364,171,1147,550),"真实换目标 · 电极转向过渡"),
    )
    for col,(tag,title) in enumerate(TAGS):
        for row,(frame,crop,scene) in enumerate(cases):
            board.shot(shots/f"{tag}/{frame:04}.png",26+688*col,128+320*row,663,296,title+" · "+scene,crop)
    board.image.save(ROOT/"review/media/ev03.png",optimize=True)
    header=Board(52,FONT)
    for col,(_,title) in enumerate(TAGS):
        header.text(15+512*col,8,title,19,"ice")
        header.text(15+512*col,34,"完整战斗（上） · 同帧发射器近景（下）",13,"muted")
    header.image.crop((0,0,1024,52)).save(shots/"header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for name in ("shots","probe","broad","rail","hunter"):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    protect(args.probe,args.broad,args.rail,args.hunter)
    build(args.shots)
