"""Build the combined-view candidate over the exact approved RC3.2.2 archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE=Path(__file__).resolve().parent
PARENT=HERE.parent/"quality-rc322-combat-polish/packages/lostship-v070-rc3.2.2-bba.zip"
PARENT_HASH="7f22435b0c3fb6c439c50202bf66d3d50ac1128f73abedc50e8359e0c047f083"
REVIEW="823db635fd7ae832a04322b6526922e548c84592"
NAME="lostship-v070-rc3.2.3-bba.zip"


def hash_bytes(content):
    return sha256(content).hexdigest()


def once(source,needle,new):
    if source.count(needle)!=1:
        raise ValueError(f"Expected one RC3.2.2 anchor: {needle[:100]}")
    return source.replace(needle,new)


def patch(parent):
    changes={}
    game=parent.read("src/game.js").decode()
    changes["src/game.js"]=once(game,'''    drawShip();
    // Overlay only the tagged base discharge so its first segment remains visible across the hull.
    for (const arc of g.arcs) window.SurvivorRC321.drawArc(ctx, g, arc, toScreen);''',
        '''    window.SurvivorRC321.drawCombatLayers(ctx, g, toScreen, drawShip);''').encode()
    visual=parent.read("src/rc321-visuals.js").decode()
    visual=once(visual,"  function drawArc(ctx,game,bolt,project) {","  function drawArc(ctx,game,bolt,project,foregroundOrigins) {")
    visual=once(visual,'''    if (link.first) art().draw(ctx,"rc321_spark",start.x,start.y,{scale:.69,alpha,angle:bearing(start,end)+PI/2});''',
        '''    if (link.first) {
      const rotation=bearing(start,end)+PI/2;
      if (foregroundOrigins) foregroundOrigins.push([start,alpha,rotation]);
      else drawOrigin(ctx,start,alpha,rotation);
    }''')
    extension=(HERE/"combat-layers.js").read_text()
    changes["src/rc321-visuals.js"]=once(visual,"  root.SurvivorRC321={",
      extension+"\n  root.SurvivorRC321={drawCombatLayers,").encode()
    meta=json.loads(parent.read("round5-manifest.json"))
    meta.update(version="0.7.0-rc3.2.3",review="RC3.2.3",baseline=REVIEW,parentSha256=PARENT_HASH,
                compositionSource=hash_bytes(Path(__file__).read_bytes()+extension.encode()))
    identity={k:v for k,v in meta.items() if k!="files"}
    index,n=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent.read("index.html").decode())
    assert n==1
    changes["index.html"]=index.encode()
    meta["files"].update({name:hash_bytes(data) for name,data in changes.items()})
    changes["round5-manifest.json"]=(json.dumps(meta,indent=2)+"\n").encode()
    return changes,identity


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--output",type=Path,default=HERE/"packages")
    args=cli.parse_args()
    assert hash_bytes(PARENT.read_bytes())==PARENT_HASH
    args.output.mkdir(parents=True,exist_ok=True)
    target=args.output/NAME
    with ZipFile(PARENT) as parent:
        changes,identity=patch(parent)
        names=parent.namelist()
        assert set(changes)<=set(names)
        def output_bytes(name):
            return changes.get(name) if name in changes else parent.read(name)
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as out:
                for name in names:
                    entry=ZipInfo(name,(2026,12,4,0,0,0))
                    entry.create_system=3
                    entry.external_attr=0o100644<<16
                    out.writestr(entry,output_bytes(name),compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as out:
            assert out.testzip() is None and out.namelist()==names
            for name in names:
                assert out.read(name)==output_bytes(name),name
            expanded=sum(n.file_size for n in out.infolist())
            assert expanded<20_000_000
        changed=sorted(name for name in changes if changes[name]!=parent.read(name))
        info={"file":NAME,"sha256":hash_bytes(target.read_bytes()),"bytes":target.stat().st_size,
              "uncompressedBytes":expanded,"unchangedParentEntries":len(names)-len(changed),
              "changedParentEntries":changed,"build":identity}
    sums=f"{info['sha256']}  {NAME}\n"
    sumfile=args.output/"SHA256SUMS"
    index=args.output/"identity.json"
    if args.verify:
        assert sumfile.read_text()==sums and json.loads(index.read_text())==info
    else:
        sumfile.write_text(sums)
        index.write_text(json.dumps(info,indent=2)+"\n")
    print(sums,end="")


if __name__=="__main__":
    main()
