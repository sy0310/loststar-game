"""Verify protected battle frames and prepare the gated six-weapon review boards."""
import argparse
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc321-combat-weapons"))
from make_boards import Board

parser = argparse.ArgumentParser()
parser.add_argument("shots",type=Path)
parser.add_argument("--font",default="/System/Library/Fonts/Supplemental/Arial Unicode.ttf")
args = parser.parse_args()
protected = {}
test_dir = ROOT/"review/tests"
test_dir.mkdir(parents=True,exist_ok=True)
for weapon in ("missile","shield"):
    for phase in ("idle","action","result"):
        key = f"{weapon}-{phase}"
        crop = (290,143,953,582)
        images = [Image.open(args.shots/f"{tag}-{key}.png").convert("RGB").crop(crop) for tag in ("old","a","b")]
        for candidate in images[1:]:
            assert ImageChops.difference(images[0],candidate).getbbox() is None, key
        protected[key] = {"area":crop,"candidatesWithZeroDifferences":2}
(test_dir/"unchanged-pixels.json").write_text(json.dumps(protected,indent=2)+"\n")
for variant in ("a","b"):
    board = Board(827,args.font)
    board.header("LOSTSHIP  /  RC3.2.6  /  SIX WEAPONS","六武器同屏确认",
                 f"RC3.2.5 对照 RC3.2.6 {variant.upper()} · 已签收的六武器外观组合 B/B/A/A/B/B")
    for col,tag in enumerate(("old",variant)):
        build = "RC3.2.5" if tag == "old" else "RC3.2.6 "+variant.upper()
        for row,(phase,label) in enumerate((("action","六武器同场"),("dense","密集敌潮"))):
            board.shot(args.shots/f"{tag}-six-{phase}.png",26+688*col,137+337*row,668,287,f"{build} · {label}")
    board.text(26,806,"实际 1280×720 运行包 · 38 敌初始化的隔离 QA",16,"muted")
    board.image.save(ROOT/f"review/media/six-{variant}.png",optimize=True)
