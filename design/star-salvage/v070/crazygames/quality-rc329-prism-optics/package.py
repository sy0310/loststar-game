"""Freeze two W07-only optical candidates on the same RC3.2.8 archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc328-rework/packages/lostship-v070-rc3.2.8.zip"
PARENT_SHA="395f1032590321deeba0b4cae7c99a5f7ff8cf9f10a09e967596eb008eedf4be"
PARENT_COMMIT="4e3c26887a9e56327f37df83660e1d7e99a6b8c1"
VARIANTS={"a":"facets","b":"pulse"}
PREVIEW="assets/rc3/preview/starter-prism.mp4"
PERMITTED={"index.html","round5-manifest.json","src/game.js","src/art-catalog.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def once(source, old, new):
    if source.count(old)!=1:
        raise ValueError(f"Unexpected RC3.2.8 anchor: {old!r}")
    return source.replace(old,new)


def game_js(source):
    source=once(source,"window.SurvivorRC328.launched(g,g.shots[g.shots.length-1],heading)",
        "window.SurvivorRC329.launched(g,g.shots[g.shots.length-1],heading)")
    source=once(source,"window.SurvivorRC328.crystal(ctx,g,shot,point,heading,toScreen)",
        "window.SurvivorRC329.crystal(ctx,g,shot,point,heading,toScreen)")
    # Keep the original push/cap and object contents. Only register its presentation identity.
    start='    if (g.arcs.length < B.maxArcs)\n      g.arcs.push({\n        x1: g.p.x,\n        y1: g.p.y,\n        x2: origin.x,'
    source=once(source,start,start.replace('B.maxArcs)\n','B.maxArcs) {\n'))
    tail='        core: "#f5dff7",\n      });\n  }\n  function prismArray'
    source=once(source,tail,'        core: "#f5dff7",\n      });\n'
        '      if (source === "prism") window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);\n'
        '    }\n  }\n  function prismArray')
    source=once(source,"      if (window.SurvivorRC321.hasArc(arc)) continue;",
        "      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc)) continue;")
    return once(source,"        if (nodes.length > 1 && energized) {",
        "        if (nodes.length > 1 && energized && !window.SurvivorRC327.basePrism(g)) {")


def make(parent, tag, workprint):
    sheet=ROOT/"art/sheets"/tag
    catalog=json.loads((sheet/"catalog.json").read_text())
    overrides={"src/rc329-optics.js":(ROOT/"prism-optics.js").read_bytes()}
    for row in catalog.values():
        name=row["src"][2:]
        data=(sheet/Path(name).name).read_bytes()
        assert digest(data)==row["sha256"]
        overrides[name]=data
    overrides["src/art-catalog.js"]=parent["src/art-catalog.js"]+b"\nObject.assign(window.SurvivorArtCatalog, "+(
        json.dumps(catalog,separators=(",",":"))+");\n").encode()
    overrides["src/game.js"]=game_js(parent["src/game.js"].decode()).encode()
    if not workprint:
        preview=(ROOT/"previews"/f"starter-prism-{tag}.mp4").read_bytes()
        assert preview[4:8]==b"ftyp"
        overrides[PREVIEW]=preview
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.2.9-{tag}",review="RC3.2.9 workprint" if workprint else "RC3.2.9",
        baseline=PARENT_COMMIT,parentSha256=PARENT_SHA,prismOptics=VARIANTS[tag],
        artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=once(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
        '    <script src="./src/rc329-optics.js"></script>\n    <script src="./src/game.js"></script>')
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    assert count==1
    overrides["index.html"]=index.encode()
    manifest["files"].update({key:digest(data) for key,data in overrides.items()})
    overrides["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**overrides},identity


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as file:
        parent={name:file.read(name) for name in file.namelist()}
    results=[]
    folder=ROOT/"packages"
    for tag in VARIANTS:
        payload,identity=make(parent,tag,bool(args.workprint))
        if args.workprint:
            for name,data in payload.items():
                dest=args.workprint/tag/name
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(data)
            continue
        folder.mkdir(exist_ok=True)
        target=folder/f"lostship-v070-rc3.2.9-{tag}.zip"
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
                for name,data in sorted(payload.items()):
                    info=ZipInfo(name,(2026,12,5,0,0,0))
                    info.create_system=3
                    info.external_attr=0o100644 << 16
                    archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as archive:
            assert archive.testzip() is None
            actual={name:archive.read(name) for name in archive.namelist()}
            assert len(actual)==len(archive.namelist())
        assert actual==payload
        changed={name for name,data in parent.items() if actual[name]!=data}
        assert changed==PERMITTED,changed
        assert len([name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")])>=54
        expanded=sum(map(len,actual.values()))
        assert expanded<20_000_000
        results.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":expanded,"unchangedParentEntries":len(parent)-len(changed),
            "changedParentEntries":sorted(changed),"build":identity})
    if args.workprint:
        return
    sums="".join(f"{record['sha256']}  {record['file']}\n" for record in results)
    for name,text in (("identity.json",json.dumps(results,indent=2)+"\n"),("SHA256SUMS",sums)):
        path=folder/name
        if args.verify:
            assert path.read_text()==text
        else:
            path.write_text(text)
    print(sums,end="")


if __name__=="__main__":
    main()
