"""Build both second-batch visual candidates over the signed RC3.2.3 archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc323-combat-composition/packages/lostship-v070-rc3.2.3-bba.zip"
PARENT_HASH="08948fb5ab6b3ae4b09464c514de1d6906fb646e01386aea3c9ee8145fb912d3"
REVIEW="d209364e7c71d27ad7f8f687197ef8c4047dcbea"
WEAPONS=("missile","blade","shield")
SIZES=(16,24,32,64,96,128)


def digest(data):
    return sha256(data).hexdigest()


def once(text,old,new):
    if text.count(old)!=1:
        raise ValueError(f"Unstable RC3.2.3 anchor: {old[:150]}")
    return text.replace(old,new)


def patch_game(game):
    game=once(game,'    g.shots.push(shot);\n    if (kind === "pulse"',
        '''    g.shots.push(shot);
    if (kind === "missile" && window.SurvivorRC324.baseMissile(g))
      window.SurvivorRC324.missileLaunch(g);
    if (kind === "pulse"''')
    game=once(game,'''    ring(x, y, radius, color, 0.32);
    burst(x, y, source === "blastwheel" ? "blastwheel_ignition" : "explosion", Math.min(2.4, radius / 24));''',
        '''    ring(x, y, radius, color, 0.32);
    const visualImpact = g.bursts.length;
    burst(x, y, source === "blastwheel" ? "blastwheel_ignition" : "explosion", Math.min(2.4, radius / 24));
    if (source === "missile" && g.bursts.length > visualImpact)
      window.SurvivorRC324.impact(g.bursts[visualImpact]);''')
    game=once(game,'      g.metrics.shieldsBlocked++;\n      cgImpact',
        '      g.metrics.shieldsBlocked++;\n      window.SurvivorRC324.shieldEvent(g, "loss");\n      cgImpact')
    game=once(game,'            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);',
        '''            enemy.bladeAt = g.time + (g.evolved.blade ? 0.2 : 0.26);
            if (window.SurvivorRC324.baseBlade(g)) window.SurvivorRC324.bladeHit(g,index);''')
    game=once(game,'      if (g.p.shield === 0 && g.p.shieldCooldown === 0) g.p.shield = 1;',
        '''      if (g.p.shield === 0 && g.p.shieldCooldown === 0) {
        g.p.shield = 1;
        window.SurvivorRC324.shieldEvent(g, "ready");
      }''')
    game=once(game,'''    if (g.active.missile || g.evolved.missile || g.fused.blastwheel)
      boltOn("r2_missile_rack", -12, 1);''',
        '''    if (window.SurvivorRC324.baseMissile(g)) window.SurvivorRC324.drawRack(ctx,g,alpha);
    else if (g.active.missile || g.evolved.missile || g.fused.blastwheel)
      boltOn("r2_missile_rack", -12, 1);''')
    game=once(game,'    if (g.p.shield > 0) {\n      const radius =',
        '    if (window.SurvivorRC324.baseShield(g)) window.SurvivorRC324.drawShield(ctx,g,position,alpha);\n    else if (g.p.shield > 0) {\n      const radius =')
    game=once(game,'''      if (shot.kind === "shard") {
        art.draw(ctx, "blade_body", point.x, point.y, {''',
        '''      if (shot.kind === "shard") {
        const bladeAsset=window.SurvivorRC324.baseBlade(g) ? "rc324_shard" : "blade_body";
        art.draw(ctx, bladeAsset, point.x, point.y, {''')
    game=once(game,'''      const missileScale = showcaseCombat() && shot.evolvedAtLaunch ? 1.4 : 0.9;''',
        '''      if (shot.kind === "missile" && window.SurvivorRC324.drawMissile(ctx,g,shot,point,heading)) continue;
      const missileScale = showcaseCombat() && shot.evolvedAtLaunch ? 1.4 : 0.9;''')
    game=once(game,'''      const id = effect.kind === "hit" ? "r2_impact"''',
        '''      if (window.SurvivorRC324.drawImpact(ctx,effect,point)) continue;
      const id = effect.kind === "hit" ? "r2_impact"''')
    game=once(game,'''        const heading = g.time * 2.7 + (index * T) / count;
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)''',
        '''        const heading = g.time * 2.7 + (index * T) / count;
        if (window.SurvivorRC324.baseBlade(g)) {
          window.SurvivorRC324.drawBlade(ctx,g,player,radius,index,heading);
          continue;
        }
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)''')
    return game


def files(parent,variant,temporary):
    assets={}
    icon_manifest=json.loads((ROOT/"art-manifest.json").read_text())
    icon_map=json.loads(parent.read("assets/rc321/icon-map.json"))
    for weapon in WEAPONS:
        for size in SIZES:
            target=f"assets/rc32/{weapon}-{size}.png"
            data=(ROOT/"review/art"/weapon/variant/f"{size}.png").read_bytes()
            assert digest(data)==icon_manifest[f"{weapon}/{variant}/{size}"]["sha256"]
            assets[target]=data
            icon_map[f"{weapon}/{size}"]={"variant":variant.upper(),"file":target,"sha256":digest(data)}
        if not temporary:
            target=f"starter-{weapon}.mp4"
            data=(ROOT/"art/previews"/variant/target).read_bytes()
            assert data[4:8]==b"ftyp"
            assets[f"assets/rc3/preview/{target}"]=data
    assets["assets/rc324/icon-map.json"]=(json.dumps(icon_map,indent=2)+"\n").encode()
    atlas=json.loads((ROOT/"art/sheets"/variant/"catalog.json").read_text())
    for entry in atlas.values():
        data=(ROOT/"art/sheets"/variant/Path(entry["src"]).name).read_bytes()
        assert digest(data)==entry["sha256"]
        assets[entry["src"][2:]]=data
    assets["src/art-catalog.js"]=parent.read("src/art-catalog.js")+b"\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(atlas,separators=(",",":")).encode()+b");\n"
    assets["src/rc324-visuals.js"]=(ROOT/"batch-visuals.js").read_bytes()
    assets["src/game.js"]=patch_game(parent.read("src/game.js").decode()).encode()
    meta=json.loads(parent.read("round5-manifest.json"))
    source=digest(Path(__file__).read_bytes()+assets["src/rc324-visuals.js"]+
                  json.dumps(atlas,separators=(",",":")).encode()+assets["assets/rc324/icon-map.json"])
    meta.update(version="0.7.0-rc3.2.4" if variant=="a" else "0.7.0-rc3.2.4-b",
                review="RC3.2.4 workprint" if temporary else "RC3.2.4",
                baseline=REVIEW,parentSha256=PARENT_HASH,batchTwo=variant.upper(),
                batchTwoSource=source,iconScope=meta["iconScope"]+list(WEAPONS),
                artCount=meta["artCount"]+len(atlas),combatArtImages=meta["combatArtImages"]+len(atlas))
    identity={k:v for k,v in meta.items() if k!="files"}
    index=once(parent.read("index.html").decode(),
               '    <script src="./src/game.js"></script>',
               '    <script src="./src/rc324-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    assert count==1
    assets["index.html"]=index.encode()
    meta["files"].update({path:digest(data) for path,data in assets.items()})
    assets["round5-manifest.json"]=(json.dumps(meta,indent=2)+"\n").encode()
    return assets,identity


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--output",type=Path,default=ROOT/"packages")
    cli.add_argument("--workprint",type=Path)
    args=cli.parse_args()
    assert digest(PARENT.read_bytes())==PARENT_HASH
    records=[]
    with ZipFile(PARENT) as parent:
        for variant in ("a","b"):
            changes,identity=files(parent,variant,bool(args.workprint))
            names=sorted(set(parent.namelist())|set(changes))
            def entry(name):
                return changes[name] if name in changes else parent.read(name)
            if args.workprint:
                for name in names:
                    target=args.workprint/variant/name
                    target.parent.mkdir(parents=True,exist_ok=True)
                    target.write_bytes(entry(name))
                continue
            args.output.mkdir(parents=True,exist_ok=True)
            target=args.output/f"lostship-v070-rc3.2.4-{variant}.zip"
            if not args.verify:
                with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as bundle:
                    for name in names:
                        info=ZipInfo(name,(2026,12,4,0,0,0))
                        info.create_system=3
                        info.external_attr=0o100644<<16
                        bundle.writestr(info,entry(name),compress_type=ZIP_DEFLATED,compresslevel=9)
            with ZipFile(target) as bundle:
                assert bundle.testzip() is None and bundle.namelist()==names
                for name in names:
                    assert bundle.read(name)==entry(name),name
                expanded=sum(info.file_size for info in bundle.infolist())
                assert expanded<20_000_000
            changed=sorted(name for name in changes if name in parent.namelist() and changes[name]!=parent.read(name))
            records.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                "uncompressedBytes":expanded,"changedParentEntries":changed,
                "unchangedParentEntries":len(parent.namelist())-len(changed),"build":identity})
    if args.workprint:
        return
    index=args.output/"identity.json"
    sums=args.output/"SHA256SUMS"
    checksum="".join(f"{item['sha256']}  {item['file']}\n" for item in records)
    if args.verify:
        assert records==json.loads(index.read_text()) and checksum==sums.read_text()
    else:
        index.write_text(json.dumps(records,indent=2)+"\n")
        sums.write_text(checksum)
    print(checksum,end="")


if __name__=="__main__":
    main()
