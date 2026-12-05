"""Freeze pressure and vortex W08 candidates on the RC3.2.12 fixed archive."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent/"quality-rc332-gravity/packages/lostship-v070-rc3.2.12.zip"
PARENT_SHA = "77201cad42be0bfeba16947504a7ab152674e45a0007c6b16a5049c6154039ff"
BASELINE = "351ad098d4a6e08768d7c91e05c1e45e3b7ef333"
VERSION = "0.7.0-rc3.2.13"
VARIANTS = {"a":"pressure","b":"vortex"}
PREVIEW = "assets/rc3/preview/starter-gravity.mp4"
PERMITTED = {"index.html","round5-manifest.json","src/rc328-visuals.js",PREVIEW}


def digest(data):
    return sha256(data).hexdigest()


def make(parent, tag, workprint):
    overrides = {}
    gravity = parent["src/rc328-visuals.js"].decode()
    start = gravity.index("  function gravity(ctx, point, well) {")
    end = gravity.index("\n  function baseGravityFields",start)
    overrides["src/rc328-visuals.js"] = (
        gravity[:start] + (ROOT/"gravity-field.js").read_text().rstrip() + "\n" + gravity[end:]
    ).encode()
    if not workprint:
        data = (ROOT/"previews"/f"starter-gravity-{tag}.mp4").read_bytes()
        assert data[4:8] == b"ftyp"
        overrides[PREVIEW] = data
    manifest = json.loads(parent["round5-manifest.json"])
    assert manifest["repairVisual"] == "pulse" and manifest["prismOptics"] == "facets"
    manifest.update(version=f"{VERSION}-{tag}",review="RC3.2.13 workprint" if workprint else "RC3.2.13",
                    gravityVisual=VARIANTS[tag],
                    baseline=BASELINE,parentSha256=PARENT_SHA)
    identity = {key:value for key,value in manifest.items() if key!="files"}
    index,count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
        lambda _: "window.SurvivorBuild = "+json.dumps(identity,separators=(",",":"))+";",
        parent["index.html"].decode())
    assert count == 1
    overrides["index.html"] = index.encode()
    manifest["files"].update({key:digest(data) for key,data in overrides.items()})
    overrides["round5-manifest.json"] = (json.dumps(manifest,indent=2)+"\n").encode()
    return {**parent,**overrides}, identity


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--verify",action="store_true")
    cli.add_argument("--workprint",type=Path)
    args = cli.parse_args()
    assert not (args.verify and args.workprint)
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent = {name:archive.read(name) for name in archive.namelist()}
    folder = ROOT/"packages"
    results=[]
    for tag in VARIANTS:
        payload,identity = make(parent,tag,args.workprint)
        if args.workprint:
            for name,data in payload.items():
                target = args.workprint/tag/name
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(data)
            continue
        target = folder/f"lostship-v070-rc3.2.13-{tag}.zip"
        if not args.verify:
            folder.mkdir(exist_ok=True)
            with ZipFile(target,"x",ZIP_DEFLATED,compresslevel=9) as archive:
                for name,data in sorted(payload.items()):
                    info = ZipInfo(name,(2026,12,5,0,0,0))
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
        with ZipFile(target) as archive:
            assert archive.testzip() is None
            assert len(archive.namelist()) == len(payload)
            actual = {name:archive.read(name) for name in archive.namelist()}
        assert actual == payload
        changed = {name for name,data in parent.items() if actual[name]!=data}
        assert changed == PERMITTED, changed
        assert actual.keys() == parent.keys()
        assert len([name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]) >= 54
        size = sum(map(len,actual.values()))
        assert size < 20_000_000
        results.append({"file":target.name,"sha256":digest(target.read_bytes()),"bytes":target.stat().st_size,
                        "uncompressedBytes":size,"changedParentEntries":sorted(changed),
                        "unchangedParentEntries":len(parent)-len(changed),"build":identity})
    if args.workprint:
        return
    sums = "".join(f"{result['sha256']}  {result['file']}\n" for result in results)
    for name,value in (("SHA256SUMS",sums),("identity.json",json.dumps(results,indent=2)+"\n")):
        path = folder/name
        if args.verify:
            assert path.read_text() == value
        else:
            path.write_text(value)
    print(sums,end="")


if __name__ == "__main__":
    main()
