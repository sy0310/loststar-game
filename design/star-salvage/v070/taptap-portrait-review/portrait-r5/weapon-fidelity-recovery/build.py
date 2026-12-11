#!/usr/bin/env python3
"""Build a private weapon review candidate from the pinned R5.2 packages."""
import argparse
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from audit import CG, PACKS, config, load, sha

ORIGINALS = {
    "fu02": ("quality-rc344-fu02/packages/lostship-v070-rc3.4.4-b.zip",
             "f8038d8f4651249304b16f9e0bd0a5edc6f25f8da04af053a42b53402b4f9567"),
    "fu03": ("quality-rc345-fu03/packages/lostship-v070-rc3.4.5-b.zip",
             "2efb98eca6446dfbc95e15545965cbb8967764b3a4654aab2fe65db078f94c4d"),
}
PREFIX = "lostship-star-surge/"
VERSION = "r5.2-vfx-review.2"
FU03_ATLASES = ("fu03_node", "fu03_bolt")
RENDER_ONLY = (
    ("    const blastLayers = window.SurvivorFU02.impactLayers(g.bursts);\n", ""),
    ("window.SurvivorFU02.drawImpact(ctx,effect,point,blastLayers.get(effect))",
     "window.SurvivorFU02.drawImpact(ctx,effect,point)"),
)


def replace_once(text, before, after):
    if text.count(before) != 1:
        raise ValueError(f"Expected one render hook: {before!r}")
    return text.replace(before, after, 1)


def signed_visuals():
    composite = load(*PACKS["signed346"])
    result = {}
    for key, (path, digest) in ORIGINALS.items():
        member = f"src/{key}-visuals.js"
        standalone = load(CG / path, digest)
        assert standalone[member] == composite[member], member
        result[member] = standalone[member]
        if key == "fu03":
            for atlas in FU03_ATLASES:
                sprite = f"assets/fu03/{atlas}@2x.png"
                assert standalone[sprite] == composite[sprite], sprite
                result[sprite] = standalone[sprite]
    return result


def restore_fu03_catalog(source, originals):
    start = r'Object\.assign\(window\.SurvivorArtCatalog,\s*'
    signed = re.search(start + r'(\{"fu03_ring":.+?\})\);', source)
    override = re.search(start + r'(\{"fu03_node":.+?\})\);\n', source)
    assert signed and override
    definitions = json.loads(signed[1])
    overrides = json.loads(override[1])
    assert set(overrides) == set(FU03_ATLASES)
    for atlas in FU03_ATLASES:
        entry = definitions[atlas]
        assert entry["sha256"] == sha(originals[entry["src"].removeprefix("./")])
    return replace_once(source, override[0], "")


def build(channel, output, modules):
    filename, parent_hash = PACKS["r52-" + channel]
    base = load(filename, parent_hash)
    candidate = {**base, **modules}
    candidate["src/art-catalog.js"] = restore_fu03_catalog(base["src/art-catalog.js"].decode(), modules).encode()
    game = base["src/game.js"].decode()
    for before, after in RENDER_ONLY:
        game = replace_once(game, before, after)
    candidate["src/game.js"] = game.encode()
    build = config(base)
    build.update(version=f"0.7.0-rc3.6.2-taptap.4-portrait-{VERSION}-{channel}",
                 review="TapTap H5 VFX review", vfxReview=VERSION)
    html, count = re.subn(r"window\.SurvivorBuild\s*=\s*\{[^\n]+\};",
                          lambda _: "window.SurvivorBuild = " + json.dumps(
                              build, ensure_ascii=False, separators=(",", ":")) + ";",
                          base["index.html"].decode())
    assert count == 1
    candidate["index.html"] = html.encode()
    manifest = json.loads(base["round5-manifest.json"])
    manifest.update(version=build["version"], vfxReview={
        "parentSha256": parent_hash, "officialRelease": False,
        "signedWeaponPackages": {weapon: digest for weapon, (_, digest) in ORIGINALS.items()},
    })
    changes = {key for key in base if base[key] != candidate[key]}
    assert changes == {"index.html", "src/game.js", "src/art-catalog.js", *modules}
    for key in changes:
        prior = manifest["files"].get(key)
        digest = sha(candidate[key])
        manifest["files"][key] = ({**prior, "sha256": digest, **(
            {"size": len(candidate[key])} if "size" in prior else {})}
                                  if isinstance(prior, dict) else digest)
    candidate["round5-manifest.json"] = (json.dumps(
        manifest, ensure_ascii=False, indent=2) + "\n").encode()
    name = output / f"lostship-taptap-{VERSION}-{channel}.zip"
    with ZipFile(name, "w") as bundle:
        for path, data in sorted(candidate.items()):
            member = ZipInfo(PREFIX + path, (2026, 12, 11, 0, 0, 0))
            member.create_system = 3
            member.external_attr = 0o100644 << 16
            bundle.writestr(member, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    digest = sha(name.read_bytes())
    assert load(name, digest) == candidate
    return {"file": name.name, "locale": build["fixedLocale"], "version": build["version"],
            "parentSha256": parent_hash, "sha256": digest, "bytes": name.stat().st_size,
            "changed": sorted(changes | {"round5-manifest.json"}),
            "unchangedMembers": len(base) - len(changes) - 1,
            "assetsUnchanged": sum(path.startswith("assets/") and path not in changes for path in base),
            "signedMembers": {path: sha(data) for path, data in modules.items()}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    arguments = parser.parse_args()
    arguments.out.mkdir(parents=True, exist_ok=True)
    modules = signed_visuals()
    results = {channel: build(channel, arguments.out, modules) for channel in ("cn", "en")}
    (arguments.out / "identity.json").write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n")
    (arguments.out / "SHA256SUMS").write_text("".join(
        f"{item['sha256']}  {item['file']}\n" for item in results.values()))
