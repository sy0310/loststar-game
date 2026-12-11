"""Freeze the B cleaver refinement from its approved RC3.4.3 parent."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc343-fu02/packages/lostship-v070-rc3.4.3-b.zip"
PARENT_SHA = "81d648aaeaf8cd9460ab39f8d7fed9d325256d358321ca7de3cbc0ba88210b4c"
BASELINE = "34aa6943f73a08861b8f022647b3a31c2f6ee2c0"
VERSION = "0.7.0-rc3.4.4-b"
CATALOG = "src/art-catalog.js"
MANIFEST = "round5-manifest.json"
RENDER = "src/fu02-visuals.js"
PREVIEW = "assets/r3-preview/blastwheel-fusion.mp4"
INDEX = "index.html"


def digest(data):
    return sha256(data).hexdigest()


def build(parent, draft):
    manifest = json.loads(parent[MANIFEST])
    assert manifest["version"] == "0.7.0-rc3.4.3-b"
    assert manifest["fu02Presentation"] == "breach-cleaver" and manifest["fu01Lightning"] == "gold"
    updates = {RENDER: (ROOT / "fu02-visuals.js").read_bytes()}
    old = (ROOT.parent / "quality-rc343-fu02/art/b/catalog.json").read_text()
    old_fragment = json.dumps(json.loads(old), separators=(",", ":"))
    entries = json.loads((ROOT / "art/catalog.json").read_text())
    assert entries.keys() == json.loads(old).keys()
    for entry in entries.values():
        name = entry["src"][2:]
        data = (ROOT / "art" / Path(name).name).read_bytes()
        assert name in parent and digest(data) == entry["sha256"]
        updates[name] = data
    catalog = parent[CATALOG].decode()
    assert catalog.count(old_fragment) == 1
    updates[CATALOG] = catalog.replace(old_fragment, json.dumps(entries, separators=(",", ":"))).encode()
    if not draft:
        video = (ROOT / "previews/blastwheel-refined.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        updates[PREVIEW] = video
    manifest.update(version=VERSION, review="RC3.4.4 FU02", baseline=BASELINE,
                    parentSha256=PARENT_SHA, fu02Refinement="forged-cleaver")
    identity = {name:value for name,value in manifest.items() if name != "files"}
    index, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity, separators=(",", ":")) + ";",
        parent[INDEX].decode())
    assert count == 1
    updates[INDEX] = index.encode()
    manifest["files"].update({name:digest(data) for name,data in updates.items()})
    updates[MANIFEST] = (json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**updates},identity


def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--verify",action="store_true")
    mode.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent={name:archive.read(name) for name in archive.namelist()}
    expected,identity=build(parent,bool(args.workprint))
    if args.workprint:
        for name,data in expected.items():
            file=args.workprint/name
            file.parent.mkdir(parents=True,exist_ok=True)
            file.write_bytes(data)
        return
    folder=ROOT/"packages"
    target=folder/f"lostship-v070-rc3.4.4-b.zip"
    if not args.verify:
        folder.mkdir(exist_ok=True)
        with ZipFile(target,"x") as archive:
            for name,data in sorted(expected.items()):
                info=ZipInfo(name,(2026,12,8,0,0,0))
                info.create_system=3
                info.external_attr=0o100644 << 16
                archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(target) as archive:
        assert archive.testzip() is None and len(archive.namelist()) == len(expected)
        actual={name:archive.read(name) for name in archive.namelist()}
    assert actual==expected and actual.keys()==parent.keys()
    changes={name for name in parent if actual[name]!=parent[name]}
    atlases={"assets/fu02/fu02_"+part+"@2x.png" for part in ("blade","cut","ignition")}
    assert changes=={INDEX,MANIFEST,RENDER,PREVIEW,CATALOG}|atlases
    for name,checksum in json.loads(actual[MANIFEST])["files"].items():
        assert digest(actual[name])==checksum,name
    icons=[name for name in actual if name.startswith("assets/rc32/") and name.endswith(".png")]
    assert len(icons)==114 and all(parent[name]==actual[name] for name in icons)
    size=sum(map(len,actual.values()))
    assert size<20_000_000
    checksum=digest(target.read_bytes())
    result={"file":target.name,"sha256":checksum,"bytes":target.stat().st_size,"uncompressedBytes":size,
            "changedParentEntries":sorted(changes),"untouchedParentEntries":len(parent)-len(changes),
            "lockedIcons":len(icons),"engineSha256":digest(actual["src/game.js"]),"build":identity}
    sums=f"{checksum}  {target.name}\n"
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(result,indent=2)+"\n")):
        file=folder/name
        if args.verify:
            assert file.read_text()==value
        else:
            file.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
