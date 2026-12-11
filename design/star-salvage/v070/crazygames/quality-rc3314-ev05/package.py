"""Freeze both EV05 redesigns against the signed-icon RC3.3.13 baseline."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3313-ev05/packages/lostship-v070-rc3.3.13.zip"
PARENT_SHA = "d5cb9e8a53382631efea000da6e8b918cb56f5b212e7f63e824ee521133ebf64"
BASELINE = "0d433275dab849cee6de0b22cf8ac1c3a31e82d2"
VERSION = "0.7.0-rc3.3.14"
DESIGNS = {"a":"twin-scythe", "b":"folded-cutter"}
PREVIEW = "assets/rc3/preview/spiralsaw.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/ev05-visuals.js", "src/art-catalog.js", PREVIEW}
PERMITTED.update(f"assets/ev05/ev05_{asset}@2x.png" for asset in ("blade","hit"))


def digest(data):
    return sha256(data).hexdigest()


def make(parent, tag, workprint):
    folder = ROOT / "art" / tag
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
        video = (ROOT / "previews" / f"spiralsaw-{tag}.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Visual"] == "segmented"
    manifest.update(version=f"{VERSION}-{tag}", review="RC3.3.14 EV05", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev05Presentation=DESIGNS[tag])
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
    results=[]
    out=ROOT/"packages"
    for tag in DESIGNS:
        payload,identity=make(parent,tag,args.workprint)
        if args.workprint:
            for name,data in payload.items():
                destination=args.workprint/tag/name
                destination.parent.mkdir(parents=True,exist_ok=True)
                destination.write_bytes(data)
            continue
        target=out/f"lostship-v070-rc3.3.14-{tag}.zip"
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
        results.append({
            "file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(signed),
            "engineDiff":"byte-identical","unchangedParentEntries":len(parent)-len(changed),"build":identity,
        })
    if args.workprint:
        return
    sums="".join(f"{row['sha256']}  {row['file']}\n" for row in results)
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(results,indent=2)+"\n")):
        path=out/name
        if args.verify:
            assert path.read_text()==value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
