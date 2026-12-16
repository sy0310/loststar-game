"""Build or verify RC3.6.4: the resume fix on top of the RC3.6.3 Basic Launch packages.

In RC3.6.3, 继续上次 waited for every later image. If one would not load (a storm background
that only appears at 12:00, say), even a save from the first zone could not be resumed, and
the retry button in the error bar tried to save instead of resuming.
Changes, and nothing else (resume_fix.py, art.js):
  * resuming waits only for the zone and boss art the saved moment draws
  * the background queue keeps retrying instead of giving up after about two minutes
  * while waiting the save bar says so; on failure the button reads 重试续关 and resumes again
  * four English strings for those messages
Gameplay, numbers, difficulty, saves, weapons, art and audio stay byte-for-byte RC3.6.3.

Usage:
  python3 package.py packages/lostship-v070-rc3.6.4.zip
  python3 package.py packages/lostship-v070-rc3.6.4-sdk.zip --sdk
  python3 package.py packages/lostship-v070-rc3.6.4.zip --check
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from resume_fix import patch_english, patch_game

HERE = Path(__file__).resolve().parent
PARENT_DIR = HERE.parent / "quality-rc363-polish" / "packages"
PARENTS = {
    False: (PARENT_DIR / "lostship-v070-rc3.6.3.zip",
            "792a2115b0a74fb522ed8da97a6d07fa5be25f58bce3e51ac8e99a32884ed9b3"),
    True: (PARENT_DIR / "lostship-v070-rc3.6.3-sdk.zip",
           "57b283ee5b6eab78d8dc8690464c30895d6e0aa6ab1e2d47378503349d343096"),
}
PARENT_ART_SHA = "570454217fde4cfb0a71869a63e98eedf101326b94a33c58b4b7c52aa62c50d5"
PARENT_VERSION = "0.7.0-rc3.6.3"
VERSION = "0.7.0-rc3.6.4"
MAX_BYTES = 18_000_000
CHANGED = ["index.html", "round5-manifest.json", "src/art.js", "src/english.js", "src/game.js"]


def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names)
        return {name: source.read(name) for name in names}


def build(parent, sdk):
    assert digest(parent["src/art.js"]) == PARENT_ART_SHA
    suffix = ".sdk" if sdk else ""
    payload = dict(parent)
    payload["src/art.js"] = (HERE / "art.js").read_bytes()
    payload["src/game.js"] = patch_game(parent["src/game.js"].decode()).encode()
    payload["src/english.js"] = patch_english(parent["src/english.js"].decode()).encode()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + suffix
    manifest.update(version=VERSION + suffix, review="RC3.6.4 Basic Launch",
                    parentSha256=PARENTS[sdk][1], ruleSource=digest(payload["src/game.js"]))
    display = {key: value for key, value in manifest.items() if key != "files"}
    html, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                          lambda _: "window.SurvivorBuild = " + json.dumps(display, separators=(",", ":")) + ";",
                          parent["index.html"].decode())
    assert count == 1
    payload["index.html"] = html.encode()
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    # Numbers stay as signed off: the difficulty table is untouched and only these five files change.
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
