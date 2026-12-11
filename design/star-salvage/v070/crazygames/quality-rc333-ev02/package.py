"""Freeze the EV02 A/B builds on the signed EV01 and basic weapon archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc332-ev01/packages/lostship-v070-rc3.3.2.zip"
PARENT_SHA = "0162196d7046be568943d2bdcaa2b0687c076a4d2009fa88a052b7046ed332e8"
BASELINE = "db0047e825a05b0a96c5a9b1a5e3666b841ff6ba"
VARIANTS = {"a":"crescent","b":"plated"}
PREVIEW = "assets/rc3/preview/hunterswarm.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/game.js","src/art-catalog.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def swap(source, before, after):
    assert source.count(before)==1, before
    return source.replace(before,after)


def game(source):
    before='    g.shots.push(shot);\n    if (kind === "missile"'
    source=swap(source,before,before.replace('    if (kind','''    if (kind === "drone" && window.SurvivorEV02.equipped(g))
      window.SurvivorEV02.launch(g,shot,target,droneNodes());
    if (kind'''))
    before='      if (shot.kind === "missile" && window.SurvivorRC324.drawMissile'
    source=swap(source,before,"""      if (window.SurvivorEV02.isShot(shot)) {
        window.SurvivorEV02.bolt(ctx,point,heading,shot);
        continue;
      }
"""+before)
    before='    window.SurvivorEV01.hits(ctx,g,toScreen);'
    source=swap(source,before,before+'\n    window.SurvivorEV02.hits(ctx,g,toScreen);')
    before='        hurtEnemy(enemy, damage, mark, shot.source || shot.kind);'
    source=swap(source,before,"""        const preHitHull = enemy.hp;
"""+before+"""
        if (enemy.hp < preHitHull && window.SurvivorEV02.isShot(shot))
          window.SurvivorEV02.contact(g,shot,enemy);""")
    before='''      if (g.active.drone && !g.evolved.drone && !g.fused.thunderhive) {
        window.SurvivorRC321.drawDrone(ctx, g, point, node, index, reduceEscort);'''
    return swap(source,before,"""      if (window.SurvivorEV02.equipped(g)) {
        window.SurvivorEV02.escort(ctx,g,point,node,index,reduceEscort);
        continue;
      }
"""+before)


def make(parent, tag, workprint):
    art=ROOT/"art"/tag
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev02-visuals.js":(ROOT/"ev02-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    for size in (16,24,32,64,96,128):
        name=f"hunterswarm-{size}.png"
        changed[f"assets/rc32/{name}"]=(art/name).read_bytes()
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    changed["src/game.js"]=game(parent["src/game.js"].decode()).encode()
    if not workprint:
        video=(ROOT/"previews"/f"hunterswarm-{tag}.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.3.3-{tag}",review="RC3.3.3 EV02",baseline=BASELINE,
                    parentSha256=PARENT_SHA,ev02Visual=VARIANTS[tag],iconScope=[*manifest["iconScope"],"hunterswarm"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
               '    <script src="./src/ev02-visuals.js"></script>\n    <script src="./src/game.js"></script>')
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
        target=out/f"lostship-v070-rc3.3.3-{tag}.zip"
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
        signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(signed)==60 and all(parent[name]==actual[name] for name in signed)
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
