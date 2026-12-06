"""Verify the frozen steering traces and compose two real same-state builds."""
import argparse
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from make_boards import Board

TAGS = (("old","RC3.3.5 A · 原稳定编队"),("a","RC3.3.6 · 精修稳定编队"))


def protect(probe, broad, rail):
    bounds = (275,185,1110,590)
    cases = [(probe,key) for key in ("base","fusion")]
    cases.extend((rail,key) for key in ("rail","turn","fusion"))
    cases.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                 for phase in ("idle","action"))
    for folder,key in cases:
        old,new = [Image.open(folder/f"{tag}-{key}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert ImageChops.difference(old,new).getbbox() is None, (folder,key)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({
        "region":bounds,"differentPixels":0,
        "cases":[{"source":folder.name,"scene":key} for folder,key in cases],
    },indent=2)+"\n")


def compare(shots, reduced):
    summary = {}
    for run,folder in (("normal",shots),("reduced",reduced)):
        old,new = [json.loads((folder/f"angles-{tag}.json").read_text()) for tag,_ in TAGS]
        assert len(old["frames"]) == len(new["frames"]) == 264
        shot_count = 0
        for source, revision in zip(old["frames"],new["frames"]):
            for key in ("time","player","nodes","launched"):
                assert source[key]==revision[key],(run,key,source["time"])
            for layer in ("ev02_hunter","ev02_mount"):
                before,after = ([row[1:4] for row in record["angles"] if row[0]==layer]
                                for record in (source,revision))
                assert before==after and len(after)==4,(run,layer,source["time"])
            shot_count += len(source["launched"])
        bodies = [[row[3] for row in frame["angles"] if row[0]=="ev02_hunter"] for frame in new["frames"]]
        peak = max(abs(math.atan2(math.sin(b-a),math.cos(b-a)))
                   for before,after in zip(bodies,bodies[1:]) for a,b in zip(before,after))
        summary[run] = {"frames":264,"confirmedLaunches":shot_count,"matchingBodyAndMountAngles":True,
                        "maxStepDegrees":round(math.degrees(peak),3)}
    (ROOT/"review/tests/locked-orientation.json").write_text(json.dumps(summary,indent=2)+"\n")


def build(shots,font):
    trace=json.loads((shots/"angles-a.json").read_text())["frames"]
    launch=next(i for i,row in enumerate(trace) if row["launched"])
    sequence = (
        (38,(438,230,842,503),"无目标巡航"),
        (launch+1,(378,175,904,555),"实弹齐射与短锁定"),
        (135,(362,180,918,540),"主舰移动与实际交战"),
    )
    board=Board(1110,font)
    board.header("LOSTSHIP / RC3.3.6 / EV02","猎手蜂群 · 稳定编队精修",
                 "已签收 UI 图标沿用 · 左右同状态实机")
    for col,(tag,title) in enumerate(TAGS):
        for row,(idx,crop,key) in enumerate(sequence):
            board.shot(shots/f"{tag}/{idx:04}.png",26+688*col,128+322*row,663,295,title+" · "+key,crop)
    board.image.save(ROOT/"review/media/ev02.png",optimize=True)
    header=Board(50,font)
    for col,(_,title) in enumerate(TAGS):
        header.text(16+col*512,8,title,19,"ice")
        header.text(16+col*512,34,"完整战斗（上） · 同帧近景（下）",12,"muted")
    header.image.crop((0,0,1024,50)).save(shots/"header.png")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    for name in ("shots","reduced","probe","broad","rail"):
        parser.add_argument(name,type=Path)
    parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=parser.parse_args()
    protect(args.probe,args.broad,args.rail)
    compare(args.shots,args.reduced)
    build(args.shots,args.font)
