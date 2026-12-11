"""Freeze the EV03 aiming and art revision against RC3.3.7 B."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc337-ev03/packages/lostship-v070-rc3.3.7-b.zip"
PARENT_SHA = "89fb757e6c067d893d109314009825aee2f933e09667f171c671df445f86f8f3"
BASELINE = "4e104550350206a3511c9b3daa21862cdf3b8586"
VERSION = "0.7.0-rc3.3.8"
PREVIEW = "assets/rc3/preview/chainstorm.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/ev03-visuals.js", "src/art-catalog.js",
             "src/game.js", "assets/ev03/ev03_emitter@2x.png", "assets/ev03/ev03_saddle@2x.png", PREVIEW}



def digest(data):
    return sha256(data).hexdigest()


def make(parent, workprint):
    folder = ROOT / "art"
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/ev03-visuals.js": (ROOT / "ev03-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    source = parent["src/game.js"].decode()
    hook = "window.SurvivorEV03.record(g, g.arcs[g.arcs.length - 1], index);"
    assert source.count(hook) == 1
    changed["src/game.js"] = source.replace(hook, hook.replace("index);", "index, target.id);")).encode()
    if not workprint:
        video = (ROOT / "previews/chainstorm.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev03Visual"] == "capacitor"
    manifest.update(version=VERSION, review="RC3.3.8 EV03", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev03Aim="hold-until-new-target")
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
    target=out/"lostship-v070-rc3.3.8.zip"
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
    assert len(signed)==72 and all(parent[name]==actual[name] for name in signed)
    hook = b"index, target.id);"
    revised_engine = actual["src/game.js"]
    parent_engine = parent["src/game.js"]
    assert revised_engine.replace(
        b"window.SurvivorEV03.record(g, g.arcs[g.arcs.length - 1], " + hook,
        b"window.SurvivorEV03.record(g, g.arcs[g.arcs.length - 1], index);"
    ) == parent_engine
    assert all(actual[name]==data for name,data in parent.items()
               if any(locked in name for locked in ("ev01_","ev02_","ev01-visuals","ev02-visuals","piercebeam","hunterswarm")))
    size=sum(map(len,actual.values()))
    assert size<20_000_000
    result={"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed), "lockedIcons":len(signed),"engineDiff":"EV03 presentation receives actual target ID","unchangedParentEntries":len(parent)-len(changed),"build":identity}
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
