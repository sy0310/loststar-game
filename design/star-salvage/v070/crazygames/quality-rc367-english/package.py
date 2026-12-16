from pathlib import Path
from argparse import ArgumentParser
from english_review import build, output

here = Path(__file__).resolve().parent
cli = ArgumentParser()
cli.add_argument("target", type=Path)
cli.add_argument("--sdk", action="store_true")
cli.add_argument("--check", action="store_true")
args = cli.parse_args()
suffix = ".sdk" if args.sdk else ""
parent = here.parent / "quality-rc366-motion/packages" / ("lostship-v070-rc3.6.6" + ("-sdk" if args.sdk else "") + ".zip")
expected = ("4dc90b8f5e766a35e1100e7df6deb659d2ee90367e33b6b5eaa80f11a7a12139" if args.sdk else
            "c3ab57d633ad3336ac68c9440f160387b04adad01239557971006b8c699d921b")
data = build(parent, expected, "", "0.7.0-rc3.6.6"+suffix, "0.7.0-rc3.6.7"+suffix, here/"compact-upgrades.css")
output(args.target, data, args.check)
