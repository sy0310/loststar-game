"""Build or verify the TapTap portrait R5.4 packages (Chinese and international English).

Starts from the R5.3 polish packages and adds the CrazyGames RC3.6.4 resume fix, nothing else:
  * 继续上次 waits only for the zone and boss art the saved moment draws (R5.3 waited for every
    later image, so one image that would not load blocked the resume)
  * the background queue keeps retrying instead of giving up after about two minutes
  * while waiting the save bar says so; on failure the button reads 重试续关 and resumes again
  * four English strings for those messages
Same art.js and resume_fix.py as RC3.6.4. Weapon art, balance and every asset stay as signed off.

Usage:
  python3 package.py cn packages/lostship-taptap-r5.4-resume-cn.zip
  python3 package.py en packages/lostship-taptap-r5.4-resume-en.zip
  python3 package.py en packages/lostship-taptap-r5.4-resume-en.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
SHARED = HERE.parents[2] / "crazygames" / "quality-rc364-resume"
sys.path.insert(0, str(SHARED))
from resume_fix import patch_english, patch_game, swap  # noqa: E402

PARENT_DIR = HERE.parent / "r53-polish" / "packages"
PARENTS = {
    "cn": (PARENT_DIR / "lostship-taptap-r5.3-polish-cn.zip",
           "87f17f94f33760c95dbe16520165003beff15929095aec8b746d3177d5eec621"),
    "en": (PARENT_DIR / "lostship-taptap-r5.3-polish-en.zip",
           "49440ed0d486b04d2d8ea7bb92a2426db2ddfdbd53ecd2bcdfbc274f485e4199"),
}
ROOT = "lostship-star-surge/"
PARENT_ART_SHA = "570454217fde4cfb0a71869a63e98eedf101326b94a33c58b4b7c52aa62c50d5"
PARENT_VERSION = "0.7.0-rc3.6.3-taptap.4-portrait-r5.3-polish-"
VERSION = "0.7.0-rc3.6.4-taptap.4-portrait-r5.4-resume-"
GROWTH_BYTES = 50_000  # the fix may add at most this much to the R5.3 package
CHANGED = ["index.html", "round5-manifest.json", "src/art.js", "src/english.js", "src/game.js"]


def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names) and all(name.startswith(ROOT) for name in names)
        return {name[len(ROOT):]: source.read(name) for name in names}


def build(parent, lang):
    assert digest(parent["src/art.js"]) == PARENT_ART_SHA
    payload = dict(parent)
    payload["src/art.js"] = (SHARED / "art.js").read_bytes()
    payload["src/game.js"] = patch_game(parent["src/game.js"].decode()).encode()
    payload["src/english.js"] = patch_english(parent["src/english.js"].decode()).encode()

    version = VERSION + lang
    html = swap(parent["index.html"].decode(), '"version":"' + PARENT_VERSION + lang + '"',
                '"version":"' + version + '"')
    payload["index.html"] = html.encode()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + lang
    manifest["version"] = version
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    shown = json.loads(re.search(r"window\.SurvivorBuild = (\{[^\n]+\});", html).group(1))
    assert shown["version"] == version
    # Every asset, weapon icon, sprite and number stays exactly as signed off.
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
