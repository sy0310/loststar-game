"""Build the EV01-only revision from the signed RC3.3.1 A archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc331-ev01/packages/lostship-v070-rc3.3.1-a.zip"
PARENT_SHA="b973059c4fffae7a0a019f7c9194fd4c0fbfe2a00b554d82e12b2ff7162237b7"
BASELINE="4d8c86b2a3006dd2a0f7bcb43530dcc6cac59368"
VERSION="0.7.0-rc3.3.2"
PREVIEW="assets/rc3/preview/piercebeam.mp4"
ADDED="assets/ev01/ev01_breech@2x.png"
PERMITTED={"index.html","round5-manifest.json","src/game.js","src/art-catalog.js","src/ev01-visuals.js",
           "assets/ev01/ev01_turret@2x.png","assets/ev01/ev01_contact@2x.png",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def make(parent, workprint):
    art=ROOT/"art"
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev01-visuals.js":(ROOT/"ev01-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    source=parent["src/game.js"].decode()
    player='    art.draw(ctx, "player", position.x, position.y, { angle: g.facing, alpha });'
    assert source.count(player)==1
    lower='''    if (window.SurvivorEV01.equipped(g))
      window.SurvivorEV01.breech(ctx,g,position,alpha,cooldown("cannon",assaultCombat()?B.assault.railInterval:.34));
'''
    changed["src/game.js"]=source.replace(player,lower+player).encode()
    if not workprint:
        video=(ROOT/"previews/piercebeam.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    assert manifest["ev01Visual"]=="long-rails"
    manifest.update(version=VERSION,review="RC3.3.2 EV01",baseline=BASELINE,parentSha256=PARENT_SHA,
                    artCount=manifest["artCount"]+1,combatArtImages=manifest["combatArtImages"]+1)
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",parent["index.html"].decode())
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
    payload,identity=make(parent,args.workprint)
    if args.workprint:
        for name,data in payload.items():
            destination=args.workprint/name
            destination.parent.mkdir(parents=True,exist_ok=True)
            destination.write_bytes(data)
        return
    out=ROOT/"packages"
    target=out/"lostship-v070-rc3.3.2.zip"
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
    assert actual.keys()-parent.keys()=={ADDED}
    signed=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
    assert len(signed)==60 and all(parent[name]==actual[name] for name in signed)
    size=sum(map(len,actual.values()))
    assert size<20_000_000
    result={"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
            "uncompressedBytes":size,"changedParentEntries":sorted(changed),"added":[ADDED],
            "lockedIcons":len(signed),"unchangedParentEntries":len(parent)-len(changed),"build":identity}
    sums=f"{result['sha256']}  {target.name}\n"
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(result,indent=2)+"\n")):
        path=out/name
        if args.verify:
            assert path.read_text()==value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
