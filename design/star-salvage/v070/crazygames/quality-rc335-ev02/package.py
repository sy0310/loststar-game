"""Freeze two EV02 orientation candidates against RC3.3.4."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc334-ev02/packages/lostship-v070-rc3.3.4.zip"
PARENT_SHA = "23a36597bde2f0b66c45501588e03f26110769a3a64b20596f2c68b9aa632b9f"
BASELINE = "4bc1d79a7a8f7a07842f0919cab5d38952684759"
VARIANTS = {"a":"formation","b":"hunter"}
PREVIEW = "assets/rc3/preview/hunterswarm.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/ev02-visuals.js","src/art-catalog.js",PREVIEW}
ADDED = {f"assets/ev02/ev02_{name}@2x.png" for name in ("hunter","mount","flash")}


def digest(data):
    return sha256(data).hexdigest()


def make(parent, tag, workprint):
    art=ROOT/"art"/tag
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev02-visuals.js":(ROOT/"ev02-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    if not workprint:
        video=(ROOT/"previews"/f"hunterswarm-{tag}.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.3.5-{tag}",review="RC3.3.5 EV02",baseline=BASELINE,
                    parentSha256=PARENT_SHA,ev02Orientation=VARIANTS[tag],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",parent["index.html"].decode())
    assert count==1
    changed["index.html"]=index.encode()
    manifest["files"].update({key:digest(data) for key,data in changed.items()})
    changed["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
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

    out=ROOT/"packages"
    results=[]
    for tag in VARIANTS:
        payload,identity=make(parent,tag,args.workprint)
        if args.workprint:
            for name,data in payload.items():
                destination=args.workprint/tag/name
                destination.parent.mkdir(parents=True,exist_ok=True)
                destination.write_bytes(data)
            continue
        target=out/f"lostship-v070-rc3.3.5-{tag}.zip"
        if not args.verify:
            out.mkdir(exist_ok=True)
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
                for name,data in sorted(payload.items()):
                    info=ZipInfo(name,(2026,12,6,0,0,0))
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
        assert actual.keys()-parent.keys()==ADDED
        assert actual["src/game.js"]==parent["src/game.js"]
        assert all(actual[name]==data for name,data in parent.items()
                   if "ev01_" in name or "ev01-visuals" in name or "piercebeam" in name)
        signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(signed)==66 and all(parent[name]==actual[name] for name in signed)
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                        "uncompressedBytes":size,"changedParentEntries":sorted(changed),
                        "lockedIcons":len(signed),"engineBytesUnchanged":True,"added":sorted(ADDED),"unchangedParentEntries":len(parent)-len(changed),"build":identity})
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
