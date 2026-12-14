"""Build or verify RC3.6.3: quality fixes on top of the RC3.6.2 Basic Launch packages.

Changes, and nothing else:
  * difficulty descriptions no longer show internal codes (C+ / B)
  * the title screen shows v0.7.0 instead of the rc build number
  * the start button waits only for the art the opening needs; later zones and bosses load in the background
  * WASD movement follows key position, so AZERTY players can use ZQSD; card keys 1-3 work without Shift
  * far star fields lifted at load; HUD text one step larger
  * UI and weapon icons (ui_fixes.py, ui.css): HUD icons stop blanking out, records show plain rule
    names, the archive count says what it counts, locked slots show "?", English names hyphenate

Usage:
  python3 package.py packages/lostship-v070-rc3.6.3.zip
  python3 package.py packages/lostship-v070-rc3.6.3-sdk.zip --sdk
  python3 package.py packages/lostship-v070-rc3.6.3.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from ui_fixes import patch_ui

HERE = Path(__file__).resolve().parent
PARENTS = {
    False: (HERE.parent / "quality-rc362-launch" / "packages" / "lostship-v070-rc3.6.2.zip",
            "338847dfbc319e1c09aa194fe2c74fd1c450db507ac164a19425c26728a8e5f3"),
    True: (HERE.parent / "quality-rc362-launch" / "packages" / "lostship-v070-rc3.6.2-sdk.zip",
           "0b0bd51b3922cee03f2f77c157121d2f631a3055d090d10af15bceec2ff1a3ec"),
}
PARENT_ART_SHA = "06d18eee278bd7a6af7ccfc9b7be8ff3688937ccf603c8576b4afbba62305612"
VERSION = "0.7.0-rc3.6.3"
MAX_BYTES = 18_000_000

DESCRIPTIONS = {
    "standard": ["推荐。均衡的战斗节奏与成长，结算入账 100%。",
                 "Recommended. Balanced combat and growth. Bank 100% of collected parts."],
    "hard": ["敌人更耐打，压力更大。结算入账 120%。",
             "Tougher enemies and more pressure. Bank 120% of collected parts."],
}

KEY_HELPER = '''  const MOVE_CODES = {KeyW:"w",KeyA:"a",KeyS:"s",KeyD:"d",Digit1:"1",Digit2:"2",Digit3:"3",
    Numpad1:"1",Numpad2:"2",Numpad3:"3"};
  // Movement and card keys follow key position, so ZQSD works on AZERTY and 1-3 need no Shift.
  function moveKey(event){return MOVE_CODES[event.code]||String(event.key||"").toLowerCase();}
'''


def digest(data):
    return sha256(data).hexdigest()


def swap(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names)
        return {name: source.read(name) for name in names}


def patch_game(game):
    game = swap(game, '$("buildStamp").textContent = "v" + window.SurvivorBuild.version;',
                '$("buildStamp").textContent = "v" + window.SurvivorBuild.version.split("-")[0];')
    game = swap(game, "  function keyIndex(mode,event){", KEY_HELPER + "  function keyIndex(mode,event){")
    game = swap(game, 'return /^[1-3]$/.test(event.key)?Number(event.key)-1:-1;',
                'const digit=moveKey(event);\n  return /^[1-3]$/.test(digit)?Number(digit)-1:-1;')
    game = swap(game, "    const key = event.key.toLowerCase();\n    if (cgDesktop()",
                "    const key = moveKey(event);\n    if (cgDesktop()")
    game = swap(game, "    if (g) g.keys[event.key.toLowerCase()] = false;",
                "    if (g) g.keys[moveKey(event)] = false;")
    # A saved run can resume in a later zone or at a boss, so it waits for every image.
    game = swap(game, "    actionBusy = true;\n    try {\n      await pendingWrite;\n      const current = await storage.read();",
                "    actionBusy = true;\n    try {\n      await window.SurvivorArt.loadAll();\n"
                "      await pendingWrite;\n      const current = await storage.read();")
    return patch_ui(game)


def build(parent, sdk):
    assert digest(parent["src/art.js"]) == PARENT_ART_SHA
    payload = dict(parent)
    payload["src/art.js"] = (HERE / "art.js").read_bytes()
    payload["src/rc363-hud.css"] = (HERE / "hud.css").read_bytes()
    payload["src/rc363-ui.css"] = (HERE / "ui.css").read_bytes()
    payload["src/game.js"] = patch_game(parent["src/game.js"].decode()).encode()

    html = payload["index.html"].decode()
    html = swap(html, '<link rel="stylesheet" href="./src/rc360.css">',
                '<link rel="stylesheet" href="./src/rc360.css"><link rel="stylesheet" href="./src/rc363-hud.css">'
                '<link rel="stylesheet" href="./src/rc363-ui.css">')
    html = swap(html, '<span class="build-stamp" id="buildStamp">v0.6.11</span>',
                '<span class="build-stamp" id="buildStamp">v0.7.0</span>')

    manifest = json.loads(parent["round5-manifest.json"])
    before = json.loads(json.dumps(manifest["difficultyConfig"]))
    for mode, text in DESCRIPTIONS.items():
        manifest["difficultyConfig"]["modes"][mode]["description"] = text
    # Only the two description strings may change; every number stays as signed off.
    for mode in before["modes"]:
        before["modes"][mode].pop("description")
        after = dict(manifest["difficultyConfig"]["modes"][mode])
        after.pop("description")
        assert before["modes"][mode] == after
    manifest.update(version=VERSION + (".sdk" if sdk else ""), review="RC3.6.3 Basic Launch",
                    parentSha256=PARENTS[sdk][1], ruleSource=digest(payload["src/game.js"]))
    display = {key: value for key, value in manifest.items() if key != "files"}
    html, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                         lambda _: "window.SurvivorBuild = " + json.dumps(display, separators=(",", ":")) + ";", html)
    assert count == 1
    payload["index.html"] = html.encode()
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    for name in ("index.html", "round5-manifest.json", "src/game.js"):
        text = payload[name].decode()
        assert "C+ " not in text.replace("C++", "") or name == "src/game.js", name
        assert "B difficulty" not in text and "参考 B" not in text, name
    assert all(payload[name] == data for name, data in parent.items()
               if name.startswith("assets/"))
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
