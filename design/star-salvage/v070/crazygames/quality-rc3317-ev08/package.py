"""Freeze both EV08 appearances against the approved EV07 B package."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3316-ev07/packages/lostship-v070-rc3.3.16-b.zip"
PARENT_SHA = "1afc835652575fc897bbd8500b6704d73a7583cfd23dfa1dce3a22cc1e92d37c"
BASELINE = "bbbd07ba90cbbfe92825ef9f8616ce58b2bd4f6e"
VERSION = "0.7.0-rc3.3.17"
DESIGNS = {"a":"three-ram-core", "b":"split-gate-core"}
PREVIEW = "assets/rc3/preview/collapse.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/game.js", "src/art-catalog.js", PREVIEW}
ADDED = {"src/ev08-visuals.js"} | {f"assets/ev08/ev08_{asset}@2x.png"
    for asset in ("core","focus","flow","seal")}
SIZES = (16,24,32,64,96,128)
ADDED.update(f"assets/rc32/collapse-{size}.png" for size in SIZES)

HOOKS = (
    ('            if (!evolved && !fused) window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);',
     '            if (!evolved && !fused) window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);\n'
     '            if (evolved && !fused) window.SurvivorEV08.markArc(g.arcs.at(-1));'),
    ('    if (source === "meteorbarrage")\n      window.SurvivorEV04.contact(g.rings.at(-1), g.bursts.at(-1), radius);',
     '    if (source === "meteorbarrage")\n      window.SurvivorEV04.contact(g.rings.at(-1), g.bursts.at(-1), radius);\n'
     '    if (source === "collapse") window.SurvivorEV08.hideCast(g.rings.at(-1), g.bursts.at(-1));'),
    ('          well.radius / 48,\n        );\n        blast(',
     '          well.radius / 48,\n        );\n'
     '        window.SurvivorEV08.recordEnd(g,well,g.bursts.at(-1));\n        blast('),
    ('    window.SurvivorRC328.baseGravityFields(ctx,g,toScreen);',
     '    window.SurvivorRC328.baseGravityFields(ctx,g,toScreen);\n'
     '    window.SurvivorEV08.fields(ctx,g,toScreen);'),
    ('    drawOrbitals();',
     '    window.SurvivorEV08.centerMarks(ctx,g,toScreen);\n    drawOrbitals();'),
    ('    for (const well of g.wells || []) {\n      if (well.fused && showcaseCombat()) {',
     '    for (const well of g.wells || []) {\n'
     '      if (window.SurvivorEV08.active(well)) continue;\n      if (well.fused && showcaseCombat()) {'),
    ('      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc) || window.SurvivorEV07.isLegacyArc(arc)) continue;',
     '      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc) ||\n'
     '          window.SurvivorEV07.isLegacyArc(arc) || window.SurvivorEV08.isArc(arc)) continue;'),
    ('      if (window.SurvivorRC324.isLocalShieldRing(effect) || window.SurvivorEV07.isLegacyRing(effect)) continue;',
     '      if (window.SurvivorRC324.isLocalShieldRing(effect) || window.SurvivorEV07.isLegacyRing(effect) ||\n'
     '          window.SurvivorEV08.isRing(effect)) continue;'),
    ('      if (window.SurvivorEV01.oldMuzzleHidden(effect)) continue;',
     '      if (window.SurvivorEV01.oldMuzzleHidden(effect) || window.SurvivorEV08.isBurst(effect)) continue;'),
)

def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after)


def make(parent, tag, workprint):
    folder = ROOT / "art" / tag
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/ev08-visuals.js": (ROOT / "ev08-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    for size in SIZES:
        name=f"collapse-{size}.png"
        changed[f"assets/rc32/{name}"]=(folder/name).read_bytes()
    game=parent["src/game.js"].decode()
    for before,after in HOOKS:
        game=swap(game,before,after)
    changed["src/game.js"]=game.encode()
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    if not workprint:
        video = (ROOT / "previews" / f"collapse-{tag}.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Presentation"] == "twin-scythe"
    assert manifest["ev06Presentation"] == "arc-lattice"
    assert manifest["ev07Presentation"] == "refracting-crown"
    assert manifest["gravityVisual"] == "pressure"
    manifest.update(version=f"{VERSION}-{tag}", review="RC3.3.17 EV08", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev08Presentation=DESIGNS[tag],iconScope=[*manifest["iconScope"],"collapse"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/ev08-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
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
        target=out/f"lostship-v070-rc3.3.17-{tag}.zip"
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
        assert len(signed)==96 and all(parent[name]==actual[name] for name in signed)
        stripped=actual["src/game.js"].decode()
        for before,after in reversed(HOOKS):
            stripped=swap(stripped,after,before)
        assert stripped.encode()==parent["src/game.js"]
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({
            "file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(signed),
            "engineDiff":"EV08 presentation hooks, reversible to the byte","unchangedParentEntries":len(parent)-len(changed),"build":identity,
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
