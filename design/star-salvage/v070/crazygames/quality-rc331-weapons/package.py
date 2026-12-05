"""Verify the approved RC3.2.10 B inputs and freeze the RC3.2.11 comparison build."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc330-weapons/packages/lostship-v070-rc3.2.10-b.zip"
PARENT_SHA = "3f671c4e22bb8e0f5ac399994f67580bb95e362e28eec2ec8e002fc6da741666"
BASELINE = "f3980b733985137784ad44a8c12d74f767c0cb78"
VERSION = "0.7.0-rc3.2.11"
PREVIEWS = {f"assets/rc3/preview/starter-{name}.mp4" for name in ("prism","gravity","repairpod")}
PERMITTED = {"index.html","round5-manifest.json","src/art-catalog.js","src/rc328-visuals.js","src/game.js"} | PREVIEWS
ARC_HEAD = """          if (g.arcs.length < B.maxArcs)
            g.arcs.push({
              x1: g.p.x,
              y1: g.p.y,
              x2: center.x,"""
ARC_TAIL = """              color: "#b9a1e8",
            });
          g.wells.push({"""
ARC_TAG = """            if (!evolved && !fused) window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);
          }
          g.wells.push({"""


def digest(data):
    return sha256(data).hexdigest()


def once(source, old, new):
    assert source.count(old) == 1, old
    return source.replace(old,new)


def make(parent, workprint):
    sheet = ROOT/"art/sheets"
    catalog = json.loads((sheet/"catalog.json").read_text())
    overrides = {}
    for row in catalog.values():
        name = row["src"][2:]
        data = (sheet/Path(name).name).read_bytes()
        assert digest(data) == row["sha256"]
        overrides[name] = data
    overrides["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n"
    ).encode()
    gravity = parent["src/rc328-visuals.js"].decode()
    start = gravity.index("  function gravity(ctx,point,well) {")
    end = gravity.index("\n  function baseGravityFields",start)
    overrides["src/rc328-visuals.js"] = (
        gravity[:start] + (ROOT/"gravity-field.js").read_text().rstrip() + "\n" + gravity[end:]
    ).encode()
    game = parent["src/game.js"].decode()
    start = game.index("        \"gravity\",\n        dt,")
    section = game[start:game.index("          blast(",start)]
    tagged = once(section,ARC_HEAD,ARC_HEAD.replace("B.maxArcs)","B.maxArcs) {"))
    tagged = once(tagged,ARC_TAIL,ARC_TAIL.replace("          g.wells.push({",ARC_TAG))
    overrides["src/game.js"] = once(game,section,tagged).encode()
    if not workprint:
        for name in PREVIEWS:
            data = (ROOT/"previews"/Path(name).name).read_bytes()
            assert data[4:8] == b"ftyp"
            overrides[name] = data
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["repairVisual"] == "pulse" and manifest["prismOptics"] == "facets"
    manifest.update(version=VERSION,review="RC3.2.11 workprint" if workprint else "RC3.2.11",
                    baseline=BASELINE,parentSha256=PARENT_SHA)
    identity = {key:value for key,value in manifest.items() if key!="files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent["index.html"].decode())
    assert count == 1
    overrides["index.html"] = index.encode()
    manifest["files"].update({key:digest(data) for key,data in overrides.items()})
    overrides["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**overrides}, identity


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--workprint",type=Path)
    args = cli.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent = {name:archive.read(name) for name in archive.namelist()}
    payload,identity = make(parent,args.workprint)
    if args.workprint:
        for name,data in payload.items():
            target = args.workprint/name
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(data)
        return
    folder = ROOT/"packages"
    target = folder/"lostship-v070-rc3.2.11.zip"
    if not args.verify:
        folder.mkdir(exist_ok=True)
        with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
            for name,data in sorted(payload.items()):
                info = ZipInfo(name,(2026,12,5,0,0,0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(target) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == len(payload)
        actual = {name:archive.read(name) for name in archive.namelist()}
    assert actual == payload
    changed = {name for name,data in parent.items() if actual[name]!=data}
    assert changed == PERMITTED, changed
    assert len([name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]) >= 54
    size = sum(map(len,actual.values()))
    assert size < 20_000_000
    result = {"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
              "uncompressedBytes":size,"changedParentEntries":sorted(changed),
              "unchangedParentEntries":len(parent)-len(changed),"added":sorted(actual.keys()-parent.keys()),
              "build":identity}
    sums = f"{result['sha256']}  {target.name}\n"
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(result,indent=2)+"\n")):
        path = folder/name
        if args.verify:
            assert path.read_text() == value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__ == "__main__":
    main()
