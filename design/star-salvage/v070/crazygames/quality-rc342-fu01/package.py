"""Build and verify the gold Thunder Hive package from the approved B build."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
PARENT = ROOT.parent / "quality-rc341-fu01/packages/lostship-v070-rc3.4.1-b.zip"
PARENT_SHA = "dbfd6b564240d3f69fed24c0b35b78bb2a89e00640a08f11e7bbc744443099f0"
BASELINE = "907ad11c24bbaaaaef7ac035faf509e359395185"
VERSION = "0.7.0-rc3.4.2-b"
RENDER = "src/fu01-visuals.js"
PREVIEW = "assets/r3-preview/thunderhive-fusion.mp4"
MANIFEST = "round5-manifest.json"
INDEX = "index.html"


def digest(data):
    return sha256(data).hexdigest()


def outside_chain(data):
    before, _, chain = data.partition(b"  function drawArc(")
    _, marker, after = chain.partition(b"  function contact(")
    assert marker
    return before, after


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    with ZipFile(PARENT) as archive:
        parent = {name: archive.read(name) for name in archive.namelist()}
    manifest = json.loads(parent[MANIFEST])
    assert manifest["version"] == "0.7.0-rc3.4.1-b"
    assert manifest["fu01Presentation"] == "capacitor-fork"

    output = ROOT / "packages"
    target = output / "lostship-v070-rc3.4.2-b.zip"
    render = (ROOT / Path(RENDER).name).read_bytes()
    assert outside_chain(render) == outside_chain(parent[RENDER])
    preview = (ROOT / "previews/thunderhive-gold.mp4").read_bytes()
    assert preview[4:8] == b"ftyp"
    updates = {RENDER: render, PREVIEW: preview}

    manifest.update(version=VERSION, review="RC3.4.2 FU01", baseline=BASELINE,
                    parentSha256=PARENT_SHA, fu01Lightning="gold")
    identity = {key: value for key, value in manifest.items() if key != "files"}
    index, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                           lambda _: "window.SurvivorBuild = " + json.dumps(identity, separators=(",", ":")) + ";",
                           parent[INDEX].decode())
    assert count == 1
    updates[INDEX] = index.encode()
    manifest["files"].update({name: digest(data) for name, data in updates.items()})
    updates[MANIFEST] = (json.dumps(manifest, indent=2) + "\n").encode()
    expected = {**parent, **updates}

    if not args.verify:
        output.mkdir(exist_ok=True)
        with ZipFile(target, "x") as archive:
            for name, data in sorted(expected.items()):
                member = ZipInfo(name, (2026, 12, 8, 0, 0, 0))
                member.create_system = 3
                member.external_attr = 0o100644 << 16
                archive.writestr(member, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(target) as archive:
        assert archive.testzip() is None and len(archive.namelist()) == len(expected)
        actual = {name: archive.read(name) for name in archive.namelist()}
    assert actual == expected
    changed = {name for name, data in parent.items() if actual[name] != data}
    assert changed == {RENDER, PREVIEW, MANIFEST, INDEX}
    for name, checksum in manifest["files"].items():
        assert digest(actual[name]) == checksum, name
    icons = [name for name in parent if name.startswith("assets/rc32/") and name.endswith(".png")]
    assert len(icons) == 108
    pngs = sum(name.endswith(".png") for name in actual)
    size = sum(map(len, actual.values()))
    assert size < 20_000_000

    checksum = digest(target.read_bytes())
    record = {"file": target.name, "sha256": checksum, "bytes": target.stat().st_size,
              "uncompressedBytes": size, "changedParentEntries": sorted(changed),
              "unchangedParentEntries": len(parent) - len(changed), "lockedIcons": len(icons),
              "unchangedPngs": pngs, "engineSha256": digest(actual["src/game.js"]), "build": identity}
    sums = f"{checksum}  {target.name}\n"
    for name, content in (("SHA256SUMS", sums), ("identity.json", json.dumps(record, indent=2) + "\n")):
        file = output / name
        if args.verify:
            assert file.read_text() == content
        else:
            file.write_text(content)
    print(sums, end="")


if __name__ == "__main__":
    main()
