"""Build or verify the TapTap portrait R5.3 polish packages (Chinese and international English).

Starts from the signed-21-review.1 packages and carries over the RC3.6.3 fixes that fit portrait:
  * the start button waits only for the opening art; later zones and bosses load in the background,
    and a resumed run waits for everything (same art.js as CrazyGames RC3.6.3)
  * far star fields lifted at load
  * UI and weapon icons (shared with RC3.6.3): HUD icons stop blanking out, records show plain rule
    names, the archive count says what it counts, locked slots show "?", English names hyphenate
  * portrait only: weapon rank badges get their own row inside the slot instead of covering the hint line

Not carried over: the keyboard change (phones), the larger HUD text (portrait has its own sizes),
the difficulty text and the version stamp (the TapTap builds already had them right).
Weapon art, balance and every asset stay as signed off.

Usage:
  python3 package.py cn packages/lostship-taptap-r5.3-polish-cn.zip
  python3 package.py en packages/lostship-taptap-r5.3-polish-en.zip
  python3 package.py en packages/lostship-taptap-r5.3-polish-en.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
SHARED = HERE.parents[2] / "crazygames" / "quality-rc363-polish"
sys.path.insert(0, str(SHARED))
from ui_fixes import patch_ui, swap  # noqa: E402

CANDIDATE = HERE.parent / "weapon-fidelity-recovery" / "signed-weapon-audit" / "candidate"
PARENTS = {
    "cn": (CANDIDATE / "lostship-taptap-r5.2-signed-21-review.1-cn.zip",
           "30a2f76c8604c5d56a5e7092671cd4a72b98b1122e093edbf425c7f045813fc2"),
    "en": (CANDIDATE / "lostship-taptap-r5.2-signed-21-review.1-en.zip",
           "7c3613b25108c90588b772ccfc7dc1de0bf2097823027d5d0798013fdb0b573a"),
}
ROOT = "lostship-star-surge/"
PARENT_ART_SHA = "06d18eee278bd7a6af7ccfc9b7be8ff3688937ccf603c8576b4afbba62305612"
PARENT_VERSION = "0.7.0-rc3.6.2-taptap.4-portrait-r5.2-signed-21-review.1-"
VERSION = "0.7.0-rc3.6.3-taptap.4-portrait-r5.3-polish-"
GROWTH_BYTES = 50_000  # the polish may add at most this much to the signed package


def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names) and all(name.startswith(ROOT) for name in names)
        return {name[len(ROOT):]: source.read(name) for name in names}


def patch_game(game):
    # A saved run can resume in a later zone or at a boss, so it waits for every image.
    game = swap(game, "    actionBusy = true;\n    try {\n      await pendingWrite;\n      const current = await storage.read();",
                "    actionBusy = true;\n    try {\n      await window.SurvivorArt.loadAll();\n"
                "      await pendingWrite;\n      const current = await storage.read();")
    return patch_ui(game)


def build(parent, lang):
    assert digest(parent["src/art.js"]) == PARENT_ART_SHA
    payload = dict(parent)
    payload["src/art.js"] = (SHARED / "art.js").read_bytes()
    payload["src/rc363-ui.css"] = (SHARED / "ui.css").read_bytes()
    payload["src/r53-portrait.css"] = (HERE / "portrait.css").read_bytes()
    payload["src/game.js"] = patch_game(parent["src/game.js"].decode()).encode()

    version = VERSION + lang
    html = payload["index.html"].decode()
    html = swap(html, '<link rel="stylesheet" href="./src/taptap-portrait-r5.css">',
                '<link rel="stylesheet" href="./src/taptap-portrait-r5.css">\n'
                '    <link rel="stylesheet" href="./src/rc363-ui.css">\n'
                '    <link rel="stylesheet" href="./src/r53-portrait.css">')
    html = swap(html, '"version":"' + PARENT_VERSION + lang + '"', '"version":"' + version + '"')
    payload["index.html"] = html.encode()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + lang
    manifest["version"] = version
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    shown = json.loads(re.search(r"window\.SurvivorBuild = (\{[^\n]+\});", html).group(1))
    assert shown["version"] == version
    # Every asset, weapon icon and sprite stays exactly as signed off.
    assert all(payload[name] == data for name, data in parent.items() if name.startswith("assets/"))
    changed = sorted(name for name in payload if payload[name] != parent.get(name))
    assert changed == ["index.html", "round5-manifest.json", "src/art.js", "src/game.js",
                       "src/r53-portrait.css", "src/rc363-ui.css"], changed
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
