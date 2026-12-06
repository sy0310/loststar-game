"""Compose real old/A/B synchronized frames and verify unrelated weapon pixels."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from make_boards import Board

TAGS = (("old","RC3.3.4 · 旧版"),("a","A · 稳定编队"),("b","B · 持续猎手"))


def protected(probe, broad, ev01):
    bounds = (275,185,1110,590)
    scenes = [(probe,key) for key in ("base","fusion")]
    scenes.extend((ev01,key) for key in ("rail","turn","fusion"))
    scenes.extend((broad,f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                  for phase in ("idle","action"))
    for folder,key in scenes:
        baseline,*images = [Image.open(folder/f"{tag}-{key}.png").convert("RGB").crop(bounds)
                            for tag,_ in TAGS]
        assert all(ImageChops.difference(baseline,image).getbbox() is None for image in images),(folder,key)
    (ROOT/"review/tests/protected-pixels.json").write_text(json.dumps({"region":bounds,
        "differentPixels":0,"cases":[{"source":folder.name,"scene":key} for folder,key in scenes]},indent=2)+"\n")


def build(shots, font):
    frames = json.loads((shots/"angles-a.json").read_text())
    first_shot = next(i for i,row in enumerate(frames["frames"]) if row["launched"])
    board = Board(1020,font)
    board.header("LOSTSHIP / RC3.3.5 / EV02","猎手蜂群 · 机身姿态与独立炮塔",
                 "三版同场景实机 · 轨道、弹道与 B 版图标保持")
    for col,(tag,label) in enumerate(TAGS):
        x = 26 + col*458
        for row,(idx,crop,key) in enumerate((
            (38,(436,209,843,514),"无目标巡航"),
            (first_shot,(388,189,895,546),"实际齐射"),
            (183,(313,149,961,574),"移动与密集战斗"),
        )):
            board.shot(shots/f"{tag}/{idx:04}.png", x, 128+289*row, 442, 260, label+" · "+key, crop)
    board.text(26,1001,"完整连续画面与时间轴见 GIF · 隔离 QA",16,"muted")
    board.image.save(ROOT/"review/media/ev02.png",optimize=True)

    header = Board(54,font)
    for col,(_,label) in enumerate(TAGS):
        header.text(15+396*col,8,label,20,"ice")
        header.text(15+396*col,36,"完整战斗（上） · 同帧近景（下）",12,"muted")
    header.image.crop((0,0,1188,54)).save(shots/"header.png")


def main():
    parser=argparse.ArgumentParser()
    for name in ("shots","probe","broad","ev01"):
        parser.add_argument(name,type=Path)
    parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args=parser.parse_args()
    protected(args.probe,args.broad,args.ev01)
    build(args.shots,args.font)


if __name__=="__main__":
    main()
