"""Freeze FU01 A/B against the signed RC3.3.18 A game."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3318-ev08/packages/lostship-v070-rc3.3.18-a.zip"
PARENT_SHA = "12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d"
BASELINE = "871f35aaf7a8cc3bc5946ef964359f4133923ad5"
VERSION = "0.7.0-rc3.4.1"
DESIGNS = {"a":"thunder-escort", "b":"capacitor-fork"}
PREVIEW = "assets/r3-preview/thunderhive-fusion.mp4"
PERMITTED = {"index.html", "round5-manifest.json", "src/game.js", "src/art-catalog.js", PREVIEW}
ADDED = {"src/fu01-visuals.js"} | {f"assets/fu01/fu01_{asset}@2x.png"
    for asset in ("escort","turret","muzzle","bolt","contact","relay")}
SIZES = (16,24,32,64,96,128)
ADDED.update(f"assets/rc32/thunderhive-{size}.png" for size in SIZES)

HOOKS = (
    ('    g.shots.push(shot);\n    if (kind === "drone" && window.SurvivorEV02.equipped(g))',
     '    g.shots.push(shot);\n'
     '    if (kind === "hive") window.SurvivorFU01.launch(g,shot,droneNodes());\n'
     '    if (kind === "drone" && window.SurvivorEV02.equipped(g))'),
    ('        if (sourceKind === "arc") window.SurvivorRC321.arc(g, g.arcs[g.arcs.length - 1], index === 0);',
     '        if (sourceKind === "thunderhive") window.SurvivorFU01.link(g.arcs.at(-1),index);\n'
     '        if (sourceKind === "arc") window.SurvivorRC321.arc(g, g.arcs[g.arcs.length - 1], index === 0);'),
    ('        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);',
     '        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);\n'
     '        if (enemy.hp < preHitHull && window.SurvivorFU01.isShot(shot)) window.SurvivorFU01.contact(g,shot,enemy);'),
    ('      if (window.SurvivorEV02.isShot(shot)) {',
     '      if (window.SurvivorFU01.isShot(shot)) {\n'
     '        window.SurvivorFU01.bolt(ctx,point,heading,shot);\n'
     '        continue;\n'
     '      }\n'
     '      if (window.SurvivorEV02.isShot(shot)) {'),
    ('      if (window.SurvivorEV03.drawArc(ctx, g, arc, toScreen)) continue;',
     '      if (window.SurvivorEV03.drawArc(ctx, g, arc, toScreen)) continue;\n'
     '      if (window.SurvivorFU01.drawArc(ctx,arc,toScreen)) continue;'),
    ('      if (hit.source === "kaleidoscope") continue;',
     '      if (hit.source === "kaleidoscope" || hit.source === "thunderhive") continue;'),
    ('    window.SurvivorEV02.hits(ctx,g,toScreen);',
     '    window.SurvivorEV02.hits(ctx,g,toScreen);\n'
     '    window.SurvivorFU01.drawContacts(ctx,g,toScreen);'),
    ('      if (window.SurvivorEV02.equipped(g)) {',
     '      if (window.SurvivorFU01.equipped(g)) {\n'
     '        window.SurvivorFU01.escort(ctx,g,point,index,reduceEscort);\n'
     '        continue;\n'
     '      }\n'
     '      if (window.SurvivorEV02.equipped(g)) {'),
)

RELAY_BEFORE = """    if (g.fused.thunderhive) {
      const rotation = reduced ? 0 : g.time * 0.45;
      art.draw(ctx, "thunder_relay", p.x, p.y, { scale: 2, angle: rotation });
      const nodes = droneNodes();
      const phase = 1 - clamp((g.attackClock.drone || 0) / 0.39, 0, 1);
      ctx.save();
      ctx.strokeStyle = selectionCombat()
        ? phase > 0.7
          ? "#ffcf58"
          : "#b14cff"
        : phase > 0.7
          ? "#fff0ce"
          : "#b79bdf";
      ctx.globalAlpha = phase > 0.7 ? 0.7 : 0.26;
      ctx.lineWidth = phase > 0.7 ? 2 : 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = toScreen(nodes[i].x, nodes[i].y),
          b = toScreen(
            nodes[(i + 1) % nodes.length].x,
            nodes[(i + 1) % nodes.length].y,
          );
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(
          (a.x + b.x) / 2 + Math.sin(g.time * 16 + i) * 4,
          (a.y + b.y) / 2 - 4,
        );
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }
"""
RELAY_AFTER = '    if (g.fused.thunderhive) window.SurvivorFU01.hub(ctx,p,g);\n'
HOOKS += ((RELAY_BEFORE, RELAY_AFTER),)


def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after)


def make(parent, tag, workprint):
    folder = ROOT / "art" / tag
    catalog = json.loads((folder / "catalog.json").read_text())
    changed = {"src/fu01-visuals.js": (ROOT / "fu01-visuals.js").read_bytes()}
    for row in catalog.values():
        url = row["src"][2:]
        data = (folder / Path(url).name).read_bytes()
        assert digest(data) == row["sha256"]
        changed[url] = data
    for size in SIZES:
        name=f"thunderhive-{size}.png"
        changed[f"assets/rc32/{name}"]=(folder/name).read_bytes()
    game=parent["src/game.js"].decode()
    for before,after in HOOKS:
        game=swap(game,before,after)
    changed["src/game.js"]=game.encode()
    changed["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",",":")) + ");\n"
    ).encode()
    if not workprint:
        video = (ROOT / "previews" / f"thunderhive-{tag}.mp4").read_bytes()
        assert video[4:8] == b"ftyp"
        changed[PREVIEW] = video
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev05Presentation"] == "twin-scythe"
    assert manifest["ev06Presentation"] == "arc-lattice"
    assert manifest["ev07Presentation"] == "refracting-crown"
    assert manifest["gravityVisual"] == "pressure"
    assert manifest["ev08Presentation"] == "three-ram-refined"
    manifest.update(version=f"{VERSION}-{tag}", review="RC3.4.1 FU01", baseline=BASELINE, parentSha256=PARENT_SHA,
                    fu01Presentation=DESIGNS[tag],iconScope=[*manifest["iconScope"],"thunderhive"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/fu01-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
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
        target=out/f"lostship-v070-rc3.4.1-{tag}.zip"
        if not args.verify:
            out.mkdir(exist_ok=True)
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
                for name,data in sorted(payload.items()):
                    info=ZipInfo(name,(2026,12,8,0,0,0))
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
        assert len(signed)==102 and all(parent[name]==actual[name] for name in signed)
        stripped=actual["src/game.js"].decode()
        for before,after in reversed(HOOKS):
            stripped=swap(stripped,after,before)
        assert stripped.encode()==parent["src/game.js"]
        size=sum(map(len,actual.values()))
        assert size<20_000_000
        results.append({
            "file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(signed),
            "engineDiff":"FU01 presentation hooks, reversible to the byte","unchangedParentEntries":len(parent)-len(changed),"build":identity,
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
