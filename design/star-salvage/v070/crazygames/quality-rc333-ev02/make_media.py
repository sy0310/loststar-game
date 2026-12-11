"""Build EV02 visual evidence from synchronized captures in the actual packages."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
TAGS=(("old","RC3.3.2 · 原进化"),("a","A · 强化双弧翼"),("b","B · 分层翼甲"))


def protect(probe,broad,rail):
    bounds=(275,185,1110,590)
    cases=[(probe,scene) for scene in ("base","fusion")]
    cases.extend((rail,scene) for scene in ("rail","turn","fusion"))
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                 for phase in ("idle","action"))
    for folder,scene in cases:
        old,*others=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert all(ImageChops.difference(old,img).getbbox() is None for img in others),(folder,scene)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":[{"fixture":folder.name,"scene":scene} for folder,scene in cases],
        "region":bounds,"differentPixels":0,
    },indent=2)+"\n")


def build(shots,probe,base,broad,rail,font):
    evidence=json.loads((shots/"ev02-film-chrome.json").read_text())["rows"][0]["barrages"]
    first=evidence["rows"][0]["frame"]
    impact=evidence["firstImpact"]
    protect(probe,broad,rail)
    board=Board(1007,font)
    board.header("LOSTSHIP / RC3.3.3 / EV02","猎手蜂群 · 四机协同",
                 "W02 B 母版 · 合法 Boss 选卡 · 同条件实机")
    mother=ROOT.parent/"quality-rc32-weapons/review/art/drone/b/128.png"
    old=base/"assets/rc3/hunterswarm-64.png"
    for idx,(file,title,scale) in enumerate(((mother,"W02 B 定稿图标",1),(old,"旧猎手蜂群图标",2),
            (ROOT/"art/a/hunterswarm-128.png","A · 双弧翼",1),(ROOT/"art/b/hunterswarm-128.png","B · 分层翼甲",1))):
        x=26+342*idx
        board.asset(file,x,127,324,130,scale)
        board.text(x+7,262,title,19,"ice")
    for idx,(tag,label) in enumerate(TAGS):
        x=26+458*idx
        board.shot(shots/f"{tag}-rail/{first:04d}.png",x,311,443,250,f"{label} · 四机齐射",(399,187,881,552))
        board.shot(shots/f"{tag}-rail/{impact+1:04d}.png",x,623,443,250,f"{label} · 实际命中",(366,180,917,576))
    board.text(28,946,"游戏原位置及弹道 · 保留主舰轮廓 · 四架使用同一候选机体",18,"ice")
    board.text(28,977,"同种子、同模拟帧的完整运行包画面局部 · 隔离 QA",16,"muted")
    board.image.save(ROOT/"review/media/ev02.png",optimize=True)

    header=Board(54,font)
    for idx,(_,label) in enumerate(TAGS):
        header.text(14+idx*390,9,label,20,"ice")
        header.text(14+idx*390,36,"完整战斗（上） · 同帧四机近景（下）",12,"muted")
    header.image.crop((0,0,1170,54)).save(shots/"ev02-header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for argument in ("shots","probe","base","broad","rail"):
        parser.add_argument(argument,type=Path)
    parser.add_argument("--font",default=FONT)
    args=parser.parse_args()
    build(args.shots,args.probe,args.base,args.broad,args.rail,args.font)
