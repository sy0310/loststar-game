"""Freeze the EV01 A/B review builds without altering the signed parent archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc333-gravity/packages/lostship-v070-rc3.2.13-a.zip"
PARENT_SHA = "1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc"
BASELINE = "d6d3a909d4559c069fe43a29546a6d0d86b4ad6c"
VARIANTS = {"a":"long-rails","b":"segmented"}
PREVIEW = "assets/rc3/preview/piercebeam.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/game.js","src/art-catalog.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def swap(source, before, after):
    assert source.count(before)==1, before
    return source.replace(before,after)


def game(source):
    old = '    r3Impact(enemy, source, actual);'
    source = swap(source,old,'''    if (source === "piercebeam" && actual > 0) window.SurvivorEV01.hit(g, enemy);
    else r3Impact(enemy, source, actual);''')
    old = '''    else if (g.active.cannon || g.evolved.cannon || bastion) window.SurvivorArt.draw('''
    source = swap(source,old,'''    else if (window.SurvivorEV01.equipped(g))
      window.SurvivorEV01.turret(ctx,g,position,alpha,cooldown("cannon",assaultCombat()?B.assault.railInterval:.34));
'''+old)
    old = '''      const bastion = showcaseCombat() && beam.source === "ionbastion";'''
    source = swap(source,old,'''      if (beam.source === "piercebeam") {
        window.SurvivorEV01.beam(ctx,beam,start,end);
        continue;
      }
'''+old)
    old = '''    window.SurvivorRC327.prismHits(ctx,g,toScreen);
    for (const effect of g.bursts) {'''
    source = swap(source,old,old.replace("    for",'''    window.SurvivorEV01.hits(ctx,g,toScreen);
    for''')+'''
      if (window.SurvivorEV01.oldMuzzleHidden(effect)) continue;''')
    old = '''    if (window.SurvivorArt.catalog.rail_muzzle)
      burst(
        g.p.x + Math.cos(heading) * 14,
        g.p.y + Math.sin(heading) * 14,
        "rail_muzzle",
        1.1,
        heading + Math.PI / 2,
      );'''
    return swap(source,old,old.replace("rail_muzzle)","rail_muzzle) {")+'''
      if (source === "piercebeam") window.SurvivorEV01.hideOldMuzzle(g.bursts[g.bursts.length-1]);
    }''')


def make(parent, tag, workprint):
    art=ROOT/"art"/tag
    catalog=json.loads((art/"catalog.json").read_text())
    changed={"src/ev01-visuals.js":(ROOT/"ev01-visuals.js").read_bytes()}
    for row in catalog.values():
        path=row["src"][2:]
        data=(art/Path(path).name).read_bytes()
        assert digest(data)==row["sha256"]
        changed[path]=data
    for size in (16,24,32,64,96,128):
        name=f"piercebeam-{size}.png"
        changed[f"assets/rc32/{name}"]=(art/name).read_bytes()
    changed["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":"))+");\n").encode()
    changed["src/game.js"]=game(parent["src/game.js"].decode()).encode()
    if not workprint:
        video=(ROOT/"previews"/f"piercebeam-{tag}.mp4").read_bytes()
        assert video[4:8]==b"ftyp"
        changed[PREVIEW]=video
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=f"0.7.0-rc3.3.1-{tag}",review="RC3.3.1 EV01",baseline=BASELINE,
                    parentSha256=PARENT_SHA,ev01Visual=VARIANTS[tag],iconScope=[*manifest["iconScope"],"piercebeam"],
                    artCount=manifest["artCount"]+len(catalog),combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index=swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
               '    <script src="./src/ev01-visuals.js"></script>\n    <script src="./src/game.js"></script>')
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
        target=out/f"lostship-v070-rc3.3.1-{tag}.zip"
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
        assert len(signed)==54 and all(parent[name]==actual[name] for name in signed)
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
