"""Freeze both FU04 candidates from the signed FU02 refinement."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
PARENT=ROOT.parent/"quality-rc345-fu03/packages/lostship-v070-rc3.4.5-b.zip"
PARENT_SHA="2efb98eca6446dfbc95e15545965cbb8967764b3a4654aab2fe65db078f94c4d"
BASELINE="ba1fc000c8c3836dec16cc5b17aeeffb396f1e0a"
DESIGNS={"a":"starplate-rail","b":"sanctum-bulwark"}
PREVIEW="assets/r3-preview/ionbastion-fusion.mp4"
SIZES=(16,24,32,64,96,128)
HOOKS=(
    ('      window.SurvivorEV06.recordBlock(g,g.rings.at(-1));',
     '      window.SurvivorEV06.recordBlock(g,g.rings.at(-1));\n'
     '      window.SurvivorFU04.block(g,g.rings.at(-1));'),
    ('          if (target) beamAttack(target, 170, "ionbastion");',
     '          if (target) beamAttack(target, 170, "ionbastion", true);'),
    ('        window.SurvivorEV06.recordReady(g);',
     '        window.SurvivorEV06.recordReady(g);\n        window.SurvivorFU04.recharged(g);'),
    ('  function beamAttack(target, damage, source = "piercebeam") {',
     '  function beamAttack(target, damage, source = "piercebeam", counter = false) {'),
    ('    if (g.beams.length > 6) g.beams.shift();\n    playSound("cannon", { evolved: true });',
     '    if (g.beams.length > 6) g.beams.shift();\n'
     '    if (source === "ionbastion") window.SurvivorFU04.fired(g,g.beams.at(-1),heading,counter);\n'
     '    playSound("cannon", { evolved: true });'),
    ('      if (source === "piercebeam") window.SurvivorEV01.hideOldMuzzle(g.bursts[g.bursts.length-1]);',
     '      if (source === "piercebeam") window.SurvivorEV01.hideOldMuzzle(g.bursts[g.bursts.length-1]);\n'
     '      if (source === "ionbastion") window.SurvivorFU04.hideMuzzle(g.bursts.at(-1));'),
    ('      if (enemy.hp > 0 && hitsEnemy(enemy, g.p.x, g.p.y, x, y, 5)) {\n        hurtEnemy(',
     '      if (enemy.hp > 0 && hitsEnemy(enemy, g.p.x, g.p.y, x, y, 5)) {\n'
     '        const hullBeforeRail = enemy.hp;\n        hurtEnemy('),
    ('          !!(g.active.drone || g.fused.thunderhive),\n          source,\n        );\n      }\n  }\n  function enemyFire',
     '          !!(g.active.drone || g.fused.thunderhive),\n          source,\n        );\n'
     '        if (source === "ionbastion" && enemy.hp<hullBeforeRail)\n'
     '          window.SurvivorFU04.hit(g,enemy,heading,counter);\n      }\n  }\n  function enemyFire'),
    ('    if (window.SurvivorEV01.equipped(g))\n      window.SurvivorEV01.breech',
     '    if (window.SurvivorFU04.equipped(g)) window.SurvivorFU04.barrel(ctx,g,position,alpha);\n'
     '    if (window.SurvivorEV01.equipped(g))\n      window.SurvivorEV01.breech'),
    ('    const bastion = showcaseCombat() && g.fused.ionbastion;\n    if (window.SurvivorRC321.arcEquipped(g))',
     '    if (window.SurvivorRC321.arcEquipped(g))'),
    ('    if (window.SurvivorEV06.equipped(g)) window.SurvivorEV06.draw(ctx,g,position,alpha);',
     '    if (window.SurvivorFU04.equipped(g)) window.SurvivorFU04.shield(ctx,g,position,alpha);\n'
     '    else if (window.SurvivorEV06.equipped(g)) window.SurvivorEV06.draw(ctx,g,position,alpha);'),
    ('      if (window.SurvivorEV06.drawReaction(ctx,effect,point)) continue;',
     '      if (window.SurvivorFU04.drawReaction(ctx,effect,point)) continue;\n'
     '      if (window.SurvivorEV06.drawReaction(ctx,effect,point)) continue;'),
    ('          window.SurvivorFU03.isBurst(effect)) continue;',
     '          window.SurvivorFU03.isBurst(effect) || window.SurvivorFU04.isMuzzle(effect)) continue;'),
    ('    window.SurvivorFU03.marks(ctx,g,toScreen);',
     '    window.SurvivorFU03.marks(ctx,g,toScreen);\n    window.SurvivorFU04.marks(ctx,g,toScreen);'),
    ('          hit.source === "eventhorizon") continue;',
     '          hit.source === "eventhorizon" || hit.source === "ionbastion") continue;'),
    ('local:window.SurvivorRC324.baseShield(g) || window.SurvivorEV06.equipped(g)',
     'local:window.SurvivorRC324.baseShield(g) || window.SurvivorEV06.equipped(g) || window.SurvivorFU04.equipped(g)'),
)


def digest(data):
    return sha256(data).hexdigest()


def swap(source,before,after):
    assert source.count(before)==1,before
    return source.replace(before,after,1)


def patched_game(parent):
    text=parent.decode()
    mount=text[text.index('    else if (g.active.cannon || g.evolved.cannon || bastion)'):
               text.index('    if (window.SurvivorEV06.equipped(g)) window.SurvivorEV06.draw')]
    assert 'bastion_mount' in mount
    ordinary='    else if (g.active.cannon || g.evolved.cannon) window.SurvivorArt.draw(\n      ctx,\n      g.active.cannon >= 3 || g.evolved.cannon ? "r2_rail_turret" : "cannon",\n      position.x,\n      position.y - 1,\n      {angle:g.aim + Math.PI / 2, scale:showcaseCombat() && g.evolved.cannon ? 1.05 : 0.55},\n    );\n'
    beam=text[text.index('      const bastion = showcaseCombat() && beam.source === "ionbastion";'):
              text.index('    for (const arc of g.arcs) {',text.index('      const bastion = showcaseCombat() && beam.source === "ionbastion";'))]
    cut=beam.index('      ctx.strokeStyle = bastion ? "#8c6846"')
    tail=beam[cut:].replace('bastion ? "#8c6846" : ','').replace('bastion ? "#f4c57a" : ','').replace('bastion ? 10 : ','').replace('bastion ? 4 : ','')
    tail=tail.replace('      ctx.lineWidth = bastion\n        ? 20\n        : showcaseCombat() && beam.source === "piercebeam"\n          ? 16\n          : 12;',
                      '      ctx.lineWidth = showcaseCombat() && beam.source === "piercebeam" ? 16 : 12;')
    assert 'bastion' not in tail
    beam_after='      if (beam.source === "ionbastion") {\n        window.SurvivorFU04.beam(ctx,beam,start,end);\n        continue;\n      }\n      ctx.globalAlpha = clamp(beam.t / 0.16, 0, 1);\n' + tail
    hooks=((mount,ordinary),(beam,beam_after),*HOOKS)
    for before,after in hooks:
        text=swap(text,before,after)
    original=text
    for before,after in reversed(hooks):
        original=swap(original,after,before)
    assert original.encode()==parent
    return text.encode()


def build(parent,tag,draft):
    art=ROOT/"art"/tag
    entries=json.loads((art/"catalog.json").read_text())
    updates={"src/game.js":patched_game(parent["src/game.js"]),
             "src/fu04-visuals.js":(ROOT/"fu04-visuals.js").read_bytes()}
    for entry in entries.values():
        name=entry["src"][2:]
        data=(art/Path(name).name).read_bytes()
        assert digest(data)==entry["sha256"]
        updates[name]=data
    for size in SIZES:
        file=art/f"ionbastion-{size}.png"
        if file.exists():
            updates[f"assets/rc32/{file.name}"]=file.read_bytes()
        else:
            assert draft
    if not draft:
        updates[PREVIEW]=(ROOT/"previews"/f"ionbastion-{tag}.mp4").read_bytes()
        assert updates[PREVIEW][4:8]==b"ftyp"
    updates["src/art-catalog.js"]=parent["src/art-catalog.js"]+(
        "\nObject.assign(window.SurvivorArtCatalog, "+json.dumps(entries,separators=(",",":"))+");\n").encode()
    manifest=json.loads(parent["round5-manifest.json"])
    assert manifest["fu01Lightning"]=="gold" and manifest["fu02Refinement"]=="forged-cleaver"
    assert manifest["ev07Presentation"]=="refracting-crown" and manifest["ev08Presentation"]=="three-ram-refined"
    assert manifest["fu03Presentation"]=="penumbra-armillary"
    manifest.update(version=f"0.7.0-rc3.4.6-{tag}",review="RC3.4.6 FU04",baseline=BASELINE,
                    parentSha256=PARENT_SHA,fu04Presentation=DESIGNS[tag],
                    iconScope=manifest["iconScope"]+(["ionbastion"] if "assets/rc32/ionbastion-64.png" in updates else []),
                    artCount=manifest["artCount"]+len(entries),combatArtImages=manifest["combatArtImages"]+len(entries))
    identity={key:value for key,value in manifest.items() if key!="files"}
    index,count=re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        swap(parent["index.html"].decode(),'    <script src="./src/game.js"></script>',
             '    <script src="./src/fu04-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
    assert count==1
    updates["index.html"]=index.encode()
    manifest["files"].update({name:digest(data) for name,data in updates.items()})
    updates["round5-manifest.json"]=(json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**updates},identity


def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument("--verify",action="store_true")
    mode.add_argument("--workprint",type=Path)
    args=parser.parse_args()
    assert digest(PARENT.read_bytes())==PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent={name:archive.read(name) for name in archive.namelist()}
    folder=ROOT/"packages"
    records=[]
    for tag in DESIGNS:
        expected,identity=build(parent,tag,bool(args.workprint))
        if args.workprint:
            for name,data in expected.items():
                file=args.workprint/tag/name
                file.parent.mkdir(parents=True,exist_ok=True)
                file.write_bytes(data)
            continue
        target=folder/f"lostship-v070-rc3.4.6-{tag}.zip"
        if not args.verify:
            folder.mkdir(exist_ok=True)
            with ZipFile(target,"x") as archive:
                for name,data in sorted(expected.items()):
                    item=ZipInfo(name,(2026,12,8,0,0,0))
                    item.create_system=3
                    item.external_attr=0o100644<<16
                    archive.writestr(item,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as archive:
            assert archive.testzip() is None and len(archive.namelist())==len(expected)
            actual={name:archive.read(name) for name in archive.namelist()}
        assert actual==expected
        changes={name for name in parent if actual[name]!=parent[name]}
        assert changes=={PREVIEW,"src/game.js","src/art-catalog.js","index.html","round5-manifest.json"}
        icons=[name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(icons)==120 and all(parent[name]==actual[name] for name in icons)
        additions=actual.keys()-parent.keys()
        assert len(additions)==10 and sum(name.startswith("assets/rc32/") for name in additions)==6
        for name,checksum in json.loads(actual["round5-manifest.json"])["files"].items():
            assert digest(actual[name])==checksum,name
        size=sum(map(len,actual.values()))
        assert size<20_000_000,size
        records.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                        "uncompressedBytes":size,"changedParentEntries":sorted(changes),"added":sorted(additions),
                        "untouchedParentEntries":len(parent)-len(changes),"lockedIcons":len(icons),"build":identity})
    if args.workprint:
        return
    sums="".join(f"{row['sha256']}  {row['file']}\n" for row in records)
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(records,indent=2)+"\n")):
        file=folder/name
        if args.verify:
            assert file.read_text()==value
        else:
            file.write_text(value)
    print(sums,end="")


if __name__=="__main__":
    main()
