"""Freeze the two Blastwheel visual candidates from the signed gold FU01 ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc342-fu01/packages/lostship-v070-rc3.4.2-b.zip"
PARENT_SHA = "f9a9cc9170914724fca1931bbdcdd59b778c5a3a00026aed34960fb45cc9b987"
BASELINE = "83a9afeeb062a24b8fe822e0cf7596714ac44885"
DESIGNS = {"a": "twin-charge", "b": "breach-cleaver"}
PREVIEW = "assets/r3-preview/blastwheel-fusion.mp4"
SIZES = (16, 24, 32, 64, 96, 128)
HOOKS = (
    ('            if (g.fused.blastwheel)\n              blast(x, y, round3("routebalance") ? 59 : 44, 24, "#f4c57a", "blastwheel");',
     '            if (g.fused.blastwheel)\n'
     '              blast(x, y, round3("routebalance") ? 59 : 44, 24, "#f4c57a", "blastwheel", {index, heading});'),
    ('  function blast(x, y, radius, damage, color = "#f4c57a", source = "missile") {',
     '  function blast(x, y, radius, damage, color = "#f4c57a", source = "missile", presentation) {'),
    ('    if (source === "missile" && g.bursts.length > visualImpact)',
     '    if (source === "blastwheel" && presentation)\n'
     '      window.SurvivorFU02.impact(g, g.rings.at(-1), g.bursts.at(-1), presentation.index, presentation.heading);\n'
     '    if (source === "missile" && g.bursts.length > visualImpact)'),
    ('      if (window.SurvivorEV04.drawRing(ctx,effect,point)) continue;',
     '      if (window.SurvivorFU02.isRing(effect)) continue;\n'
     '      if (window.SurvivorEV04.drawRing(ctx,effect,point)) continue;'),
    ('      if (window.SurvivorEV04.drawImpact(ctx,effect,point)) continue;',
     '      if (window.SurvivorFU02.drawImpact(ctx,effect,point)) continue;\n'
     '      if (window.SurvivorEV04.drawImpact(ctx,effect,point)) continue;'),
    ('        if (window.SurvivorEV05.equipped(g)) {',
     '        if (g.fused.blastwheel) {\n'
     '          window.SurvivorFU02.blade(ctx,g,player,radius,index,heading);\n'
     '          continue;\n'
     '        }\n'
     '        if (window.SurvivorEV05.equipped(g)) {'),
    ('      if (hit.source === "kaleidoscope" || hit.source === "thunderhive") continue;',
     '      if (hit.source === "kaleidoscope" || hit.source === "thunderhive" || hit.source === "blastwheel") continue;'),
)


def digest(data):
    return sha256(data).hexdigest()


def swap(source, before, after):
    assert source.count(before) == 1, before
    return source.replace(before, after)


def build(parent, tag, draft):
    folder = ROOT / "art" / tag
    catalog = json.loads((folder / "catalog.json").read_text())
    updates = {"src/fu02-visuals.js": (ROOT / "fu02-visuals.js").read_bytes()}
    for entry in catalog.values():
        name = entry["src"][2:]
        data = (folder / Path(name).name).read_bytes()
        assert digest(data) == entry["sha256"]
        updates[name] = data
    for size in SIZES:
        name = f"blastwheel-{size}.png"
        file = folder / name
        if file.exists():
            updates[f"assets/rc32/{name}"] = file.read_bytes()
        else:
            assert draft
    if not draft:
        updates[PREVIEW] = (ROOT / "previews" / f"blastwheel-{tag}.mp4").read_bytes()
        assert updates[PREVIEW][4:8] == b"ftyp"

    game = parent["src/game.js"].decode()
    old_hardware = game[game.index("  function drawFusionHardware() {"):game.index("  function drawOrbitals() {")]
    assert old_hardware.count('art.draw(ctx, "blastwheel_hub"') == 1
    hardware = ('  function drawFusionHardware() {\n'
                '    if (showcaseCombat() && g.fused.thunderhive)\n'
                '      window.SurvivorFU01.hub(ctx,toScreen(g.p.x,g.p.y),g);\n'
                '  }\n')
    hooks = (*HOOKS, (old_hardware, hardware))
    for before, after in hooks:
        game = swap(game, before, after)
    reversible = game
    for before, after in reversed(hooks):
        reversible = swap(reversible, after, before)
    assert reversible.encode() == parent["src/game.js"]
    updates["src/game.js"] = game.encode()
    updates["src/art-catalog.js"] = parent["src/art-catalog.js"] + (
        "\nObject.assign(window.SurvivorArtCatalog, " + json.dumps(catalog, separators=(",", ":")) + ");\n").encode()

    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["fu01Presentation"] == "capacitor-fork" and manifest["fu01Lightning"] == "gold"
    assert manifest["ev05Presentation"] == "twin-scythe" and manifest["ev08Presentation"] == "three-ram-refined"
    manifest.update(version=f"0.7.0-rc3.4.3-{tag}", review="RC3.4.3 FU02", baseline=BASELINE,
                    parentSha256=PARENT_SHA, fu02Presentation=DESIGNS[tag],
                    iconScope=manifest["iconScope"] + (["blastwheel"] if f"assets/rc32/blastwheel-64.png" in updates else []),
                    artCount=manifest["artCount"]+len(catalog), combatArtImages=manifest["combatArtImages"]+len(catalog))
    identity = {name: value for name, value in manifest.items() if name != "files"}
    index, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity, separators=(",", ":")) + ";",
        swap(parent["index.html"].decode(), '    <script src="./src/game.js"></script>',
             '    <script src="./src/fu02-visuals.js"></script>\n    <script src="./src/game.js"></script>'))
    assert count == 1
    updates["index.html"] = index.encode()
    manifest["files"].update({name: digest(data) for name, data in updates.items()})
    updates["round5-manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
    return {**parent, **updates}, identity


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true")
    mode.add_argument("--workprint", type=Path)
    args = parser.parse_args()
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent = {name: archive.read(name) for name in archive.namelist()}
    folder = ROOT / "packages"
    records = []
    for tag in DESIGNS:
        expected, identity = build(parent, tag, bool(args.workprint))
        if args.workprint:
            for name, data in expected.items():
                target = args.workprint / tag / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
            continue
        target = folder / f"lostship-v070-rc3.4.3-{tag}.zip"
        if not args.verify:
            folder.mkdir(exist_ok=True)
            with ZipFile(target, "x") as archive:
                for name, data in sorted(expected.items()):
                    info = ZipInfo(name, (2026, 12, 8, 0, 0, 0))
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(target) as archive:
            assert archive.testzip() is None and len(archive.namelist()) == len(expected)
            actual = {name: archive.read(name) for name in archive.namelist()}
        assert actual == expected
        changes = {name for name in parent if actual[name] != parent[name]}
        assert changes == {PREVIEW, "src/game.js", "src/art-catalog.js", "index.html", "round5-manifest.json"}
        added = actual.keys() - parent.keys()
        assert len(added) == 10 and sum(name.startswith("assets/rc32/") for name in added) == 6
        icons = [name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
        assert len(icons) == 108 and all(actual[name] == parent[name] for name in icons)
        manifest = json.loads(actual["round5-manifest.json"])
        for name, checksum in manifest["files"].items():
            assert digest(actual[name]) == checksum, name
        size = sum(map(len, actual.values()))
        assert size < 20_000_000
        records.append({"file": target.name, "sha256": digest(target.read_bytes()), "bytes": target.stat().st_size,
                        "uncompressedBytes": size, "changedParentEntries": sorted(changes), "added": sorted(added),
                        "untouchedParentEntries": len(parent)-len(changes), "lockedIcons": len(icons), "build": identity})
    if args.workprint:
        return
    checksums = "".join(f"{row['sha256']}  {row['file']}\n" for row in records)
    for filename, content in (("SHA256SUMS", checksums), ("identity.json", json.dumps(records, indent=2)+"\n")):
        file = folder / filename
        if args.verify:
            assert file.read_text() == content
        else:
            file.write_text(content)
    print(checksums, end="")


if __name__ == "__main__":
    main()
