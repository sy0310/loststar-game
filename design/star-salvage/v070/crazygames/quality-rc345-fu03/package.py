"""Freeze both FU03 candidates from the signed FU02 refinement."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc344-fu02/packages/lostship-v070-rc3.4.4-b.zip"
PARENT_SHA="f8038d8f4651249304b16f9e0bd0a5edc6f25f8da04af053a42b53402b4f9567"
BASELINE="d93d9787b3d2b40142cdca6fec342a48d3d46b41"
DESIGNS={"a":"equinox-gate","b":"penumbra-armillary"}
PREVIEW="assets/r3-preview/eventhorizon-fusion.mp4"
SIZES=(16,24,32,64,96,128)
HOOKS=(
    ('    if (source === "blastwheel" && presentation)',
     '    if (source === "eventhorizon")\n'
     '      window.SurvivorFU03.blast(g,g.rings.at(-1),g.bursts.at(-1),presentation);\n'
     '    if (source === "blastwheel" && presentation)'),
    ('    window.SurvivorEV07.launched(g,g.shots.at(-1),heading);',
     '    window.SurvivorEV07.launched(g,g.shots.at(-1),heading);\n'
     '    if (source === "eventhorizon") window.SurvivorFU03.launch(g,g.shots.at(-1),heading);'),
    ('      if (source === "kaleidoscope") window.SurvivorEV07.markReleaseArc(g.arcs.at(-1));',
     '      if (source === "kaleidoscope") window.SurvivorEV07.markReleaseArc(g.arcs.at(-1));\n'
     '      if (source === "eventhorizon") window.SurvivorFU03.hideArc(g.arcs.at(-1));'),
    ('            if (evolved && !fused) window.SurvivorEV08.markArc(g.arcs.at(-1));',
     '            if (evolved && !fused) window.SurvivorEV08.markArc(g.arcs.at(-1));\n'
     '            if (fused) window.SurvivorFU03.hideArc(g.arcs.at(-1));'),
    ('            fused ? "eventhorizon" : evolved ? "collapse" : "gravity",\n          );',
     '            fused ? "eventhorizon" : evolved ? "collapse" : "gravity",\n'
     '            fused ? "deploy" : undefined,\n          );'),
    ('          well.fused ? "eventhorizon" : "collapse",\n        );',
     '          well.fused ? "eventhorizon" : "collapse",\n'
     '          well.fused ? "collapse" : undefined,\n        );'),
    ('      if (hit.source === "kaleidoscope" || hit.source === "thunderhive" || hit.source === "blastwheel") continue;',
     '      if (hit.source === "kaleidoscope" || hit.source === "thunderhive" || hit.source === "blastwheel" ||\n'
     '          hit.source === "eventhorizon") continue;'),
    ('    window.SurvivorEV08.fields(ctx,g,toScreen);',
     '    window.SurvivorEV08.fields(ctx,g,toScreen);\n    window.SurvivorFU03.fields(ctx,g,toScreen);'),
    ('        if (window.SurvivorEV07.isCrystal(shot)) {',
     '        if (window.SurvivorFU03.crystal(shot)) {\n'
     '          window.SurvivorFU03.drawCrystal(ctx,shot,point,heading,toScreen);\n'
     '          continue;\n'
     '        }\n'
     '        if (window.SurvivorEV07.isCrystal(shot)) {'),
    ('      if (window.SurvivorEV08.active(well)) continue;\n'
     '      if (well.fused && showcaseCombat()) {\n'
     '        drawEventHorizon(well);\n'
     '        continue;\n'
     '      }',
     '      if (window.SurvivorEV08.active(well) || well.fused) continue;'),
    ('          window.SurvivorEV07.isLegacyArc(arc) || window.SurvivorEV08.isArc(arc)) continue;',
     '          window.SurvivorEV07.isLegacyArc(arc) || window.SurvivorEV08.isArc(arc) ||\n'
     '          window.SurvivorFU03.isArc(arc)) continue;'),
    ('      if (window.SurvivorFU02.isRing(effect)) continue;',
     '      if (window.SurvivorFU02.isRing(effect) || window.SurvivorFU03.isRing(effect)) continue;'),
    ('      if (window.SurvivorEV01.oldMuzzleHidden(effect) || window.SurvivorEV08.isBurst(effect)) continue;',
     '      if (window.SurvivorEV01.oldMuzzleHidden(effect) || window.SurvivorEV08.isBurst(effect) ||\n'
     '          window.SurvivorFU03.isBurst(effect)) continue;'),
    ('    window.SurvivorEV07.drawMarks(ctx,g,toScreen);',
     '    window.SurvivorEV07.drawMarks(ctx,g,toScreen);\n    window.SurvivorFU03.marks(ctx,g,toScreen);'),
    ('      window.SurvivorEV07.sample(g,shot,previousX,previousY);',
     '      window.SurvivorEV07.sample(g,shot,previousX,previousY);\n'
     '      window.SurvivorFU03.sample(shot,previousX,previousY);'),
    ('        if (enemy.hp < preHitHull && window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.hit(g,shot);',
     '        if (enemy.hp < preHitHull && window.SurvivorFU03.crystal(shot)) window.SurvivorFU03.contact(g,shot,enemy);\n'
     '        if (enemy.hp < preHitHull && window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.hit(g,shot);'),
    ('            if (window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.turn(g,shot,g.rings.at(-1));',
     '            if (window.SurvivorFU03.crystal(shot)) window.SurvivorFU03.turn(g,shot,g.rings.at(-1));\n'
     '            if (window.SurvivorEV07.isCrystal(shot)) window.SurvivorEV07.turn(g,shot,g.rings.at(-1));'),
    ('        if (window.SurvivorEV07.equipped(g)) {',
     '        if (g.fused.eventhorizon) {\n'
     '          window.SurvivorFU03.node(ctx,point,node.heading,energized);\n'
     '          continue;\n'
     '        }\n'
     '        if (window.SurvivorEV07.equipped(g)) {'),
)


def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after,1)


def patched_game(parent):
    text=parent.decode()
    gone=text[text.index("  function drawEventHorizon(well) {"):text.index("  function drawFusionHardware() {")]
    assert 'art.draw(ctx, "eventhorizon_ring"' in gone
    # Keep the legacy draw entry recoverable when proving the exact change scope.
    retirement=(gone,"  // Fused wells render through SurvivorFU03 behind the enemy layer.\n")
    hooks=(*HOOKS,retirement)
    for before,after in hooks:
        text=swap(text,before,after)
    original=text
    for before,after in reversed(hooks):
        original=swap(original,after,before)
    assert original.encode()==parent
    return text.encode()


def build(parent,tag,draft):
    art=ROOT/"art"/tag
    entries=json.loads((art/"catalog.json").read_text())
    updates={"src/game.js":patched_game(parent["src/game.js"]),
             "src/fu03-visuals.js":(ROOT/"fu03-visuals.js").read_bytes()}
    for entry in entries.values():
        name=entry["src"][2:]
        data=(art/Path(name).name).read_bytes()
        assert digest(data)==entry["sha256"]
        updates[name]=data
    for size in SIZES:
        file=art/f"eventhorizon-{size}.png"
        if file.exists():
            updates[f"assets/rc32/{file.name}"]=file.read_bytes()
        else:
            assert draft
    if not draft:
        updates[PREVIEW]=(ROOT/"previews"/f"eventhorizon-{tag}.mp4").read_bytes()
        assert updates[PREVIEW][4:8]==b"ftyp"
    updates["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(entries,separators=(",",":"))+");\n").encode()
    manifest=json.loads(parent["round5-manifest.json"])
    assert manifest["fu01Lightning"]=="gold" and manifest["fu02Refinement"]=="forged-cleaver"
    assert manifest["ev07Presentation"]=="refracting-crown" and manifest["ev08Presentation"]=="three-ram-refined"
    manifest.update(version=f"0.7.0-rc3.4.5-{tag}",review="RC3.4.5 FU03",baseline=BASELINE,
                    parentSha256=PARENT_SHA,fu03Presentation=DESIGNS[tag],
                    iconScope=manifest["iconScope"]+(["eventhorizon"] if "assets/rc32/eventhorizon-64.png" in updates else []),
                    artCount=manifest["artCount"]+len(entries),combatArtImages=manifest["combatArtImages"]+len(entries))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/fu03-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
    assert count==1
    updates["index.html"]=index.encode()
    manifest["files"].update({name:digest(data) for name,data in updates.items()})
    updates["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**updates},identity


def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--verify",action="store_true")
    mode.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert digest(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent={name:archive.read(name) for name in archive.namelist()}
    folder=ROOT/"packages"
    records=[]
    for tag in DESIGNS:
        expected,identity=build(parent,tag,bool(args.workprint))
        if args.workprint:
            for name,data in expected.items():
                file=args.workprint/tag/name
                file.parent.mkdir(parents=True,exist_ok=True)
                file.write_bytes(data)
            continue
        target=folder/f"lostship-v070-rc3.4.5-{tag}.zip"
        if not args.verify:
            folder.mkdir(exist_ok=True)
            with ZipFile(target,"x") as archive:
                for name,data in sorted(expected.items()):
                    item=ZipInfo(name,(2026,12,8,0,0,0))
                    item.create_system=3
                    item.external_attr=0o100644<<16
                    archive.writestr(item,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as archive:
            assert archive.testzip() is None and len(archive.namelist())==len(expected)
            actual={name:archive.read(name) for name in archive.namelist()}
        assert actual==expected
        changes={name for name in parent if actual[name]!=parent[name]}
        assert changes=={PREVIEW,"src/game.js","src/art-catalog.js","index.html","round5-manifest.json"}
        icons=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(icons)==114 and all(parent[name]==actual[name] for name in icons)
        additions=actual.keys()-parent.keys()
        assert len(additions)==14 and sum(name.startswith("assets/rc32/") for name in additions)==6
        for name,checksum in json.loads(actual["round5-manifest.json"])["files"].items():
            assert digest(actual[name])==checksum,name
        size=sum(map(len,actual.values()))
        assert size<20_000_000,size
        records.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                        "uncompressedBytes":size,"changedParentEntries":sorted(changes),"added":sorted(additions),
                        "untouchedParentEntries":len(parent)-len(changes),"lockedIcons":len(icons),"build":identity})
    if args.workprint:
        return
    sums="".join(f"{row['sha256']}  {row['file']}\n" for row in records)
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(records,indent=2)+"\n")):
        file=folder/name
        if args.verify:
            assert file.read_text()==value
        else:
            file.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
