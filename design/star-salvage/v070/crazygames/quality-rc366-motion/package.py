"""CrazyGames RC3.6.6. Apply the R5.7 gravity renderer to the original desktop art and controls."""
import runpy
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

PARENT_DIR = HERE.parent / "quality-rc365-ui" / "packages"
PARENTS = {
    False: (PARENT_DIR / "lostship-v070-rc3.6.5.zip",
            "fe5ce6eabcbabce9874d10fde1d557a2b49a4ce32344b265d196d0925a1a6ecb"),
    True: (PARENT_DIR / "lostship-v070-rc3.6.5-sdk.zip",
           "cf07836c171126ca61ea3dcb75a2e6242d8986f3f9d89ea2ec33310a86896c34"),
}
PARENT_VERSION = "0.7.0-rc3.6.5"
VERSION = "0.7.0-rc3.6.6"
STYLE = "src/recovery.css"
LAST_LINK = '<link rel="stylesheet" href="./src/rc365-ui.css">'
NEW_LINK = '<link rel="stylesheet" href="./src/recovery.css">'
MAX_BYTES = 18_000_000
MOTION = runpy.run_path(str(HERE.parents[1] / "taptap-portrait-review/portrait-r5/r57-motion/package.py"))
CHANGED = sorted(["index.html", "round5-manifest.json", "src/game.js", STYLE,
                  MOTION["BASE"], MOTION["EVO"], MOTION["FUSE"], *MOTION["PREVIEWS"]])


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
    payload[STYLE] = (HERE / "recovery.css").read_bytes()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + suffix
    manifest.update(version=VERSION + suffix, review="RC3.6.6 Basic Launch", parentSha256=PARENTS[sdk][1])
    display = {key: value for key, value in manifest.items() if key != "files"}
    html, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                          lambda _: "window.SurvivorBuild = " + json.dumps(display, separators=(",", ":")) + ";",
                          parent["index.html"].decode())
    assert count == 1
    html = swap(html, 'id="retrySaveBtn"', 'id="dismissSave" aria-label="Close / 关闭">×</button><button id="retrySaveBtn"')
    payload["index.html"] = link_last(html).encode()
    game = parent["src/game.js"].decode()
    key = '  function fireCrystal(origin, target, damage, source) {'
    game = swap(game, key, '  const evolvedBounces = game => 4 + (stepRules(game)?.power >= 1 ? 1 : 0);\n'+key)
    game = swap(game, 'bounces: evolved ? 4 + (stepRules()?.power >= 1 ? 1 : 0) :', 'bounces: evolved ? evolvedBounces(g) :')
    game = swap(game, 'shot.bounces > 4 ||', 'shot.bounces > evolvedBounces(game) ||')
    key = '    $("saveBar").classList.add("error");'
    game = swap(game, key, key+'\n    $("saveBar").classList.remove("dismissed");')
    game = swap(game, '  $("continueBtn").onclick = resumeSavedRun;', """  $("dismissSave").onclick = () => $("saveBar").classList.add("dismissed");
  $("continueBtn").onclick = async () => {
    if (!ready && !$("retrySaveBtn").disabled) await retrySaving();
    if (ready && storeView?.active) await resumeSavedRun();
  };""")
    payload["src/game.js"] = game.encode()
    MOTION["apply_motion"](parent, payload)
    for name in MOTION["PREVIEWS"]:
        payload[name] = (HERE / "previews" / Path(name).name).read_bytes()
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()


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
