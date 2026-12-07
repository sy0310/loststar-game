"""Freeze the EV04 A/B builds on the signed EV03 archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc338-ev03/packages/lostship-v070-rc3.3.8.zip"
PARENT_SHA = "45f996e65772d00f9796ca073cae2a77922eddbc8940f7c28d8332a8c86059e6"
BASELINE = "5073e7b0e309db10f6050ad5068bc733ad5cafad"
VARIANTS = {"a":"spear","b":"armored"}
PREVIEW = "assets/rc3/preview/meteorbarrage.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/game.js","src/art-catalog.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def swap(source, before, after):
    assert source.count(before)==1, before
    return source.replace(before,after)


def game(source):
    launch = '    if (kind === "missile" && window.SurvivorRC324.baseMissile(g))'
    source = swap(source, launch, """    if (kind === "missile" && properties.evolvedAtLaunch === true)
      window.SurvivorEV04.launch(g, shot);
""" + launch)
    contact = '      window.SurvivorRC324.impact(g.bursts[visualImpact]);'
    source = swap(source, contact, contact + """
    if (source === "meteorbarrage")
      window.SurvivorEV04.contact(g.rings.at(-1), g.bursts.at(-1), radius);""")
    move = '      shot.y += shot.vy * dt;\n      if (\n        assaultCombat() &&\n        shot.kind === "missile"'
    source = swap(source, move, move.replace('      if (', '      window.SurvivorEV04.sample(g, shot);\n      if ('))
    paint = '      if (shot.kind === "missile" && window.SurvivorRC324.drawMissile(ctx,g,shot,point,heading)) continue;'
    source = swap(source, paint, paint + '\n      if (window.SurvivorEV04.missile(ctx,g,shot,point,heading,toScreen)) continue;')
    ring_paint = '      if (window.SurvivorRC324.isLocalShieldRing(effect)) continue;\n      const point = toScreen(effect.x, effect.y);'
    source = swap(source, ring_paint, ring_paint + '\n      if (window.SurvivorEV04.drawRing(ctx,effect,point)) continue;')
    impact = '      if (window.SurvivorRC324.drawImpact(ctx,effect,point)) continue;'
    source = swap(source, impact, impact + '\n      if (window.SurvivorEV04.drawImpact(ctx,effect,point)) continue;')
    ship = '    window.SurvivorRC321.drawCombatLayers(ctx, g, toScreen, drawShip);'
    return swap(source, ship, ship + '\n    window.SurvivorEV04.flashes(ctx,g,toScreen);')


def make(parent, tag, workprint):
    art=ROOT/"art"/tag
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev04-visuals.js":(ROOT/"ev04-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    for size in (16,24,32,64,96,128):
        name=f"meteorbarrage-{size}.png"
        if not workprint or (art/name).exists():
            changed[f"assets/rc32/{name}"]=(art/name).read_bytes()
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    changed["src/game.js"]=game(parent["src/game.js"].decode()).encode()
    if not workprint:
        video=(ROOT/"previews"/f"meteorbarrage-{tag}.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.3.9-{tag}",review="RC3.3.9 EV04",baseline=BASELINE,
                    parentSha256=PARENT_SHA,ev04Visual=VARIANTS[tag],iconScope=[*manifest["iconScope"],"meteorbarrage"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
               '    <script src="./src/ev04-visuals.js"></script>\n    <script src="./src/game.js"></script>')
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
        target=out/f"lostship-v070-rc3.3.9-{tag}.zip"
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
        assert all(actual[name]==data for name,data in parent.items()
                   if "ev01_" in name or "ev02_" in name or "ev01-visuals" in name
                   or "ev02-visuals" in name or "piercebeam" in name or "hunterswarm" in name
                   or "ev03_" in name or "ev03-visuals" in name or "chainstorm" in name)
        added=actual.keys()-parent.keys()
        assert added=={"src/ev04-visuals.js"} | {f"assets/ev04/ev04_{layer}@2x.png" for layer in ("body","plume","launch","impact")} | {
            f"assets/rc32/meteorbarrage-{size}.png" for size in (16,24,32,64,96,128)
        }
        assert not parent.keys()-actual.keys()
        signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(signed)==72 and all(parent[name]==actual[name] for name in signed)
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
