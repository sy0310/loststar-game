"""Freeze the EV05 presentation revision against RC3.3.11 B."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3311-ev05/packages/lostship-v070-rc3.3.11-b.zip"
PARENT_SHA = "f8ff9460529c2883866bbc8b899c699b957b1ffa06fe30c7a32f994620403ba5"
BASELINE = "b9a25e40a4b86a32b3148d2923b5fa2a188b1c63"
VERSION = "0.7.0-rc3.3.12"
PREVIEW = "assets/rc3/preview/spiralsaw.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/ev05-visuals.js", "src/art-catalog.js", PREVIEW}
PERMITTED.update(f"assets/ev05/ev05_{asset}@2x.png" for asset in ("blade","hit"))


def digest(data):
    return sha256(data).hexdigest()


def make(parent, workprint):
    folder = ROOT / "art"
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/ev05-visuals.js": (ROOT / "ev05-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    if not workprint:
        video = (ROOT / "previews/spiralsaw.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Visual"] == "segmented"
    manifest.update(version=VERSION, review="RC3.3.12 EV05", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev05Presentation="seamed-armor-and-contact-shear")
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        parent["index.html"].decode())
    assert count == 1
    changed["index.html"] = index.encode()
    manifest["files"].update({key:digest(data) for key,data in changed.items()})
    changed["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**changed},identity


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent={name:archive.read(name) for name in archive.namelist()}
    payload,identity=make(parent,args.workprint)
    if args.workprint:
        for name,data in payload.items():
            destination=args.workprint/name
            destination.parent.mkdir(parents=True,exist_ok=True)
            destination.write_bytes(data)
        return
    out=ROOT/"packages"
    target=out/"lostship-v070-rc3.3.12.zip"
    if not args.verify:
        out.mkdir(exist_ok=True)
        with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
            for name,data in sorted(payload.items()):
                info=ZipInfo(name,(2026,12,7,0,0,0))
                info.create_system=3
                info.external_attr=0o100644 << 16
                archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(target) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist())==len(payload)
        actual={name:archive.read(name) for name in archive.namelist()}
    assert actual==payload
    changed={name for name,data in parent.items() if actual[name]!=data}
    assert changed==PERMITTED, changed
    assert actual.keys()==parent.keys()
    signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
    assert len(signed)==84 and all(parent[name]==actual[name] for name in signed)
    assert actual["src/game.js"] == parent["src/game.js"]
    size=sum(map(len,actual.values()))
    assert size<20_000_000
    result={"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed), "lockedIcons":len(signed),"engineDiff":"byte-identical","unchangedParentEntries":len(parent)-len(changed),"build":identity}
    sums=f"{result['sha256']}  {target.name}\n"
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(result,indent=2)+"\n")):
        path=out/name
        if args.verify:
            assert path.read_text()==value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
