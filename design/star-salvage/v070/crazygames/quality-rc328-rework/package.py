"""Build RC3.2.8; pin the fully signed RC3.2.6 B and the reviewed RC3.2.7 A."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
BASE=ROOT.parent/"quality-rc327-weapons/packages/lostship-v070-rc3.2.7-a.zip"
SIGN=ROOT.parent/"quality-rc326-blade-motion/packages/lostship-v070-rc3.2.6-b.zip"
BASE_HASH="391918e716ad446ce13f06adc1ee09962b054f9345d7f610809ad1e1e4acf5f0"
SIGN_HASH="015ac6a85b2be28bcf62e794f337d2f2af9edde1ac04146f3052e21b1cc9f076"
REVIEW="5f5cf722b7de3822e4ade2a7e1604ecd678da957"
NAME="lostship-v070-rc3.2.8.zip"
OLD_IDS=("cannon","drone","arc","missile","blade","shield")
NEW_IDS=("prism","gravity","repairpod")
GRIDS=(16,24,32,64,96,128)
PREVIEWS={f"assets/rc3/preview/starter-{name}.mp4" for name in NEW_IDS}
PERMITTED={"index.html","round5-manifest.json","src/game.js","src/art-catalog.js"}|PREVIEWS


def digest(data):
    return sha256(data).hexdigest()


def contents(path, expected):
    assert digest(path.read_bytes())==expected, path
    with ZipFile(path) as bundle:
        return {name:bundle.read(name) for name in bundle.namelist()}


def once(source, old, new):
    if source.count(old)!=1:
        raise ValueError(f"Unexpected RC3.2.7 anchor: {old[:100]!r}")
    return source.replace(old,new)


def game_js(source):
    source=once(source,'      bounces: evolved ? 4 : Math.ceil((g.passive.refraction || 0) / 2),\n    });',
        '''      bounces: evolved ? 4 : Math.ceil((g.passive.refraction || 0) / 2),
    });
    if (source === "prism") window.SurvivorRC328.launched(g,g.shots[g.shots.length-1],heading);''')
    source=once(source,"window.SurvivorRC327.crystal(ctx,point,heading,g.time);",
        "window.SurvivorRC328.crystal(ctx,g,shot,point,heading,toScreen);")
    source=once(source,"    drawHazards();\n    for (const enemy of g.enemy)",
        "    window.SurvivorRC328.baseGravityFields(ctx,g,toScreen);\n    drawHazards();\n    for (const enemy of g.enemy)")
    return once(source,"      if (!well.evolved && !well.fused) {\n        window.SurvivorRC327.gravity(ctx,point,well);\n        continue;\n      }",
        "      if (!well.evolved && !well.fused) continue;")


def create(parent, workprint):
    overrides={"src/rc328-visuals.js":(ROOT/"rework-visuals.js").read_bytes()}
    sheet=ROOT/"art/sheets"
    catalog=json.loads((sheet/"catalog.json").read_text())
    for row in catalog.values():
        filename=row["src"][2:]
        data=(sheet/Path(filename).name).read_bytes()
        assert digest(data)==row["sha256"]
        overrides[filename]=data
    overrides["src/art-catalog.js"]=parent["src/art-catalog.js"]+b"\nObject.assign(window.SurvivorArtCatalog, "+(
        json.dumps(catalog,separators=(",",":"))+");\n").encode()
    overrides["src/game.js"]=game_js(parent["src/game.js"].decode()).encode()
    if not workprint:
        for key in PREVIEWS:
            data=(ROOT/"previews"/Path(key).name).read_bytes()
            assert data[4:8]==b"ftyp"
            overrides[key]=data
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version="0.7.0-rc3.2.8",review="RC3.2.8 workprint" if workprint else "RC3.2.8",
        baseline=REVIEW,parentSha256=BASE_HASH,approvedSixSha256=SIGN_HASH,
        artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=once(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
        '    <script src="./src/rc328-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    assert count==1
    overrides["index.html"]=index.encode()
    manifest["files"].update({key:digest(data) for key,data in overrides.items()})
    overrides["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**overrides}, identity


def lock(parent, prior, actual):
    for name in OLD_IDS+NEW_IDS:
        source=prior if name in OLD_IDS else parent
        for grid in GRIDS:
            key=f"assets/rc32/{name}-{grid}.png"
            assert actual[key]==source[key], key
        if name in OLD_IDS:
            key=f"assets/rc3/preview/starter-{name}.mp4"
            assert actual[key]==source[key],key
    for key,data in prior.items():
        if key.startswith(("assets/rc321/","assets/rc324/","assets/rc325/")) or key in {
          "src/rc321-visuals.js","src/rc324-visuals.js","src/rc325-visuals.js","src/rc326-blade-motion.js"}:
            assert actual[key]==data,key
    for key in ("assets/rc327/prism@2x.png","assets/rc327/crystal@2x.png"):
        assert actual[key]==parent[key],key
    changes={key for key,data in parent.items() if actual[key]!=data}
    assert changes==PERMITTED,changes
    return sorted(changes)


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--workprint",type=Path)
    args=cli.parse_args()
    parent=contents(BASE,BASE_HASH)
    expected,identity=create(parent,bool(args.workprint))
    if args.workprint:
        for name,data in expected.items():
            target=args.workprint/name
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(data)
        return
    folder=ROOT/"packages"
    folder.mkdir(exist_ok=True)
    archive=folder/NAME
    if not args.verify:
        with ZipFile(archive,"x",ZIP_DEFLATED,compresslevel=9) as bundle:
            for name,data in sorted(expected.items()):
                info=ZipInfo(name,(2026,12,5,0,0,0))
                info.create_system=3
                info.external_attr=0o100644<<16
                bundle.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None
        actual={name:bundle.read(name) for name in bundle.namelist()}
        assert len(bundle.namelist())==len(actual)
    assert actual==expected
    changed=lock(parent,contents(SIGN,SIGN_HASH),actual)
    expanded=sum(map(len,actual.values()))
    assert expanded<20_000_000
    record={"file":NAME,"sha256":digest(archive.read_bytes()),"bytes":archive.stat().st_size,"uncompressedBytes":expanded,
            "unchangedParentEntries":len(parent)-len(changed),"changedParentEntries":changed,"build":identity}
    sums=f"{record['sha256']}  {NAME}\n"
    for filename,value in (("identity.json",json.dumps(record,indent=2)+"\n"),("SHA256SUMS",sums)):
        target=folder/filename
        if args.verify:
            assert target.read_text()==value
        else:
            target.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
