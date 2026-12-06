"""Assemble a synchronized sheet from two running builds."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from make_boards import Board

TAGS = (("old", "RC3.3.3 B · 返修前"), ("a", "RC3.3.4 · 返修后"))


def protection(probe, broad, ev01):
    bounds = (275,185,1110,590)
    fixtures = [(probe, name) for name in ("base","fusion")]
    fixtures.extend((ev01, name) for name in ("rail","turn","fusion"))
    fixtures.extend((broad, f"{weapon}-{phase}") for weapon in ("cannon","drone","arc","missile","blade","shield")
                    for phase in ("idle","action"))
    for folder,scene in fixtures:
        old,new = [Image.open(folder / f"{tag}-{scene}.png").convert("RGB").crop(bounds) for tag,_ in TAGS]
        assert ImageChops.difference(old,new).getbbox() is None, (folder,scene)
    result = {"region":bounds, "differentPixels":0,
              "cases":[{"fixture":folder.name,"scene":scene} for folder,scene in fixtures]}
    (ROOT / "review/tests/protected-pixels.json").write_text(json.dumps(result,indent=2)+"\n")


def main():
    parser = argparse.ArgumentParser()
    for name in ("shots","probe","broad","ev01"):
        parser.add_argument(name,type=Path)
    parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
    args = parser.parse_args()
    protection(args.probe,args.broad,args.ev01)
    row = json.loads((args.shots / "ev02-film-chrome.json").read_text())["rows"][0]
    launch = row["barrages"]["rows"][0]["frame"]
    impact = row["barrages"]["firstImpact"]
    board = Board(1120,args.font)
    board.header("LOSTSHIP / RC3.3.4 / EV02", "猎手蜂群 · 分层翼甲与四机齐射",
                 "B 方案 · 图标评级 A 已签收 · 同场景实机")
    for col,(tag,label) in enumerate(TAGS):
        x = 26 + col * 688
        for img_row,(frame,crop,subject) in enumerate((
            (3,(446,208,834,516),"巡航与主舰轮廓"),
            (launch,(387,182,894,538),"实际齐射与短锁定"),
            (impact+1,(344,180,931,576),"实际命中与弹着火花"),
        )):
            file = args.shots / f"{tag}-rail/{frame:04d}.png"
            board.shot(file,x,128+322*img_row,663,295,label+" · "+subject,crop)
    board.image.save(ROOT / "review/media/ev02.png",optimize=True)

    header = Board(54,args.font)
    for col,(_,label) in enumerate(TAGS):
        header.text(17+col*560,8,label,20,"ice")
        header.text(17+col*560,35,"实际战斗（上） · 同帧四机及命中近景（下）",13,"muted")
    header.image.crop((0,0,1120,54)).save(args.shots / "ev02-header.png")


if __name__ == "__main__":
    main()
