"""Create both RC3.2.7 visual packages from the approved RC3.2.6 B ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc326-blade-motion/packages/lostship-v070-rc3.2.6-b.zip"
BASE = "015ac6a85b2be28bcf62e794f337d2f2af9edde1ac04146f3052e21b1cc9f076"
REVIEW = "3f77cf2b01a8e2a54ecc92bcebfe84cb0c2206b8"
WEAPONS = ("prism","gravity","repairpod")
GRIDS = (16,24,32,64,96,128)
CORE = {"index.html","round5-manifest.json","src/art-catalog.js","src/game.js"}


def digest(data):
    return sha256(data).hexdigest()


def once(original, literal, new):
    if original.count(literal)!=1:
        raise ValueError(f"Unexpected RC3.2.6 anchor: {literal[:140]}")
    return original.replace(literal,new)


def patch_game(source):
    source=once(source,"    r3Impact(enemy, source, actual);",
        """    r3Impact(enemy, source, actual);
    if (source === "prism" && actual > 0) window.SurvivorRC327.onPrismHit(g,enemy);""")
    source=once(source,"      g.p.hp += restored;\n      g.metrics.repaired = (g.metrics.repaired || 0) + restored;\n      if (r5Balance())",
        """      g.p.hp += restored;
      g.metrics.repaired = (g.metrics.repaired || 0) + restored;
      if (restored > 0) window.SurvivorRC327.onRepair(g);
      if (r5Balance())""")
    start="      if (g.active.repairpod) {\n        const pod ="
    end="      ctx.restore();\n    }\n    const bastion ="
    old=source[source.index(start):source.index(end,source.index(start))]
    source=once(source,old,"      if (g.active.repairpod) window.SurvivorRC327.repair(ctx,g);\n")
    source=once(source,'      if (shot.kind === "crystal") {\n        if (showcaseCombat()',
        '''      if (shot.kind === "crystal") {
        if (shot.source === "prism") {
          window.SurvivorRC327.crystal(ctx,point,heading,g.time);
          continue;
        }
        if (showcaseCombat()''')
    source=once(source,"        progress = 1 - well.t / well.max;\n      ctx.save();",
        """        progress = 1 - well.t / well.max;
      if (!well.evolved && !well.fused) {
        window.SurvivorRC327.gravity(ctx,point,well);
        continue;
      }
      ctx.save();""")
    source=once(source,"    r3DrawImpacts();","    r3DrawImpacts();\n    window.SurvivorRC327.prismHits(ctx,g,toScreen);")
    source=once(source,'        art.draw(ctx, g.fused.eventhorizon ? "fused_prism" : "prism_crystal", point.x, point.y, {',
        '''        if (window.SurvivorRC327.basePrism(g)) {
          window.SurvivorRC327.node(ctx,point,node.heading,energized);
          continue;
        }
        art.draw(ctx, g.fused.eventhorizon ? "fused_prism" : "prism_crystal", point.x, point.y, {''')
    return source


def changes(parent, tag, workprint):
    result = {}
    icon_map = json.loads(parent["assets/rc324/icon-map.json"])
    manifest_path = ROOT/"art-manifest.json"
    icons = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    if not workprint:
        assert len(icons) == 36
    for weapon in WEAPONS:
        for size in GRIDS:
            entry = icons.get(f"{weapon}/{tag}/{size}")
            if entry is None and workprint:
                continue
            path = f"assets/rc32/{weapon}-{size}.png"
            data = (ROOT/f"review/art/{weapon}/{tag}/{size}.png").read_bytes()
            assert digest(data)==entry["sha256"]
            result[path]=data
            icon_map[f"{weapon}/{size}"]={"variant":tag.upper(),"file":path,"sha256":digest(data)}
        if not workprint:
            preview = f"starter-{weapon}.mp4"
            data=(ROOT/"art/previews"/tag/preview).read_bytes()
            assert data[4:8]==b"ftyp"
            result[f"assets/rc3/preview/{preview}"]=data
    result["assets/rc327/icon-map.json"]=(json.dumps(icon_map,indent=2)+"\n").encode()
    source_dir=ROOT/"art/sheets"/tag
    catalog=json.loads((source_dir/"catalog.json").read_text())
    for spec in catalog.values():
        path=spec["src"][2:]
        data=(source_dir/Path(path).name).read_bytes()
        assert digest(data)==spec["sha256"]
        result[path]=data
    result["src/art-catalog.js"]=parent["src/art-catalog.js"]+b"\nObject.assign(window.SurvivorArtCatalog, "+(
        json.dumps(catalog,separators=(",",":"))+");\n").encode()
    result["src/game.js"]=patch_game(parent["src/game.js"].decode()).encode()
    result["src/rc327-visuals.js"]=(ROOT/"batch-visuals.js").read_bytes()
    meta=json.loads(parent["round5-manifest.json"])
    meta.update(version=f"0.7.0-rc3.2.7-{tag}",review="RC3.2.7 workprint" if workprint else "RC3.2.7",
                baseline=REVIEW,parentSha256=BASE,batchThree=tag.upper(),
                artCount=meta["artCount"]+len(catalog),combatArtImages=meta["combatArtImages"]+len(catalog),
                iconScope=meta["iconScope"]+(list(WEAPONS) if icons else []))
    identity={key:value for key,value in meta.items() if key!="files"}
    idx=once(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
        '    <script src="./src/rc327-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    idx,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",idx)
    assert count==1
    result["index.html"]=idx.encode()
    meta["files"].update({name:digest(data) for name,data in result.items()})
    result["round5-manifest.json"]=(json.dumps(meta,indent=2)+"\n").encode()
    return result,identity


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert digest(PARENT.read_bytes())==BASE
    with ZipFile(PARENT) as bundle:
        parent={name:bundle.read(name) for name in bundle.namelist()}
    records=[]
    for tag in ("a","b"):
        override,identity=changes(parent,tag,bool(args.workprint))
        payload={**parent,**override}
        if args.workprint:
            for name,data in payload.items():
                file=args.workprint/tag/name
                file.parent.mkdir(parents=True,exist_ok=True)
                file.write_bytes(data)
            continue
        destination=ROOT/"packages"
        destination.mkdir(exist_ok=True)
        path=destination/f"lostship-v070-rc3.2.7-{tag}.zip"
        if not args.verify:
            with ZipFile(path,"x",ZIP_DEFLATED,compresslevel=9) as output:
                for name,data in sorted(payload.items()):
                    info=ZipInfo(name,(2026,12,5,0,0,0))
                    info.create_system=3
                    info.external_attr=0o100644<<16
                    output.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(path) as output:
            assert output.testzip() is None
            actual={name:output.read(name) for name in output.namelist()}
        assert actual==payload
        changed={name for name,data in parent.items() if actual[name]!=data}
        assert changed<=CORE|{f"assets/rc3/preview/starter-{name}.mp4" for name in WEAPONS}
        assert len(payload)==len(set(payload))
        unpacked=sum(map(len,payload.values()))
        assert unpacked<20_000_000
        records.append({"file":path.name,"sha256":digest(path.read_bytes()),"bytes":path.stat().st_size,
            "uncompressedBytes":unpacked,"unchangedParentEntries":len(parent)-len(changed),
            "changedParentEntries":sorted(changed),"build":identity})
    if args.workprint:
        return
    sums="".join(f"{rec['sha256']}  {rec['file']}\n" for rec in records)
    for name,data in (("identity.json",json.dumps(records,indent=2)+"\n"),("SHA256SUMS",sums)):
        path=destination/name
        if args.verify:
            assert path.read_text()==data
        else:
            path.write_text(data)
    print(sums,end="")


if __name__=="__main__":
    main()
