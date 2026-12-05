"""Build and verify the two blade-motion candidates over the same locked archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc325-combat-polish/packages/lostship-v070-rc3.2.5-abb.zip"
BASE = "d8cbc3d1a3be0202bdbaa59a2175e2eb64c4a3c1ee3d0b3046428c11a61e50a1"
REVIEW = "72b020a281d972873f9b9fc9413bdaffafac9c27"
VARIANTS = {"a": "pose", "b": "contact"}
REPLACED = {"index.html", "round5-manifest.json", "assets/rc3/preview/starter-blade.mp4"}
ADDED = "src/rc326-blade-motion.js"


def digest(data):
    return sha256(data).hexdigest()


def changes(parent, tag, workprint):
    visual = (ROOT/"blade-motion.js").read_bytes()
    patch = {ADDED:visual}
    if not workprint:
        footage = (ROOT/"previews"/f"starter-blade-{tag}.mp4").read_bytes()
        assert footage[4:8] == b"ftyp"
        patch["assets/rc3/preview/starter-blade.mp4"] = footage
    meta = json.loads(parent["round5-manifest.json"])
    meta.update(version=f"0.7.0-rc3.2.6-{tag}", review="RC3.2.6 workprint" if workprint else "RC3.2.6",
                baseline=REVIEW, parentSha256=BASE, bladeMotion=VARIANTS[tag], bladeMotionSource=digest(visual))
    identity = {key:value for key,value in meta.items() if key != "files"}
    html = parent["index.html"].decode()
    anchor = '    <script src="./src/game.js"></script>'
    assert html.count(anchor) == 1
    html = html.replace(anchor,f'    <script src="./{ADDED}"></script>\n'+anchor)
    html,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",html)
    assert count == 1
    patch["index.html"] = html.encode()
    meta["files"].update({name:digest(data) for name,data in patch.items()})
    patch["round5-manifest.json"] = (json.dumps(meta,indent=2)+"\n").encode()
    return patch, identity


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    parser.add_argument("--workprint",type=Path)
    args = parser.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes()) == BASE
    packages = ROOT/"packages"
    results = []
    with ZipFile(PARENT) as parent:
        baseline = {name:parent.read(name) for name in parent.namelist()}
    for tag in VARIANTS:
        patch, identity = changes(baseline, tag, bool(args.workprint))
        release = {**baseline, **patch}
        if args.workprint:
            for name, data in release.items():
                target = args.workprint/tag/name
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(data)
            continue
        packages.mkdir(exist_ok=True)
        target = packages/f"lostship-v070-rc3.2.6-{tag}.zip"
        if not args.verify:
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as bundle:
                for name, data in sorted(release.items()):
                    info = ZipInfo(name,(2026,12,4,0,0,0))
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    bundle.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as bundle:
            assert bundle.testzip() is None
            assert set(bundle.namelist()) == set(release)
            actual = {name:bundle.read(name) for name in bundle.namelist()}
            assert actual == release
        changed = sorted(name for name in baseline if actual[name] != baseline[name])
        assert set(changed) == REPLACED and set(actual)-set(baseline) == {ADDED}
        assert sum(map(len,actual.values())) < 20_000_000
        results.append({"file":target.name, "sha256":digest(target.read_bytes()), "bytes":target.stat().st_size,
            "unchangedParentEntries":len(baseline)-len(changed), "changedParentEntries":changed, "build":identity})
    if args.workprint:
        return
    sums = "".join(f"{item['sha256']}  {item['file']}\n" for item in results)
    for name, value in (("identity.json",json.dumps(results,indent=2)+"\n"),("SHA256SUMS",sums)):
        path = packages/name
        if args.verify:
            assert path.read_text() == value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__ == "__main__":
    main()
