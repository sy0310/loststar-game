"""Build and verify the signed-direction EV08 revision against the immutable A package."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc3317-ev08/packages/lostship-v070-rc3.3.17-a.zip"
PARENT_SHA = "37e77979733b31c656fc98864e16a080e85eb15e0f603be0ddc1a27432aae840"
BASELINE = "00b7dae6d21d4951baa0f5cb7a66e8f3d22895cc"
VERSION = "0.7.0-rc3.3.18-a"
DESIGN = "three-ram-refined"
OUTPUT = "lostship-v070-rc3.3.18-a.zip"
ICON_PATHS = [f"assets/rc32/collapse-{size}.png" for size in (16,24,32,64,96,128)]
SCRIPT = "src/ev08-visuals.js"
PREVIEW = "assets/rc3/preview/collapse.mp4"
OLD_HOOK = 'if (source === "collapse") window.SurvivorEV08.hideCast(g.rings.at(-1), g.bursts.at(-1));'
NEW_HOOK = 'if (source === "collapse") window.SurvivorEV08.hideCast(g, g.rings.at(-1), g.bursts.at(-1));'


def digest(data):
    return sha256(data).hexdigest()


def package(parent, workprint):
    art = ROOT / "art"
    catalog = json.loads((art/"catalog.json").read_text())
    assert set(catalog) == {"ev08_core","ev08_focus","ev08_flow","ev08_seal"}
    files = {}
    for row in catalog.values():
        url = row["src"][2:]
        file = art/Path(url).name
        files[url] = file.read_bytes()
        assert digest(files[url]) == row["sha256"]
    for url in ICON_PATHS:
        files[url] = (art/Path(url).name).read_bytes()
    files[SCRIPT] = (ROOT/"ev08-visuals.js").read_bytes()
    game = parent["src/game.js"]
    assert game.count(OLD_HOOK.encode()) == 1
    files["src/game.js"] = game.replace(OLD_HOOK.encode(), NEW_HOOK.encode())
    assert files["src/game.js"].replace(NEW_HOOK.encode(), OLD_HOOK.encode()) == game
    catalog_prefix, old_tail = parent["src/art-catalog.js"].rsplit(b"\nObject.assign(window.SurvivorArtCatalog, ",1)
    old_catalog = json.loads(old_tail.removesuffix(b");\n"))
    assert old_catalog.keys() == catalog.keys()
    files["src/art-catalog.js"] = catalog_prefix + ("\nObject.assign(window.SurvivorArtCatalog, " +
        json.dumps(catalog, separators=(",",":")) + ");\n").encode()
    if not workprint:
        files[PREVIEW] = (ROOT/"previews/collapse.mp4").read_bytes()
        assert files[PREVIEW][4:8] == b"ftyp"
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["ev08Presentation"] == "three-ram-core"
    assert manifest["ev07Presentation"] == "refracting-crown" and manifest["gravityVisual"] == "pressure"
    manifest.update(version=VERSION, review="RC3.3.18 EV08 A", baseline=BASELINE, parentSha256=PARENT_SHA,
                    ev08Presentation=DESIGN)
    identity = {key:value for key,value in manifest.items() if key != "files"}
    index, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = " + json.dumps(identity,separators=(",",":")) + ";",
        parent["index.html"].decode())
    assert count == 1
    files["index.html"] = index.encode()
    manifest["files"].update({key:digest(data) for key,data in files.items()})
    files["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    assert files.keys() <= parent.keys()
    return {**parent,**files}, files.keys(), identity


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--workprint",type=Path)
    args = parser.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent = {name:archive.read(name) for name in archive.namelist()}
    payload, permitted, identity = package(parent,args.workprint)
    if args.workprint:
        for name,data in payload.items():
            path = args.workprint / name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
        return
    output = ROOT/"packages"
    target = output/OUTPUT
    if not args.verify:
        output.mkdir(exist_ok=True)
        with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
            for name,data in sorted(payload.items()):
                info = ZipInfo(name,(2026,12,7,0,0,0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(target) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == len(payload)
        actual = {name:archive.read(name) for name in archive.namelist()}
    assert actual == payload and actual.keys() == parent.keys()
    changed = {name for name,data in parent.items() if actual[name] != data}
    assert changed == permitted
    protected = [url for url in parent if url.startswith("assets/rc32/") and url.endswith(".png") and url not in ICON_PATHS]
    assert len(protected) == 96 and all(parent[url] == actual[url] for url in protected)
    size = sum(map(len,actual.values()))
    assert size < 20_000_000
    entry = {"file":OUTPUT,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
             "uncompressedBytes":size,"changedParentEntries":sorted(changed),"lockedIcons":len(protected),
             "engineDiff":"one reversible EV08 presentation argument",
             "unchangedParentEntries":len(parent)-len(changed),"build":identity}
    sums = f"{entry['sha256']}  {target.name}\n"
    for name, contents in (("SHA256SUMS",sums),("identity.json",json.dumps(entry,indent=2)+"\n")):
        path = output/name
        if args.verify:
            assert path.read_text() == contents
        else:
            path.write_text(contents)
    print(sums,end="")


if __name__ == "__main__":
    main()
