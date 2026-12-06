"""Compose before/after boards from synchronized game recordings."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
TAGS = (("old","RC3.3.1 A · 返修前"),("a","RC3.3.2 · 返修后"))


def build(shots, probe, broad, presentation, font):
    report=json.loads((shots/"ev01-film-chrome.json").read_text())["rows"][0]
    first=report["volleys"][0]["frame"]
    bounds=(275,185,1110,590)
    cases=[(probe,scene) for scene in ("base","fusion")]
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                 for phase in ("idle","action"))
    for folder,scene in cases:
        old,new=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert ImageChops.difference(old,new).getbbox() is None,scene
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":[scene for _,scene in cases],"bounds":bounds,"differentPixels":0,
    },indent=2)+"\n")

    reduction=json.loads(presentation.read_text())["aggregate"]["reduction"]*100
    board=Board(855,font)
    board.header("LOSTSHIP / RC3.3.2 / EV01","贯星轨炮 · 舰体与贯穿对照",
                 "签收 A 造型局部返修 · 同种子、同一战斗时点")
    phases=((first-2,"聚能", (570,290,817,451),230),
            (first+1,"贯穿与局部火花",(580,287,1143,461),205))
    for col,(tag,label) in enumerate(TAGS):
        for row,(frame,phase,crop,height) in enumerate(phases):
            board.shot(shots/f"{tag}-rail/{frame:04d}.png",26+688*col,141+row*305,666,height,
                       label+" · "+phase,crop)
    board.text(28,753,f"同一实机画幅局部近邻放大  ·  8 个相对姿态的炮体遮挡像素合计减少 {reduction:.1f}%",20,"ice")
    board.text(29,800,"上排看舰体与炮座的分层，下排看原光束轴及实际命中火花。",18,"muted")
    board.image.save(ROOT/"review/media/ev01.png",optimize=True)

    header=Board(52,font)
    for index,(_,label) in enumerate(TAGS):
        header.text(18+600*index,10,label,21,"ice")
        header.text(18+600*index,34,"完整战斗（上） · 炮口与真实击穿局部（下）",12,"muted")
    header.image.crop((0,0,1200,52)).save(shots/"ev01-header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for argument in ("shots","probe","broad","presentation"):
        parser.add_argument(argument,type=Path)
    parser.add_argument("--font",default=FONT)
    args=parser.parse_args()
    build(args.shots,args.probe,args.broad,args.presentation,args.font)
