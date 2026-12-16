from pathlib import Path
from argparse import ArgumentParser
import sys
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[2]/"crazygames/quality-rc367-english"))
from english_review import build, output

cli = ArgumentParser()
cli.add_argument("lang", choices=["en"])
cli.add_argument("target", type=Path)
cli.add_argument("--check", action="store_true")
args = cli.parse_args()
parent = here.parent/"r57-motion/packages/lostship-taptap-r5.7-motion-en.zip"
data = build(parent, "8236d1d973e1f38ad8576134eb8ff330eb0246617cbeed4fdb858af7a80d0d5c",
             "lostship-star-surge/", "0.7.0-rc3.6.7-taptap.4-portrait-r5.7-motion-en",
             "0.7.0-rc3.6.7-taptap.4-portrait-r5.8-english-en", here/"compact-upgrades.css")
output(args.target, data, args.check)
