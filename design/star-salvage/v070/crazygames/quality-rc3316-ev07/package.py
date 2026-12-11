"""Freeze both EV07 appearances against the approved EV06 B package."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3315-ev06/packages/lostship-v070-rc3.3.15-b.zip"
PARENT_SHA = "17039e8d122125070a98da4970533d6ea85e0f4623e3a3b0401bbdb0a3072c46"
BASELINE = "f65f8edc153b7f12b827fa3f668fb0058047f73d"
VERSION = "0.7.0-rc3.3.16"
DESIGNS = {"a":"hex-cluster", "b":"refracting-crown"}
PREVIEW = "assets/rc3/preview/kaleidoscope.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/game.js", "src/art-catalog.js", PREVIEW}
ADDED = {"src/ev07-visuals.js"} | {f"assets/ev07/ev07_{asset}@2x.png"
    for asset in ("node","crystal","shard","launch","turn","hit")}
SIZES = (16,24,32,64,96,128)
ADDED.update(f"assets/rc32/kaleidoscope-{size}.png" for size in SIZES)

HOOKS = (
    ('    if (source === "prism") window.SurvivorRC329.launched(g,g.shots[g.shots.length-1],heading);',
     '    if (source === "prism") window.SurvivorRC329.launched(g,g.shots[g.shots.length-1],heading);\n'
     '    window.SurvivorEV07.launched(g,g.shots.at(-1),heading);'),
    ('      if (source === "prism") window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);',
     '      if (source === "prism") window.SurvivorRC329.markReleaseArc(g.arcs[g.arcs.length-1]);\n'
     '      if (source === "kaleidoscope") window.SurvivorEV07.markReleaseArc(g.arcs.at(-1));'),
    ('      window.SurvivorEV04.sample(g, shot);',
     '      window.SurvivorEV04.sample(g, shot);\n'
     '      window.SurvivorEV07.sample(g,shot,previousX,previousY);'),
    ('        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);',
     '        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);\n'
     '        if (enemy.hp < preHitHull && window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.hit(g,shot);'),
    ('            ring(shot.x, shot.y, 12, "#b9a1e8", 0.18);',
     '            ring(shot.x, shot.y, 12, "#b9a1e8", 0.18);\n'
     '            if (window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.turn(g,shot,g.rings.at(-1));'),
    ('      if (shot.kind === "crystal") {\n        if (shot.source === "prism") {',
     '      if (shot.kind === "crystal") {\n'
     '        if (window.SurvivorEV07.isCrystal(shot)) {\n'
     '          window.SurvivorEV07.crystal(ctx,g,shot,point,heading,toScreen);\n'
     '          continue;\n'
     '        }\n        if (shot.source === "prism") {'),
    ('      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc)) continue;',
     '      if (window.SurvivorRC321.hasArc(arc) || window.SurvivorRC329.isReleaseArc(arc) || window.SurvivorEV07.isLegacyArc(arc)) continue;'),
    ('      if (window.SurvivorRC324.isLocalShieldRing(effect)) continue;',
     '      if (window.SurvivorRC324.isLocalShieldRing(effect) || window.SurvivorEV07.isLegacyRing(effect)) continue;'),
    ('      if (hit.source === "reactiveaegis") {',
     '      if (hit.source === "kaleidoscope") continue;\n      if (hit.source === "reactiveaegis") {'),
    ('    window.SurvivorEV05.drawContacts(ctx,g,toScreen);',
     '    window.SurvivorEV05.drawContacts(ctx,g,toScreen);\n    window.SurvivorEV07.drawMarks(ctx,g,toScreen);'),
    ('        if (nodes.length > 1 && energized && !window.SurvivorRC327.basePrism(g)) {',
     '        if (window.SurvivorEV07.equipped(g)) {\n'
     '          window.SurvivorEV07.node(ctx,point,node.heading,energized,g.time);\n'
     '          continue;\n'
     '        }\n'
     '        if (nodes.length > 1 && energized && !window.SurvivorRC327.basePrism(g)) {'),
)

def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after)


def make(parent, tag, workprint):
    folder = ROOT / "art" / tag
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/ev07-visuals.js": (ROOT / "ev07-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    for size in SIZES:
        name=f"kaleidoscope-{size}.png"
        changed[f"assets/rc32/{name}"]=(folder/name).read_bytes()
    game=parent["src/game.js"].decode()
    for before,after in HOOKS:
        game=swap(game,before,after)
    changed["src/game.js"]=game.encode()
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    if not workprint:
        video = (ROOT / "previews" / f"kaleidoscope-{tag}.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Presentation"] == "twin-scythe"
    assert manifest["ev06Presentation"] == "arc-lattice"
    manifest.update(version=f"{VERSION}-{tag}", review="RC3.3.16 EV07", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev07Presentation=DESIGNS[tag],iconScope=[*manifest["iconScope"],"kaleidoscope"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/ev07-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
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
        target=out/f"lostship-v070-rc3.3.16-{tag}.zip"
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
        assert len(signed)==90 and all(parent[name]==actual[name] for name in signed)
        stripped=actual["src/game.js"].decode()
        for before,after in reversed(HOOKS):
            stripped=swap(stripped,after,before)
        assert stripped.encode()==parent["src/game.js"]
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({
            "file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(signed),
            "engineDiff":"EV07 presentation hooks, reversible to the byte","unchangedParentEntries":len(parent)-len(changed),"build":identity,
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
