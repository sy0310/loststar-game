"""Synchronized W07 captures from the baseline and two actual runtime packages."""
import argparse
import json
from pathlib import Path
import sys
from PIL import Image, ImageChops

ROOT=Path(__file__).resolve().parent
PRIOR=ROOT.parent/"quality-rc327-weapons"
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

FONT="/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
TAGS=(("old","RC3.2.8 基线"),("a","A · 分离折射碎片"),("b","B · 短促棱镜脉冲"))


def build(shots,font):
    trace=json.loads((shots/"capture-chrome.json").read_text())["samples"]
    for key in ("prism","gravity","repairpod","mix1","mix2","dense","approved"):
        for candidate in ("a","b"):
            assert trace["old-"+key]==trace[candidate+"-"+key],key
    crystal=trace["old-prism"]
    assert crystal["after"]["fired"]["prism"]==4 and crystal["after"]["damage"]["prism"]==240
    launch=crystal["sequence"][0]["frame"]
    hit=next(row["frame"] for row in crystal["sequence"] if row["damage"]>0)
    phases=((launch,"实际出射",(30,0,150,156)),(launch+3,"真实飞行",(56,0,210,150)),
            (hit+1,"真实接触",(154,161,240,243)))

    locked=["prism-idle","gravity-action","repairpod-action","approved-action"]
    if (shots/"locked-chrome.json").exists():
        locked.extend(f"{key}-{phase}" for key in ("cannon","drone","arc","missile","blade","shield")
                      for phase in ("idle","action"))
    rectangle=(275,150,1000,605)
    for key in locked:
        a,b,c=[Image.open(shots/f"{tag}-{key}.png").convert("RGB").crop(rectangle) for tag,_ in TAGS]
        assert ImageChops.difference(a,b).getbbox() is None,key
        assert ImageChops.difference(a,c).getbbox() is None,key
    (ROOT/"review/tests/paired-pixels.json").write_text(json.dumps({
        "lockedScenes":locked,"bounds":rectangle,"differingPixels":0,"fired":4,"damage":240,
    },indent=2)+"\n")

    board=Board(1114,font)
    board.header("LOSTSHIP / RC3.2.9 / W07","折跃棱镜 · 攻击动态",
        "实际出射、真实飞行和命中 · 同种子同一模拟时点")
    board.asset(PRIOR/"review/art/prism/a/128.png",26,128,220,122,1)
    board.asset(PRIOR/"art/native/a/prism-0.png",258,128,212,122,3)
    board.asset(ROOT/"art/raw/a/impact-1.png",484,128,212,122,3)
    board.asset(ROOT/"art/raw/b/impact-1.png",708,128,212,122,3)
    board.text(28,254,"锁定 A 版 UI 原图",17,"ice")
    board.text(259,254,"锁定主体像素（3×）",17,"ice")
    board.text(485,254,"A：离散折射碎片（3×）",17,"ice")
    board.text(709,254,"B：分段几何切光（3×）",17,"ice")
    board.text(954,163,"三个版本均为 4 发",20,"muted")
    board.text(954,197,"累计伤害均为 240",20,"muted")
    for row,(tag,label) in enumerate(TAGS):
        for col,(frame,phase,crop) in enumerate(phases):
            board.shot(shots/f"{tag}-prism/{frame:04d}.png",26+458*col,293+269*row,444,215,
                f"{label} · {phase}",crop)
    board.text(26,1091,"实际运行包 Canvas · 近邻裁切放大 · 隔离 QA",16,"muted")
    board.image.save(ROOT/"review/media/prism.png",optimize=True)

    cofire=(shots/"optics-chrome.json").exists()
    board=Board(465,font)
    board.header("LOSTSHIP / W03 + W07","电弧与棱镜同场",
                 "W03 与双节点 W07 同时触发 · 原版与两个候选" if cofire else
                 "混装夹具中各装备的实际表现 · 原版与两个候选")
    for col,(tag,label) in enumerate(TAGS):
        source=f"{tag}-cofire.png" if cofire else f"{tag}-mix1-action.png"
        board.shot(shots/source,26+458*col,131,444,248,label)
    board.text(26,435,"实际运行包 Canvas · 同种子、同模拟时点",16,"muted")
    board.image.save(ROOT/"review/media/mixed-prism.png",optimize=True)

    header=Image.new("RGB",(420*3,54),"#101725")
    for index,(_,label) in enumerate(TAGS):
        part=Board(54,font)
        part.text(18,13,label,21,"ice")
        header.paste(part.image.crop((0,0,420,54)),(420*index,0))
    header.save(shots/"prism-header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("shots",type=Path)
    parser.add_argument("--font",default=FONT)
    args=parser.parse_args()
    build(args.shots,args.font)
