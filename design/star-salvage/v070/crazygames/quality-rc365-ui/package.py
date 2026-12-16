"""Build or verify RC3.6.5: the UI pass on top of the RC3.6.4 packages.

Adds one stylesheet, src/rc365-ui.css, linked after every other stylesheet. Nothing else changes:
  * pixel type only at 12, 24, 36 and 48px so it stays sharp; system type for buttons and text
  * one amber action per screen; Back steps down to a plate
  * panels hug their content and dim the run behind them
  * a larger home call to action with icon tiles, 24px HUD readouts, results actions in a 2x2 grid
  * short panel and card entrances that stop under reduced motion or 减少动态效果
Gameplay, numbers, difficulty, saves, scripts, art and audio stay byte-for-byte RC3.6.4.
The same stylesheet ships in TapTap portrait R5.5 (../../taptap-portrait-review/portrait-r5/r55-ui).

Usage:
  python3 package.py packages/lostship-v070-rc3.6.5.zip
  python3 package.py packages/lostship-v070-rc3.6.5-sdk.zip --sdk
  python3 package.py packages/lostship-v070-rc3.6.5.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "quality-rc364-resume"))
from resume_fix import swap  # noqa: E402

PARENT_DIR = HERE.parent / "quality-rc364-resume" / "packages"
PARENTS = {
    False: (PARENT_DIR / "lostship-v070-rc3.6.4.zip",
            "e51e642a566fd3981dcd4dab19875578ca541fa7b0483f30d8a3aadd546d7160"),
    True: (PARENT_DIR / "lostship-v070-rc3.6.4-sdk.zip",
           "e361f131d3088505562ec49f8b81a4794c051dc98c95fb6e28c5b78d1bf1795a"),
}
PARENT_VERSION = "0.7.0-rc3.6.4"
VERSION = "0.7.0-rc3.6.5"
STYLE = "src/rc365-ui.css"
LAST_LINK = '<link rel="stylesheet" href="./src/rc363-ui.css">'
NEW_LINK = '<link rel="stylesheet" href="./src/rc365-ui.css">'
MAX_BYTES = 18_000_000
CHANGED = ["index.html", "round5-manifest.json", STYLE]


def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names)
        return {name: source.read(name) for name in names}


def link_last(html):
    """Link the UI sheet right after the last stylesheet, so it styles over every earlier round."""
    html = swap(html, LAST_LINK, LAST_LINK + NEW_LINK)
    assert html.rindex('rel="stylesheet"') == html.index(NEW_LINK) + len("<link ")
    assert html.index(NEW_LINK) < html.index("</head>")
    return html


def build(parent, sdk):
    assert STYLE not in parent
    suffix = ".sdk" if sdk else ""
    payload = dict(parent)
    payload[STYLE] = (HERE / "rc365-ui.css").read_bytes()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + suffix
    manifest.update(version=VERSION + suffix, review="RC3.6.5 Basic Launch", parentSha256=PARENTS[sdk][1])
    display = {key: value for key, value in manifest.items() if key != "files"}
    html, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                          lambda _: "window.SurvivorBuild = " + json.dumps(display, separators=(",", ":")) + ";",
                          parent["index.html"].decode())
    assert count == 1
    payload["index.html"] = link_last(html).encode()
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    # Numbers stay as signed off: the difficulty table is untouched and only these three files change.
    assert manifest["difficultyConfig"] == json.loads(parent["round5-manifest.json"])["difficultyConfig"]
    changed = sorted(name for name in payload if payload[name] != parent.get(name))
    assert changed == CHANGED, changed
    return payload


def write_zip(path, payload):
    with ZipFile(path, "w", ZIP_DEFLATED) as target:
        for name, data in sorted(payload.items()):
            info = ZipInfo(name, (2026, 12, 14, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            target.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("target", type=Path)
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--sdk", action="store_true")
    args = cli.parse_args()
    path, expected = PARENTS[args.sdk]
    assert digest(path.read_bytes()) == expected
    payload = build(archive(path), args.sdk)
    if not args.check:
        args.target.parent.mkdir(parents=True, exist_ok=True)
        write_zip(args.target, payload)
    assert archive(args.target) == payload
    assert max(args.target.stat().st_size, sum(map(len, payload.values()))) <= MAX_BYTES
    print(digest(args.target.read_bytes()), args.target.name, args.target.stat().st_size,
          sum(map(len, payload.values())), len(payload))


if __name__ == "__main__":
    main()
