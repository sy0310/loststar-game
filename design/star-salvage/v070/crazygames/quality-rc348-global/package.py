"""Compose and verify the RC3.4.8 visual candidate from the immutable signed build."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc346-fu04/packages/lostship-v070-rc3.4.6-b.zip"
PARENT_SHA = "7e2832d0df44b537e6741ac89714118044d53f4b17373a8e6970128785db14b7"
VERSION = "0.7.0-rc3.4.8"
SIGNED = "543e90060ad02d201538eb0bf2832741860a5b9a"
NEW = {"src/rc348.css", "src/rc348-visuals.js"}
PREVIEWS = {name:f"assets/r3-preview/{name}-fusion.mp4" for name in ("blastwheel","eventhorizon")}
ICONS = {f"assets/rc32/eventhorizon-{size}.png" for size in (16,24,32)}
ATLASES = {f"assets/fu03/fu03_{name}@2x.png" for name in ("node","bolt")}
CHANGED = {"index.html","round5-manifest.json","src/game.js","src/rc3-ui.js","src/fu02-visuals.js",
           "src/fu03-visuals.js","src/art-catalog.js",*ICONS,*ATLASES,*PREVIEWS.values()}
DRAW_HOOKS = (
    ("    window.SurvivorFU03.fields(ctx,g,toScreen);\n    drawHazards();",
     "    window.SurvivorFU03.fields(ctx,g,toScreen);"),
    ("    for (const shot of g.enemyShots) {\n      const point = toScreen(shot.x, shot.y);",
     "    drawHazards();\n    for (const shot of g.enemyShots) {\n      const point = toScreen(shot.x, shot.y);"),
    ("    window.SurvivorFU01.drawContacts(ctx,g,toScreen);\n    for (const effect of g.bursts) {",
     "    window.SurvivorFU01.drawContacts(ctx,g,toScreen);\n"
     "    const blastLayers = window.SurvivorFU02.impactLayers(g.bursts);\n"
     "    for (const effect of g.bursts) {"),
    ("window.SurvivorFU02.drawImpact(ctx,effect,point)", "window.SurvivorFU02.drawImpact(ctx,effect,point,blastLayers.get(effect))"),
)


def digest(data):
    return sha256(data).hexdigest()


def swap(source, needle, replacement):
    if source.count(needle) != 1:
        raise ValueError("Unexpected source for hook "+needle)
    return source.replace(needle,replacement,1)


def members(path):
    with ZipFile(path) as archive:
        entries = {name:archive.read(name) for name in archive.namelist()}
        if len(entries)!=len(archive.namelist()) or any(name.startswith("/") or ".." in Path(name).parts for name in entries):
            raise ValueError("Invalid ZIP members")
        return entries


def protected_parent(bootstrap=False):
    if digest(PARENT.read_bytes())!=PARENT_SHA:
        raise ValueError("Signed parent SHA mismatch")
    files=members(PARENT)
    registry=ROOT/"asset-registry.json"
    if not registry.exists() and not bootstrap:
        raise ValueError("Signed registry is missing")
    if registry.exists():
        protect=json.loads(registry.read_text())
        if (protect["parentSHA256"]!=PARENT_SHA or
            protect["parentFiles"]!={k:digest(v) for k,v in files.items()} or
            set(protect["allowlist"]["replaced"])!=CHANGED or
            set(protect["allowlist"]["added"])!=NEW):
            raise ValueError("Signed path registry or allowlist mismatch")
    return files


def game_source(parent):
    source=parent.decode()
    start=source.index("    for (const text of g.texts) {\n      const point = toScreen")
    end=source.index("    if (QA && g?.qaLabel)",start)
    hooks=(*DRAW_HOOKS,(source[start:end],"    window.SurvivorRC348.drawNumbers(ctx,g,toScreen,VW,VH);\n"))
    for before,after in hooks:
        source=swap(source,before,after)
    original=source
    for before,after in reversed(hooks):
        original=swap(original,after,before)
    if original.encode()!=parent:
        raise ValueError("Changes escaped draw-only source")
    return source.encode()


def assemble(parent, draft=False):
    entries={}
    for name in ("rc348.css","rc348-visuals.js","fu02-visuals.js","fu03-visuals.js"):
        entries["src/"+name]=(ROOT/name).read_bytes()
    for path in ICONS | ATLASES:
        entries[path]=(ROOT/"art"/Path(path).name).read_bytes()
    if not draft:
        for id_, path in PREVIEWS.items():
            data=(ROOT/"previews"/(id_+".mp4")).read_bytes()
            if data[4:8]!=b"ftyp":
                raise ValueError("Bad MP4 for "+id_)
            entries[path]=data
    entries["src/game.js"]=game_source(parent["src/game.js"])
    entries["src/rc3-ui.js"]=swap(parent["src/rc3-ui.js"].decode(),
                                  "rc32File(img.dataset.rc32Id,16)","rc32File(img.dataset.rc32Id,24)").encode()
    atlas=json.loads((ROOT/"art/catalog.json").read_text())
    for part in atlas.values():
        if part["sha256"]!=digest(entries[part["src"][2:]]):
            raise ValueError("Atlas metadata hash mismatch")
    entries["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog,"+json.dumps(atlas,separators=(",",":"))+");\n").encode()
    manifest=json.loads(parent["round5-manifest.json"])
    manifest.update(version=VERSION, review="RC3.4.8 global candidate",baseline=SIGNED,parentSha256=PARENT_SHA)
    index=swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
               '    <script src="./src/rc348-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index=swap(index,"</head>",'<link rel="stylesheet" href="./src/rc348.css"></head>')
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    if count!=1:
        raise ValueError("Ambiguous version metadata")
    entries["index.html"]=index.encode()
    manifest["files"].update({name:digest(data) for name,data in entries.items()})
    entries["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**entries}


def validate(parent, files, draft=False):
    allowed=CHANGED-set(PREVIEWS.values()) if draft else CHANGED
    if set(files)-set(parent)!=NEW or set(parent)-set(files):
        raise ValueError("Added/deleted ZIP members differ from allowlist")
    if {k for k in parent if files[k]!=parent[k]}!=allowed:
        raise ValueError("Replacements differ from approved candidate scope")
    for name, expected in assemble(parent,draft).items():
        if files[name]!=expected:
            raise ValueError("Unexpected ZIP content "+name)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output",type=Path)
    mode=cli.add_mutually_exclusive_group()
    mode.add_argument("--check",action="store_true")
    mode.add_argument("--stage",action="store_true",help="Extract staging build for real preview capture")
    args=cli.parse_args()
    parent=protected_parent()
    if args.check:
        validate(parent,members(args.output))
    else:
        files=assemble(parent,args.stage)
        validate(parent,files,args.stage)
        if args.stage:
            for name,data in files.items():
                target=args.output/name
                target.parent.mkdir(exist_ok=True,parents=True)
                target.write_bytes(data)
            return
        args.output.parent.mkdir(exist_ok=True,parents=True)
        with ZipFile(args.output,"w",compression=ZIP_DEFLATED,compresslevel=6) as archive:
            for name, data in sorted(files.items()):
                member=ZipInfo(name,date_time=(2026,12,8,0,0,0))
                member.external_attr=0o100644<<16
                archive.writestr(member,data,compress_type=ZIP_DEFLATED,compresslevel=6)
        validate(parent,members(args.output))
    print(digest(args.output.read_bytes()),args.output.name)


if __name__=="__main__":
    main()
