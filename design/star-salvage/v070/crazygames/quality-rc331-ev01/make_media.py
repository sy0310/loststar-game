"""Make review boards from the actual 1280x720 capture and the transparent production art."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
TAGS=(("old","RC3.2.13 A · 原进化"),("a","A · 长双导轨"),("b","B · 分段聚能"))


def protected(output, probe, broad):
    bounds=(275,185,1110,590)
    cases=[(probe,scene) for scene in ("base","fusion")]
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                 for phase in ("idle","action"))
    for folder,scene in cases:
        before, *candidates=[Image.open(folder/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert all(ImageChops.difference(before,img).getbbox() is None for img in candidates),scene
    capture_path=broad/"capture-chrome.json"
    extra=[]
    if capture_path.exists():
        samples=json.loads(capture_path.read_text())["samples"]
        for weapon in ("prism","gravity","repairpod"):
            assert samples["old-"+weapon]==samples["a-"+weapon]==samples["b-"+weapon]
            sequence=samples["old-"+weapon]["sequence"]
            if weapon=="prism":
                frame=next(row["frame"] for row in sequence if row["damage"]>0)
            else:
                frame=sequence[0]["frame"]+(4 if weapon=="gravity" else 25)
            base,*others=[Image.open(broad/f"{tag}-{weapon}/{frame:04d}.png").convert("RGB") for tag,_ in TAGS]
            assert all(ImageChops.difference(base,image).getbbox() is None for image in others),weapon
            extra.append({"weapon":weapon,"frame":frame,"differentPixels":0})
    (output/"review/tests/protected-pixels.json").write_text(json.dumps({
        "cases":[scene for _,scene in cases],"region":bounds,"differentPixels":0,
        "additionalSignedActiveFrames":extra,
    },indent=2)+"\n")


def build(shots, probe, base, broad, font):
    evidence=json.loads((shots/"ev01-film-chrome.json").read_text())["rows"][0]
    shot=evidence["volleys"][0]["frame"]
    protected(ROOT,probe,broad)
    board=Board(861,font)
    board.header("LOSTSHIP / RC3.3.1 / EV01","贯星轨炮 · 图标与实战贯穿",
                 "W01 B 母版 · 真实合法 Boss 卡取得 · 同种子、同模拟时点")
    mother=ROOT.parent/"quality-rc32-weapons/review/art/cannon/b/128.png"
    old=base/"assets/rc3/piercebeam-64.png"
    for idx,(file,title,magnification) in enumerate(((mother,"W01 B 脉冲主炮",1),(old,"原 EV01 图标",2),
          (ROOT/"art/a/piercebeam-128.png","A · 长双导轨",1),(ROOT/"art/b/piercebeam-128.png","B · 分段聚能",1))):
        x=26+342*idx
        board.asset(file,x,132,324,136,magnification)
        board.text(x+8,272,title,19,"ice")
    for col,(tag,caption) in enumerate(TAGS):
        x=26+458*col
        board.shot(shots/f"{tag}-rail/{shot-2:04}.png",x,318,443,205,f"{caption} · 出射前",(530,241,925,453))
        board.shot(shots/f"{tag}-rail/{shot:04}.png",x,577,443,214,f"{caption} · 真实贯穿",(580,268,1120,462))
    board.text(27,841,"实际游戏截图 · 同一充能与出射采样点 · 隔离 QA",16,"muted")
    board.image.save(ROOT/"review/media/ev01.png",optimize=True)

    header=Board(50,font)
    for idx,(_,caption) in enumerate(TAGS):
        header.text(15+426*idx,10,caption,20,"ice")
    header.text(15,34,"上：完整战斗视口　下：同一帧的机身、炮口与命中局部",12,"muted")
    header.image.crop((0,0,1278,50)).save(shots/"ev01-header.png")


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("shots",type=Path)
    cli.add_argument("probe",type=Path)
    cli.add_argument("base",type=Path)
    cli.add_argument("broad",type=Path)
    cli.add_argument("--font",default=FONT)
    args=cli.parse_args()
    build(args.shots,args.probe,args.base,args.broad,args.font)
