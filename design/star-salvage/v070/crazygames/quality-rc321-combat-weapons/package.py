"""Build the approved B/B/A candidate over the immutable RC3.2 A runtime."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE=Path(__file__).resolve().parent
ART=HERE.parent/"quality-rc32-weapons"
AMAIN=ART/"packages/lostship-v070-rc3.2-weapons.zip"
BMAIN=ART/"packages/lostship-v070-rc3.2-weapons-b.zip"
PARENT_SHA="cbf296fbf1d8ebd28f61254dbf2e8b8daf2cfcc5e88f4f0aaa74d2bc52c47f8f"
B_SHA="825d8c789eab638ff1e520967aa7143443a148e4e14e404d04d2ef9dbdde1f56"
REVIEW="803ff06dbac91dd2815f2038cc975fea09ba9ca4"
CHOICES={"cannon":"b","drone":"b","arc":"a"}
SIZES=(16,24,32,64,96,128)
FILENAME="lostship-v070-rc3.2.1-bba.zip"


def digest(data):
    return sha256(data).hexdigest()


def replace(text,old,new):
    if text.count(old)!=1:
        raise ValueError(f"Unstable RC3.2 anchor: {old[:150]}")
    return text.replace(old,new)


def patch_game(game):
    game=replace(game,'    g.shots.push(shot);\n    playSound(kind ===',
        '''    g.shots.push(shot);
    if (kind === "pulse" || (kind === "drone" && !shot.evolvedAtLaunch))
      window.SurvivorRC321.shot(g, shot, kind === "drone" ? droneNodes() : null);
    playSound(kind ===''')
    game=replace(game,'      if (g.arcs.length < B.maxArcs)\n        g.arcs.push({\n          x1: origin.x,',
        '      if (g.arcs.length < B.maxArcs) {\n        g.arcs.push({\n          x1: origin.x,')
    game=replace(game,'        });\n      hurtEnemy(target, damage, false, sourceKind);',
        '''        });
        if (sourceKind === "arc") window.SurvivorRC321.arc(g, g.arcs[g.arcs.length - 1], index === 0);
      }
      hurtEnemy(target, damage, false, sourceKind);''')
    game=replace(game,'    window.SurvivorArt.draw(\n      ctx,\n      bastion ? "bastion_mount"',
        '''    if (window.SurvivorRC321.arcEquipped(g))
      window.SurvivorRC321.drawCoil(ctx, g, position, toScreen, alpha);
    if (window.SurvivorRC321.cannonEquipped(g))
      window.SurvivorRC321.drawCannon(ctx, g, position, alpha, window.SurvivorRC321.reducedMotion());
    else if (g.active.cannon || g.evolved.cannon || bastion) window.SurvivorArt.draw(
      ctx,
      bastion ? "bastion_mount"''')
    game=replace(game,'    for (const node of droneNodes()) {\n      const point = toScreen(node.x, node.y);',
        '''    const escorts = droneNodes();
    const reduceEscort = escorts.length && window.SurvivorRC321.reducedMotion();
    for (const [index, node] of escorts.entries()) {
      const point = toScreen(node.x, node.y);
      if (g.active.drone && !g.evolved.drone && !g.fused.thunderhive) {
        window.SurvivorRC321.drawDrone(ctx, g, point, node, index, reduceEscort);
        continue;
      }''')
    game=replace(game,'    for (const arc of g.arcs) {\n      const start',
        '''    for (const arc of g.arcs) {
      if (window.SurvivorRC321.hasArc(arc)) continue;
      const start''')
    game=replace(game,"    drawShip();", """    drawShip();
    // Overlay only the tagged base discharge so its first segment remains visible across the hull.
    for (const arc of g.arcs) window.SurvivorRC321.drawArc(ctx, g, arc, toScreen);""")
    game=replace(game, '            : shot.kind === "drone"\n              ? "#b9a1e8"\n              : "#73d9e8";',
        '            : shot.kind === "drone"\n              ? (window.SurvivorRC321.droneTrail(shot) ? "#6bd6f6" : "#b9a1e8")\n              : "#73d9e8";')
    return game


def payload(parent,other):
    updated={}
    ui={}
    for weapon,style in CHOICES.items():
        for size in SIZES:
            name=f"assets/rc32/{weapon}-{size}.png"
            chosen=(other if style=="b" else parent).read(name)
            assert chosen==(ART/f"review/art/{weapon}/{style}/{size}.png").read_bytes()
            ui[f"{weapon}/{size}"]={"variant":style.upper(),"file":name,"sha256":digest(chosen)}
            if style=="b":
                updated[name]=chosen

    for weapon in CHOICES:
        preview=f"starter-{weapon}.mp4"
        video=(HERE/"art/previews"/preview).read_bytes()
        assert video[4:8]==b"ftyp"
        updated[f"assets/rc3/preview/{preview}"]=video
    atlas=json.loads((HERE/"art/catalog.json").read_text())
    for entry in atlas.values():
        key=entry["src"][2:]
        updated[key]=(HERE/"art/sheets"/Path(key).name).read_bytes()
        assert digest(updated[key])==entry["sha256"]
    visuals=(HERE/"combat-visuals.js").read_bytes()
    updated["src/rc321-visuals.js"]=visuals
    updated["src/game.js"]=patch_game(parent.read("src/game.js").decode()).encode()
    catalog=parent.read("src/art-catalog.js").decode()
    updated["src/art-catalog.js"]=(catalog+"\nObject.assign(window.SurvivorArtCatalog, "+
        json.dumps(atlas,separators=(",",":"))+");\n").encode()
    updated["assets/rc321/icon-map.json"]=(json.dumps(ui,indent=2)+"\n").encode()

    meta=json.loads(parent.read("round5-manifest.json"))
    art_source=digest(visuals+(HERE/"art/catalog.json").read_bytes()+Path(__file__).read_bytes())
    meta.update(version="0.7.0-rc3.2.1",review="RC3.2.1",baseline=REVIEW,parentSha256=PARENT_SHA,
                iconSet="B/B/A",combatArtSource=art_source,combatArtImages=len(atlas),
                artCount=meta["artCount"]+len(atlas))
    identity={k:v for k,v in meta.items() if k!="files"}
    index=parent.read("index.html").decode()
    index=replace(index,'    <script src="./src/game.js"></script>',
        '    <script src="./src/rc321-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    assert count==1
    updated["index.html"]=index.encode()
    meta["files"].update({k:digest(v) for k,v in updated.items()})
    updated["round5-manifest.json"]=(json.dumps(meta,indent=2)+"\n").encode()
    return updated,identity


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--output",type=Path,default=HERE/"packages")
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    target=args.output/FILENAME
    assert digest(AMAIN.read_bytes())==PARENT_SHA and digest(BMAIN.read_bytes())==B_SHA
    with ZipFile(AMAIN) as parent, ZipFile(BMAIN) as alternate:
        change,identity=payload(parent,alternate)
        names=sorted(set(parent.namelist())|set(change))
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as bundle:
                for name in names:
                    entry=ZipInfo(name,(2026,12,4,0,0,0))
                    entry.create_system=3
                    entry.external_attr=0o100644<<16
                    bundle.writestr(entry,change[name] if name in change else parent.read(name),
                                    compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as bundle:
            assert bundle.testzip() is None and bundle.namelist()==names
            for name in names:
                assert bundle.read(name)==(change[name] if name in change else parent.read(name)),name
            expanded=sum(info.file_size for info in bundle.infolist())
            assert expanded<20_000_000
        changed=sorted(k for k,v in change.items() if k in parent.namelist() and v!=parent.read(k))
        record={"file":FILENAME,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                "uncompressedBytes":expanded,"unchangedParentEntries":len(parent.namelist())-len(changed),
                "changedParentEntries":changed,"build":identity}
    checksums=f"{record['sha256']}  {FILENAME}\n"
    sums=args.output/"SHA256SUMS"
    meta=args.output/"identity.json"
    if args.verify:
        assert record==json.loads(meta.read_text()) and checksums==sums.read_text()
    else:
        meta.write_text(json.dumps(record,indent=2)+"\n")
        sums.write_text(checksums)
    print(checksums,end="")


if __name__=="__main__":
    main()
