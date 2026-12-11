#!/usr/bin/env python3
"""Rebuild independent TapTap packages from exact signed resources."""
import argparse
import json
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from sources import HERE, config, extract, load, read_sources, sha
from pathlib import Path

VERSION = "r5.2-signed-21-review.1"
NUMBERS = "    window.SurvivorRC348.drawNumbers(ctx,g,toScreen,VW,VH);"


def previous_packages():
    fixed = HERE.parent / "candidate"
    identity = json.loads((fixed / "identity.json").read_text())
    return fixed, identity


def build_packages(scratch, output, unpack=False):
    rows, originals = read_sources(scratch)
    replacements = {}
    for row in rows:
        reference = originals[row["site"]]
        for member in sum(row["members"].values(), []):
            assert member in reference, (row["id"], member)
            assert member not in replacements or replacements[member] == reference[member], member
            replacements[member] = reference[member]
    # All signed archives use this draw loop. The loop consumes existing floating
    # feedback without modifying its values, presentation timer or source queue.
    historical = [originals[row["site"]]["src/game.js"].decode() for row in rows]
    match = r"    for \(const text of g\.texts\) \{\n      const point = toScreen\(text\.x, text\.y\);\n.*?    ctx\.globalAlpha = 1;"
    loops = {re.search(match, code, re.S)[0] for code in historical}
    assert len(loops) == 1
    signed_loop, = loops
    fixed, previous = previous_packages()
    output.mkdir(parents=True, exist_ok=True)
    result = {}
    for channel, parent in previous.items():
        current = load(fixed / parent["file"], parent["sha256"])
        candidate = {**current, **replacements}
        game = current["src/game.js"].decode()
        assert game.count(NUMBERS) == 1
        candidate["src/game.js"] = game.replace(NUMBERS, signed_loop, 1).encode()
        build = config(current)
        build.update(version=f"0.7.0-rc3.6.2-taptap.4-portrait-{VERSION}-{channel}",
                     review="TapTap H5 signed 21-weapon review", vfxReview=VERSION)
        html, count = re.subn(r"window\.SurvivorBuild\s*=\s*\{[^\n]+\};",
                             lambda _: "window.SurvivorBuild = " + json.dumps(
                                 build, ensure_ascii=False, separators=(",", ":")) + ";",
                             current["index.html"].decode())
        assert count == 1
        candidate["index.html"] = html.encode()
        changed = {path for path in candidate if current.get(path) != candidate[path]}
        assert changed - replacements.keys() == {"index.html", "src/game.js"}
        manifest = json.loads(current["round5-manifest.json"])
        manifest.update(version=build["version"], signedWeaponReview={
            "parentSha256": parent["sha256"], "officialRelease": False,
            "weaponPackages": {row["id"]: row["sha256"] for row in rows},
        })
        for path in sorted(changed):
            old = manifest["files"].get(path)
            digest = sha(candidate[path])
            manifest["files"][path] = ({**old, "sha256": digest, **(
                {"size": len(candidate[path])} if "size" in old else {}
            )} if isinstance(old, dict) else digest)
        candidate["round5-manifest.json"] = (
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
        name = output / f"lostship-taptap-{VERSION}-{channel}.zip"
        with ZipFile(name, "w") as bundle:
            for path, data in sorted(candidate.items()):
                member = ZipInfo("lostship-star-surge/" + path, (2026, 12, 11, 0, 0, 0))
                member.create_system = 3
                member.external_attr = 0o100644 << 16
                bundle.writestr(member, data, compress_type=ZIP_DEFLATED, compresslevel=6)
        digest = sha(name.read_bytes())
        assert load(name, digest) == candidate
        assert candidate["src/game.js"].decode().replace(signed_loop, NUMBERS, 1).encode() == current["src/game.js"]
        if unpack:
            extract(candidate, scratch / "site" / ("signed21-" + channel))
        result[channel] = {
            "file": name.name, "sha256": digest, "bytes": name.stat().st_size,
            "version": build["version"], "locale": build["fixedLocale"],
            "parentSha256": parent["sha256"], "signedMemberCount": len(replacements),
            "changed": sorted(changed | {"round5-manifest.json"}),
        }
    (output / "identity.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    (output / "SHA256SUMS").write_text("".join(
        f"{item['sha256']}  {item['file']}\n" for item in result.values()))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--unpack", action="store_true")
    args = parser.parse_args()
    build_packages(args.scratch, args.out, args.unpack)
