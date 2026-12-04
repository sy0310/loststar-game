"""Apply only the three B-item refinements to the immutable RC3.2.1 release archive."""
import argparse
from hashlib import sha256
from pathlib import Path
import json
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE=Path(__file__).resolve().parent
PARENT=HERE.parent/"quality-rc321-combat-weapons/packages/lostship-v070-rc3.2.1-bba.zip"
PARENT_SHA="3a260ff3cf76d753f9917137c7b95a91fccc25101008c4db14de96c90a8a04a2"
BASE="49755d6fb9c051af37333c2113af1b613ed44924"
FILE="lostship-v070-rc3.2.2-bba.zip"
PREVIEW="assets/rc3/preview/starter-arc.mp4"


def digest(value):
    return sha256(value).hexdigest()


def once(text,needle,replacement):
    if text.count(needle)!=1:
        raise ValueError(f"Expected exactly one RC3.2.1 anchor: {needle[:120]}")
    return text.replace(needle,replacement)


def patch(parent,workprint):
    updates={}
    catalog_bytes=(HERE/"art/catalog.json").read_bytes()
    catalog=json.loads(catalog_bytes)
    for entry in catalog.values():
        name=entry["src"][2:]
        asset=(HERE/"art/runtime"/Path(name).name).read_bytes()
        assert digest(asset)==entry["sha256"]
        updates[name]=asset
    archive_js=parent.read("src/rc3-ui.js").decode()
    archive_js=once(archive_js,"      recipe(id,data)+(advanced ? attackPreview(id,kind,data) : '');",
                    """      recipe(id,data)+(advanced ? attackPreview(id,kind,data) :
        rc32Weapons.has(id) && kind==="active" ? starterPreview(id,data,true) : '');""")
    updates["src/rc3-ui.js"]=once(archive_js,
        '''  function starterPreview(id,data) {
    return '<details class="rc3-preview"><summary>'+bilingual("实际起始攻击","Starter attack")+''',
        '''  function starterPreview(id,data,inArchive=false) {
    const title=inArchive ? bilingual("实战外观与攻击","In-combat look and attack") :
      bilingual("实际起始攻击","Starter attack");
    return '<details class="rc3-preview"><summary>'+title+''').encode()
    visual=parent.read("src/rc321-visuals.js").decode()
    updates["src/rc321-visuals.js"]=once(visual,
        '    art().draw(ctx,"rc321_arc",mount.base.x,mount.base.y,{angle:mount.angle+PI/2,alpha,frame:phase});',
        '''    const saddle=screenOffset(point,-12,4,game.facing);
    const sprites=art();
    sprites.draw(ctx,"rc322_arc_saddle",saddle.x,saddle.y,{angle:game.facing,alpha});
    sprites.draw(ctx,"rc321_arc",mount.base.x,mount.base.y,{angle:mount.angle+PI/2,alpha,frame:phase});''').encode()
    art=parent.read("src/art-catalog.js")
    updates["src/art-catalog.js"]=art+b"\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(catalog,separators=(",",":")).encode()+b");\n"
    if not workprint:
        updates[PREVIEW]=(HERE/"art/starter-arc.mp4").read_bytes()
        assert updates[PREVIEW][4:8]==b"ftyp"
    meta=json.loads(parent.read("round5-manifest.json"))
    input_hash=digest(Path(__file__).read_bytes()+catalog_bytes+updates.get(PREVIEW,b""))
    meta.update(version="0.7.0-rc3.2.2",review="RC3.2.2",baseline=BASE,parentSha256=PARENT_SHA,
                polishSource=input_hash,artCount=meta["artCount"]+1,
                combatArtImages=meta["combatArtImages"]+1)
    if workprint:
        meta["review"]="RC3.2.2 workprint"
    identity={k:v for k,v in meta.items() if k!="files"}
    index,n=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent.read("index.html").decode())
    assert n==1
    updates["index.html"]=index.encode()
    meta["files"].update({name:digest(data) for name,data in updates.items()})
    updates["round5-manifest.json"]=(json.dumps(meta,indent=2)+"\n").encode()
    return updates,identity


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--output",type=Path,default=HERE/"packages")
    parser.add_argument("--workprint",type=Path,help="Expand temporary game tree for recording the replacement W03 preview.")
    args=parser.parse_args()
    assert digest(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as parent:
        changes,identity=patch(parent,bool(args.workprint))
        names=sorted(set(parent.namelist())|set(changes))
        def contents(name):
            return changes[name] if name in changes else parent.read(name)
        if args.workprint:
            for name in names:
                path=args.workprint/name
                path.parent.mkdir(parents=True,exist_ok=True)
                path.write_bytes(contents(name))
            return
        args.output.mkdir(exist_ok=True,parents=True)
        target=args.output/FILE
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as output:
                for name in names:
                    entry=ZipInfo(name,(2026,12,4,0,0,0))
                    entry.create_system=3
                    entry.external_attr=0o100644<<16
                    output.writestr(entry,contents(name),compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as bundle:
            assert bundle.testzip() is None and bundle.namelist()==names
            for name in names:
                assert bundle.read(name)==contents(name),name
            # The approved icons and all simulation bytes are mandatory invariants.
            for name in ["src/game.js",*(name for name in names if name.startswith("assets/rc32/"))]:
                assert bundle.read(name)==parent.read(name),name
            expanded=sum(info.file_size for info in bundle.infolist())
            assert expanded<20_000_000
        updated=sorted(name for name in changes if name in parent.namelist() and changes[name]!=parent.read(name))
        record={"file":FILE,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                "uncompressedBytes":expanded,"unchangedParentEntries":len(parent.namelist())-len(updated),
                "changedParentEntries":updated,"build":identity}
    sums=args.output/"SHA256SUMS"
    report=args.output/"identity.json"
    checksum=f"{record['sha256']}  {FILE}\n"
    if args.verify:
        assert sums.read_text()==checksum and json.loads(report.read_text())==record
    else:
        sums.write_text(checksum)
        report.write_text(json.dumps(record,indent=2)+"\n")
    print(checksum,end="")


if __name__=="__main__":
    main()
