"""Build or verify the TapTap portrait R5.5 packages (Chinese and international English).

Starts from the R5.4 resume packages and adds the CrazyGames RC3.6.5 UI stylesheet, nothing else:
  * pixel type snapped to 12, 24, 36 and 48px (R5.4 used 13, 18, 23.4, 28.47 and 43.68px)
  * 36px titles for level up and the run outcome, 24px for utility screens; long English outcome
    titles step down to 24px so they no longer wrap into four lines beside the ship art
  * 24px level-up card names with the slot type in its colour, 14px descriptions
  * an empty state for 航行纪录, a status light on the save line, panel and card entrances
  * short phones (height up to 700px) keep three level-up cards in view
Same rc365-ui.css as RC3.6.5. Scripts, weapon art, balance and every asset stay as signed off.

Usage:
  python3 package.py cn packages/lostship-taptap-r5.5-ui-cn.zip
  python3 package.py en packages/lostship-taptap-r5.5-ui-en.zip
  python3 package.py en packages/lostship-taptap-r5.5-ui-en.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
CRAZYGAMES = HERE.parents[2] / "crazygames"
sys.path.insert(0, str(CRAZYGAMES / "quality-rc364-resume"))
from resume_fix import swap  # noqa: E402

PARENT_DIR = HERE.parent / "r54-resume" / "packages"
PARENTS = {
    "cn": (PARENT_DIR / "lostship-taptap-r5.4-resume-cn.zip",
           "b34d8f474766c0779c211347d850e2e9143facdc7802cf707e75952cd742258a"),
    "en": (PARENT_DIR / "lostship-taptap-r5.4-resume-en.zip",
           "e126cd38b8e31f8eb9f211a6c2726eda9f0b63d4f070219d8850cc769e3e37a0"),
}
ROOT = "lostship-star-surge/"
STYLE_SOURCE = CRAZYGAMES / "quality-rc365-ui" / "rc365-ui.css"
STYLE = "src/rc365-ui.css"
LAST_LINK = '<link rel="stylesheet" href="./src/r53-portrait.css">\n'
NEW_LINK = '    <link rel="stylesheet" href="./src/rc365-ui.css">\n'
PARENT_VERSION = "0.7.0-rc3.6.4-taptap.4-portrait-r5.4-resume-"
VERSION = "0.7.0-rc3.6.5-taptap.4-portrait-r5.5-ui-"
GROWTH_BYTES = 20_000  # the stylesheet may add at most this much to the R5.4 package
CHANGED = ["index.html", "round5-manifest.json", STYLE]


def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names) and all(name.startswith(ROOT) for name in names)
        return {name[len(ROOT):]: source.read(name) for name in names}


def build(parent, lang):
    assert STYLE not in parent
    payload = dict(parent)
    payload[STYLE] = STYLE_SOURCE.read_bytes()

    version = VERSION + lang
    html = swap(parent["index.html"].decode(), '"version":"' + PARENT_VERSION + lang + '"',
                '"version":"' + version + '"')
    # The UI sheet loads after every earlier round, R5.3's r53-portrait.css included.
    html = swap(html, LAST_LINK, LAST_LINK + NEW_LINK)
    assert html.rindex('rel="stylesheet"') == html.index(NEW_LINK) + len("    <link ")
    assert html.index(NEW_LINK) < html.index("</head>")
    payload["index.html"] = html.encode()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + lang
    manifest["version"] = version
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    shown = json.loads(re.search(r"window\.SurvivorBuild = (\{[^\n]+\});", html).group(1))
    assert shown["version"] == version
    # Every script, asset, weapon icon, sprite and number stays exactly as signed off.
    assert manifest["difficultyConfig"] == json.loads(parent["round5-manifest.json"])["difficultyConfig"]
    changed = sorted(name for name in payload if payload[name] != parent.get(name))
    assert changed == CHANGED, changed
    return payload


def write_zip(path, payload):
    with ZipFile(path, "w", ZIP_DEFLATED) as target:
        for name, data in sorted(payload.items()):
            info = ZipInfo(ROOT + name, (2026, 12, 14, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            target.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def main():
    cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    cli.add_argument("lang", choices=sorted(PARENTS))
    cli.add_argument("target", type=Path)
    cli.add_argument("--check", action="store_true")
    args = cli.parse_args()
    path, expected = PARENTS[args.lang]
    assert digest(path.read_bytes()) == expected
    payload = build(archive(path), args.lang)
    if not args.check:
        args.target.parent.mkdir(parents=True, exist_ok=True)
        write_zip(args.target, payload)
    assert archive(args.target) == payload
    assert args.target.stat().st_size <= path.stat().st_size + GROWTH_BYTES
    print(digest(args.target.read_bytes()), args.target.name, args.target.stat().st_size,
          sum(map(len, payload.values())), len(payload))


if __name__ == "__main__":
    main()
