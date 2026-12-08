"""Freeze both EV06 appearances against the approved EV05 A package."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3314-ev05/packages/lostship-v070-rc3.3.14-a.zip"
PARENT_SHA = "e9369eb34f77c98a06e6b199925c2e55dc84f11514586ee0aaf17f2f89892462"
BASELINE = "5f7340124eb1af61419ffb85f8dd04a5a709480e"
VERSION = "0.7.0-rc3.3.15"
DESIGNS = {"a":"ceramic-bulkhead", "b":"arc-lattice"}
PREVIEW = "assets/rc3/preview/reactiveaegis.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/game.js", "src/art-catalog.js", PREVIEW}
ADDED = {"src/ev06-visuals.js"} | {f"assets/ev06/ev06_{asset}@2x.png"
    for asset in ("generator","field","pulse","impact")}
SIZES = (16,24,32,64,96,128)
ADDED.update(f"assets/rc32/reactiveaegis-{size}.png" for size in SIZES)

HOOKS = (
    ('      window.SurvivorRC324.markShieldRing(g,g.rings[g.rings.length-1]);',
     '      window.SurvivorRC324.markShieldRing(g,g.rings[g.rings.length-1]);'
     '\n      window.SurvivorEV06.recordBlock(g,g.rings.at(-1));'),
    ('        window.SurvivorRC324.shieldEvent(g, "ready");',
     '        window.SurvivorRC324.shieldEvent(g, "ready");'
     '\n        window.SurvivorEV06.recordReady(g);'),
    ('    if (window.SurvivorRC324.baseShield(g)) window.SurvivorRC324.drawShield(ctx,g,position,alpha);',
     '    if (window.SurvivorEV06.equipped(g)) window.SurvivorEV06.draw(ctx,g,position,alpha);'
     '\n    else if (window.SurvivorRC324.baseShield(g)) window.SurvivorRC324.drawShield(ctx,g,position,alpha);'),
    ('      if (window.SurvivorEV04.drawRing(ctx,effect,point)) continue;',
     '      if (window.SurvivorEV04.drawRing(ctx,effect,point)) continue;'
     '\n      if (window.SurvivorEV06.drawReaction(ctx,effect,point)) continue;'),
    ('      const reach = worldMotion.matches ? 8 : 5 + age * 12;',
     '      if (hit.source === "reactiveaegis") {\n'
     '        window.SurvivorEV06.drawImpact(ctx,point,age);\n'
     '        continue;\n'
     '      }\n'
     '      const reach = worldMotion.matches ? 8 : 5 + age * 12;'),
    ('local:window.SurvivorRC324.baseShield(g) };',
     'local:window.SurvivorRC324.baseShield(g) || window.SurvivorEV06.equipped(g) };'),
)


def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after)


def make(parent, tag, workprint):
    folder = ROOT / "art" / tag
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/ev06-visuals.js": (ROOT / "ev06-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    for size in SIZES:
        name=f"reactiveaegis-{size}.png"
        changed[f"assets/rc32/{name}"]=(folder/name).read_bytes()
    game=parent["src/game.js"].decode()
    for before,after in HOOKS:
        game=swap(game,before,after)
    changed["src/game.js"]=game.encode()
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    if not workprint:
        video = (ROOT / "previews" / f"reactiveaegis-{tag}.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Presentation"] == "twin-scythe"
    manifest.update(version=f"{VERSION}-{tag}", review="RC3.3.15 EV06", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev06Presentation=DESIGNS[tag],iconScope=[*manifest["iconScope"],"reactiveaegis"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/ev06-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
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
        target=out/f"lostship-v070-rc3.3.15-{tag}.zip"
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
        assert actual.keys()-parent.keys()==ADDED
        assert not parent.keys()-actual.keys()
        signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(signed)==84 and all(parent[name]==actual[name] for name in signed)
        stripped=actual["src/game.js"].decode()
        for before,after in reversed(HOOKS):
            stripped=swap(stripped,after,before)
        assert stripped.encode()==parent["src/game.js"]
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({
            "file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(signed),
            "engineDiff":"six EV06 presentation substitutions, reversible to the byte","unchangedParentEntries":len(parent)-len(changed),"build":identity,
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
