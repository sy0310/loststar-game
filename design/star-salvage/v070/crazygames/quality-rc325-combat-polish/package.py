"""Freeze the approved RC3.2.4 selection with RC3.2.5 blade and shield rendering."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PREVIOUS = ROOT.parent / "quality-rc324-weapons/packages"
HASHES = {
    "a": "b8275694c5e5491db86c576170e70119e881aa04ba9af509c4c7684a9301e6d1",
    "b": "4c906a5c3ac96cdb3f3c4247582cb8f6b55e7d62d54218d6f80554daff8c86ef",
}
REVIEW = "30ec607e5f6f659d5dcff33e0881eb3f23bacf4e"
FILENAME = "lostship-v070-rc3.2.5-abb.zip"
ASSETS = ("missile", "exhaust", "rack", "impact")
SIZES = (16, 24, 32, 64, 96, 128)


def digest(data):
    return sha256(data).hexdigest()


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected exactly one frozen baseline anchor {old!r}")
    return text.replace(old, new)


def patch_game(game):
    # Only pass the already-computed contact location and switch base-shield rendering.
    game = replace_once(game, "window.SurvivorRC324.bladeHit(g,index);",
                        "window.SurvivorRC324.bladeHit(g,index,x,y,heading);")
    game = replace_once(game, 'cgImpact = { world:g, time:g.time, type:"shield" };',
                        'cgImpact = { world:g, time:g.time, type:"shield", local:window.SurvivorRC324.baseShield(g) };')
    # The ring remains in the same engine list and expires at the same time.
    game = replace_once(game, '      ring(g.p.x, g.p.y, evolved ? 112 : 63, "#73d9e8", 0.35);',
        '      ring(g.p.x, g.p.y, evolved ? 112 : 63, "#73d9e8", 0.35);\n'
        '      window.SurvivorRC324.markShieldRing(g,g.rings[g.rings.length-1]);')
    game = replace_once(game, "    for (const effect of g.rings) {\n",
        "    for (const effect of g.rings) {\n      if (window.SurvivorRC324.isLocalShieldRing(effect)) continue;\n")
    game = replace_once(game, "    if (!cgImpact || cgImpact.world !== g) return;",
                        "    if (!cgImpact || cgImpact.world !== g || cgImpact.local) return;")
    return replace_once(game, '? "rc324_shard" : "blade_body";', '? "rc325_shard" : "blade_body";')


def catalog(source):
    js = source.read("src/art-catalog.js")
    prefix, tail = js.rsplit(b"\nObject.assign(window.SurvivorArtCatalog, ", 1)
    assert tail.endswith(b");\n")
    return prefix, json.loads(tail[:-3])


def build_changes(a, b, workprint):
    override = {}
    from_a = [f"assets/rc32/missile-{size}.png" for size in SIZES]
    from_a += [f"assets/rc324/{asset}@2x.png" for asset in ASSETS]
    from_a += ["assets/rc3/preview/starter-missile.mp4"]
    for name in from_a:
        override[name] = a.read(name)
    map_name = "assets/rc324/icon-map.json"
    icon_map, a_map = (json.loads(bundle.read(map_name)) for bundle in (b,a))
    for size in SIZES:
        icon_map[f"missile/{size}"] = a_map[f"missile/{size}"]
    override[map_name] = (json.dumps(icon_map,indent=2)+"\n").encode()

    shared, base_atlas = catalog(b)
    other_shared, a_atlas = catalog(a)
    assert shared == other_shared
    for short in ASSETS:
        key = "rc324_" + short
        base_atlas[key] = a_atlas[key]
        assert digest(override[base_atlas[key]["src"][2:]]) == base_atlas[key]["sha256"]
    extra = json.loads((ROOT/"art/sheets/catalog.json").read_text())
    for entry in extra.values():
        data = (ROOT/"art/sheets"/Path(entry["src"]).name).read_bytes()
        assert digest(data) == entry["sha256"]
        override[entry["src"][2:]] = data
    override["src/art-catalog.js"] = shared + b"\nObject.assign(window.SurvivorArtCatalog, " + (
        json.dumps({**base_atlas,**extra},separators=(",",":")) + ");\n").encode()

    override["src/game.js"] = patch_game(b.read("src/game.js").decode()).encode()
    override["src/rc325-visuals.js"] = (ROOT/"polish-visuals.js").read_bytes()
    for weapon in ("blade","shield"):
        video = f"starter-{weapon}.mp4"
        if not workprint:
            data = (ROOT/"art/previews"/video).read_bytes()
            assert data[4:8] == b"ftyp"
            override[f"assets/rc3/preview/{video}"] = data
    manifest = json.loads(b.read("round5-manifest.json"))
    fingerprint = digest(Path(__file__).read_bytes() + override["src/rc325-visuals.js"] + override["src/art-catalog.js"])
    manifest.update(version="0.7.0-rc3.2.5", review="RC3.2.5 workprint" if workprint else "RC3.2.5",
        baseline=REVIEW, parentSha256=HASHES["b"], approvedSources=HASHES, batchTwo="A/B/B",
        weaponSet=["B","B","A","A","B","B"], batchPolishSource=fingerprint,
        artCount=manifest["artCount"]+len(extra), combatArtImages=manifest["combatArtImages"]+len(extra))
    identity = {name:value for name,value in manifest.items() if name != "files"}
    index = replace_once(b.read("index.html").decode(), '    <script src="./src/game.js"></script>',
        '    <script src="./src/rc325-visuals.js"></script>\n    <script src="./src/game.js"></script>')
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",index)
    assert count == 1
    override["index.html"] = index.encode()
    manifest["files"].update({name:digest(data) for name,data in override.items()})
    override["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    return override,identity


def verify_selection(a, b, candidate):
    locked = {
        "cannon":b, "drone":b, "arc":b, "missile":a, "blade":b, "shield":b,
    }
    for weapon, source in locked.items():
        filenames = [f"assets/rc32/{weapon}-{size}.png" for size in SIZES]
        if weapon not in ("blade","shield"):
            filenames.append(f"assets/rc3/preview/starter-{weapon}.mp4")
        for filename in filenames:
            assert candidate.read(filename) == source.read(filename), filename
    for asset in ASSETS:
        filename = f"assets/rc324/{asset}@2x.png"
        assert candidate.read(filename) == a.read(filename), filename
    for filename in ("src/rc324-visuals.js", "src/rc321-visuals.js", "src/rc3-ui.js"):
        assert candidate.read(filename) == b.read(filename), filename


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--workprint", type=Path)
    args = parser.parse_args()
    seeds = {tag:PREVIOUS/f"lostship-v070-rc3.2.4-{tag}.zip" for tag in ("a","b")}
    for tag, path in seeds.items():
        assert digest(path.read_bytes()) == HASHES[tag]
    with ZipFile(seeds["a"]) as a, ZipFile(seeds["b"]) as b:
        changes,identity = build_changes(a,b,bool(args.workprint))
        entries = sorted(set(b.namelist()) | set(changes))
        def content(name):
            return changes[name] if name in changes else b.read(name)
        if args.workprint:
            for filename in entries:
                location = args.workprint/filename
                location.parent.mkdir(parents=True,exist_ok=True)
                location.write_bytes(content(filename))
            return
        packages = ROOT/"packages"
        packages.mkdir(exist_ok=True)
        target = packages/FILENAME
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as output:
                for filename in entries:
                    info = ZipInfo(filename,(2026,12,4,0,0,0))
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    output.writestr(info,content(filename),compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as output:
            assert output.testzip() is None and output.namelist() == entries
            for filename in entries:
                assert output.read(filename) == content(filename), filename
            verify_selection(a,b,output)
            expanded = sum(info.file_size for info in output.infolist())
            assert expanded < 20_000_000
        changed = [name for name in b.namelist() if name in changes and changes[name] != b.read(name)]
        record = {"file":target.name, "sha256":digest(target.read_bytes()), "bytes":target.stat().st_size,
            "uncompressedBytes":expanded, "changedParentEntries":sorted(changed),
            "unchangedParentEntries":len(b.namelist())-len(changed), "build":identity}
        details = (json.dumps(record,indent=2)+"\n")
        sums = f"{record['sha256']}  {target.name}\n"
        for filename, expected in (("identity.json",details),("SHA256SUMS",sums)):
            path = packages/filename
            if args.verify:
                assert path.read_text() == expected
            else:
                path.write_text(expected)
        print(sums,end="")


if __name__ == "__main__":
    main()
