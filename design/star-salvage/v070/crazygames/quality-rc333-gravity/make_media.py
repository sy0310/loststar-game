"""Assemble synchronized, game-rendered W08 evidence and validate locked pixels."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

TAGS = (("old","RC3.2.12 基线"),("a","A · 向心压力波"),("b","B · 引力漩涡"))
FONT = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"


def verify(shots):
    report = json.loads((shots/"capture-chrome.json").read_text())["samples"]
    for scene in ("prism","gravity","repairpod","mix1","mix2","dense","approved"):
        assert report[f"old-{scene}"] == report[f"a-{scene}"] == report[f"b-{scene}"], scene
    assert (shots/"locked-chrome.json").exists()
    cases = [f"{weapon}-{phase}" for weapon in ("prism","repairpod","approved","cannon","drone","arc","missile","blade","shield")
             for phase in ("idle","action")]
    bounds = (275,150,1000,605)
    for scene in cases:
        base, *candidates = [Image.open(shots/f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        for candidate in candidates:
            assert ImageChops.difference(base,candidate).getbbox() is None, scene
    gravity = report["old-gravity"]
    (ROOT/"review/tests/paired-pixels.json").write_text(json.dumps({
        "protectedScenes":cases,"crop":bounds,"differingPixels":0,
        "radius":gravity["events"]["firstWell"][2],"actualPull":gravity["pull"],
    },indent=2)+"\n")
    return gravity


def make_local(shots, font, media, gravity):
    first = gravity["sequence"][0]["frame"]
    board = Board(1022,font)
    board.header("LOSTSHIP / RC3.2.13 / W08","引力锚 · 技能动态",
                 "同种子 · 同一作用半径 · 同一模拟时点")
    ui = ROOT.parent/"quality-rc327-weapons/review/art/gravity/a/128.png"
    anchor = ROOT.parent/"quality-rc328-rework/art/raw/gravity-0.png"
    board.asset(ui,26,125,220,128,1)
    board.asset(anchor,264,125,220,128,2)
    board.text(32,257,"已签收 A 版 UI",17,"ice")
    board.text(270,257,"已签收机械锚体（2×）",17,"ice")
    board.text(526,150,"A 的双层分段波往里压缩，B 的螺旋流带将粒子卷向锚心。",22,"ice")
    board.text(526,194,"同样的实际范围，敌机按原有速度被拉近。",20,"muted")

    for row,(tag,label) in enumerate(TAGS):
        for col,(frame,phase) in enumerate(((first,"首次触发"),(first+4,"中段吸附"),(first+6,"接近锚心"))):
            board.shot(shots/f"{tag}-gravity/{frame:04}.png",26+458*col,288+row*234,444,192,
                       f"{label} · {phase}",(52,60,328,276))
    board.text(26,994,"实际游戏 Canvas · 局部近邻裁切 · 隔离 QA",16,"muted")
    board.image.save(media/"gravity.png",optimize=True)

    header = Board(52,font)
    for i,(_,label) in enumerate(TAGS):
        header.text(18 + i*414,13,label,21,"ice")
    header.image.crop((0,0,1242,52)).save(shots/"gravity-header.png")


def make_native(shots, media):
    report = json.loads((shots/"native-full.json").read_text())
    frame = report[0]["screenshotFrame"]
    for tag,_ in TAGS:
        for suffix,source,width,height in (
            ("1280",shots/f"{tag}-native/{frame:04d}.png",1280,720),
            ("821",shots/f"{tag}-821-no-preference.png",821,462),
        ):
            with Image.open(source) as screenshot:
                assert screenshot.size == (width,height)
                screenshot.save(media/f"native-{tag}-{suffix}.png",optimize=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("shots",type=Path)
    parser.add_argument("--font",default=FONT)
    parser.add_argument("--native",action="store_true")
    args=parser.parse_args()
    media=ROOT/"review/media"
    if args.native:
        make_native(args.shots,media)
    else:
        make_local(args.shots,args.font,media,verify(args.shots))
