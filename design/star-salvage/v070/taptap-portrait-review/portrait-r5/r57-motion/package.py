"""TapTap R5.7 gravity motion from verified R5.6 archives."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
def swap(text, old, new):
    assert text.count(old)==1, old
    return text.replace(old,new)

PARENT_DIR = HERE.parent / "r56-recovery" / "packages"
PARENTS = {
    "cn": (PARENT_DIR / "lostship-taptap-r5.6-recovery-cn.zip",
           "841b398545882fb401159bd6371ed4e92f4616adc180b11ac021db72e0cac2fe"),
    "en": (PARENT_DIR / "lostship-taptap-r5.6-recovery-en.zip",
           "96470127cc9cf1ae44063628ddd24f98cb10ae8c08d9b0bcfffb695b9f1481de"),
}
ROOT = "lostship-star-surge/"
PARENT_VERSION = "0.7.0-rc3.6.6-taptap.4-portrait-r5.6-recovery-"
VERSION = "0.7.0-rc3.6.7-taptap.4-portrait-r5.7-motion-"
GROWTH_BYTES = 500000
BASE, EVO, FUSE = ("src/"+n+"-visuals.js" for n in ("rc328","ev08","fu03"))
PREVIEWS = ["assets/rc3/preview/starter-gravity.mp4","assets/rc3/preview/collapse.mp4","assets/r3-preview/eventhorizon-fusion.mp4"]
CHANGED = sorted(["index.html","round5-manifest.json",BASE,EVO,FUSE]+PREVIEWS)
def digest(data):
    return sha256(data).hexdigest()


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names) and all(name.startswith(ROOT) for name in names)
        return {name[len(ROOT):]: source.read(name) for name in names}


def apply_motion(parent, payload):
    base = parent[BASE].decode()
    key = "  function gravity(ctx, point, well) {"
    base = swap(base,key,(HERE/"infall.js").read_text()+key)
    base = swap(base,"baseGravityFields};","baseGravityFields,infall};")
    base = swap(base,"const phase = still ? .46 : beat;", "const phase = still ? .46 : (age / .86) % 1;")
    base = swap(base,"    if (gravityVortex) {","    if (!still) infall(ctx, {x:0,y:0}, well);\n    if (gravityVortex) {")
    base = swap(base,"age * .26","age * .62")
    payload[BASE] = base.encode()
    evo = parent[EVO].decode()
    evo = swap(evo,"const phase = clamp(1 - well.clock / .3);","const phase = (elapsed / .92) % 1;")
    key = "    boundary(ctx, well.radius, rimStrength);"
    evo = swap(evo,key,key+"\n    if (moving) root.SurvivorRC328.infall(ctx, {x:0,y:0}, well);")
    payload[EVO] = evo.encode()
    key = "      const radius=well.radius;"
    payload[FUSE] = swap(parent[FUSE].decode(),key,key+"\n      if (!still) root.SurvivorRC328.infall(ctx,point,well);").encode()


def build(parent, lang):
    payload = dict(parent)
    version = VERSION + lang
    html = swap(parent["index.html"].decode(), PARENT_VERSION + lang, version)
    payload["index.html"] = html.encode()
    apply_motion(parent, payload)
    for name in PREVIEWS:
        payload[name] = (HERE/"previews"/Path(name).name).read_bytes()
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["version"] == PARENT_VERSION + lang
    manifest["version"] = version
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()

    shown = json.loads(re.search(r"window\.SurvivorBuild = (\{[^\n]+\});", html).group(1))
    assert shown["version"] == version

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
