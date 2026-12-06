"""Freeze the EV03 A/B builds on the signed EV02 archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc336-ev02/packages/lostship-v070-rc3.3.6.zip"
PARENT_SHA = "cccfe9f67e2e137049930023fac454e301497c3a7607726129f42dfcdcb828be"
BASELINE = "ee6f6fdf407f28e80f9b29f9dd932029edf8c862"
VARIANTS = {"a":"cascade","b":"capacitor"}
PREVIEW = "assets/rc3/preview/chainstorm.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/game.js","src/art-catalog.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def swap(source, before, after):
    assert source.count(before)==1, before
    return source.replace(before,after)


def game(source):
    hook = '        if (sourceKind === "arc") window.SurvivorRC321.arc(g, g.arcs[g.arcs.length - 1], index === 0);'
    source = swap(source,hook,hook + """
        if (sourceKind === "chainstorm" && window.SurvivorEV03.equipped(g))
          window.SurvivorEV03.record(g, g.arcs[g.arcs.length - 1], index);""")
    paint = '      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc)) continue;'
    source = swap(source,paint,paint + '\n      if (window.SurvivorEV03.drawArc(ctx, g, arc, toScreen)) continue;')
    mount = '      window.SurvivorRC321.drawCoil(ctx, g, position, toScreen, alpha);'
    return swap(source,mount,mount + """
    else if (window.SurvivorEV03.equipped(g))
      window.SurvivorEV03.hardware(ctx, g, position, toScreen, alpha);""")


def make(parent, tag, workprint):
    art=ROOT/"art"/tag
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev03-visuals.js":(ROOT/"ev03-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    for size in (16,24,32,64,96,128):
        name=f"chainstorm-{size}.png"
        if not workprint or (art/name).exists():
            changed[f"assets/rc32/{name}"]=(art/name).read_bytes()
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    changed["src/game.js"]=game(parent["src/game.js"].decode()).encode()
    if not workprint:
        video=(ROOT/"previews"/f"chainstorm-{tag}.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.3.7-{tag}",review="RC3.3.7 EV03",baseline=BASELINE,
                    parentSha256=PARENT_SHA,ev03Visual=VARIANTS[tag],iconScope=[*manifest["iconScope"],"chainstorm"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
               '    <script src="./src/ev03-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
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
        target=out/f"lostship-v070-rc3.3.7-{tag}.zip"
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
        assert all(actual[name]==data for name,data in parent.items()
                   if "ev01_" in name or "ev02_" in name or "ev01-visuals" in name
                   or "ev02-visuals" in name or "piercebeam" in name or "hunterswarm" in name)
        added=actual.keys()-parent.keys()
        assert added=={"src/ev03-visuals.js"} | {f"assets/ev03/ev03_{layer}@2x.png" for layer in ("saddle","emitter","contact")} | {
            f"assets/rc32/chainstorm-{size}.png" for size in (16,24,32,64,96,128)
        }
        assert not parent.keys()-actual.keys()
        signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(signed)==66 and all(parent[name]==actual[name] for name in signed)
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                        "uncompressedBytes":size,"changedParentEntries":sorted(changed),
                        "signedBaseIcons":len(signed),"unchangedParentEntries":len(parent)-len(changed),"build":identity})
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
