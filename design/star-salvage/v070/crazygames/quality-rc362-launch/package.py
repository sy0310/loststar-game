"""Build or verify the stripped Basic Launch package and optional SDK alternate."""
import argparse
from collections import defaultdict
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont
from PIL import Image

HERE = Path(__file__).resolve().parent
PARENT = HERE.parent / "quality-rc361-finish" / "packages" / "lostship-v070-rc3.6.1.zip"
PARENT_SHA = "a204c05bd189ce4268c42c8394339aaa8abed1a7ec2892268477debff74a6e6c"
PARENT_COMMIT = "c7277f92e9ac77924f51d514ab1112228b89c91c"
VERSION = "0.7.0-rc3.6.2"
MAX_BYTES = 18_000_000
EVOLUTIONS = "piercebeam hunterswarm chainstorm meteorbarrage spiralsaw reactiveaegis kaleidoscope collapse".split()
FUSIONS = "thunderhive blastwheel eventhorizon ionbastion".split()
STARTERS = "cannon drone arc missile blade shield prism gravity repairpod".split()
ASSET_LITERAL = re.compile(r"""assets/[\w./@+-]+\.(?:png|webp|mp3|mp4|woff2)\b""")
WEBP_DIRS = ("assets/rc361/r2_scene_", "assets/v062/space/", "assets/a01/")
FONT_DIR = "assets/rc3/fonts/"


def digest(data):
    return sha256(data).hexdigest()


def swap(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)


def archive(path):
    with ZipFile(path) as source:
        assert source.testzip() is None
        names = source.namelist()
        assert len(set(names)) == len(names)
        return {name: source.read(name) for name in names}


def catalog_and_icons(files):
    # Execute only the pinned, locally stored declaration scripts. The effective
    # catalog is the last assignment, including all compatibility entries.
    code = """
const vm = require('node:vm');
const fs = require('node:fs');
const [catalog, icons] = JSON.parse(fs.readFileSync(0,'utf8'));
const env = vm.createContext({window:{}});
vm.runInContext(catalog,env,{timeout:1000});
vm.runInContext(icons,env,{timeout:1000});
process.stdout.write(JSON.stringify([
  env.window.SurvivorArtCatalog, [...env.SurvivorRC3Icons]
]));
"""
    return json.loads(subprocess.check_output(["node", "-e", code], input=json.dumps(
        [files["src/art-catalog.js"].decode(), files["src/rc3-icons.js"].decode()]
    ).encode()))


def runtime_assets(files):
    manifest = json.loads(files["round5-manifest.json"])
    catalog, icons = catalog_and_icons(files)
    refs = defaultdict(set)
    for identifier, entry in catalog.items():
        refs[entry["src"].removeprefix("./")].add("canvas:" + identifier)
    for name, data in files.items():
        if (name == "index.html" or name.startswith("src/")) and name != "src/art-catalog.js":
            for match in ASSET_LITERAL.findall(data.decode()):
                refs[match].add("literal:" + name)
    for identifier in icons:
        if identifier in manifest["iconScope"]:
            for size in (24, 32, 64, 96, 128):
                refs[f"assets/rc32/{identifier}-{size}.png"].add("responsive-icon")
        else:
            folder = "assets/rc360/ui-" if identifier in manifest["refittedIcons"] else "assets/rc3/"
            for size in (32, 64):
                refs[f"{folder}{identifier}-{size}.png"].add("inventory-icon")
    for path in ([f"assets/rc3/preview/{id}.mp4" for id in EVOLUTIONS]
                 + [f"assets/rc3/preview/starter-{id}.mp4" for id in STARTERS]
                 + [f"assets/r3-preview/{id}-fusion.mp4" for id in FUSIONS]):
        refs[path].add("on-demand-weapon-preview")
    for path in files:
        if path.startswith(FONT_DIR) and path.endswith(".txt"):
            refs[path].add("font-license")
    assert set(refs) <= files.keys(), sorted(set(refs) - files.keys())
    return refs


def font_codepoints(files):
    source = "\n".join(data.decode() for name, data in files.items()
                       if name == "index.html" or name.startswith("src/"))
    escaped = re.findall(r"\\u(?:\{([0-9a-fA-F]{1,6})\}|([0-9a-fA-F]{4}))", source)
    supported_input = set(range(32, 0x250)) | set(range(0x2000, 0x2300)) | set(range(0x3000, 0x3040))
    return supported_input | {ord(char) for char in source} | {
        int(braced or plain, 16) for braced, plain in escaped
    }


def outline(font, glyphs, name):
    pen = RecordingPen()
    glyphs[name].draw(pen)
    return font["hmtx"][name], font["vmtx"][name], pen.value


def subset_font(data, codepoints):
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.name_languages = ["*"]
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=codepoints)
    worker.subset(font)
    output = BytesIO()
    font.save(output)
    return output.getvalue()


def font_equality(original, optimized, codepoints):
    base, compact = [TTFont(BytesIO(x), recalcTimestamp=False) for x in (original, optimized)]
    old, new = base.getBestCmap(), compact.getBestCmap()
    assert set(new) == set(old) & codepoints
    old_glyphs, new_glyphs = base.getGlyphSet(), compact.getGlyphSet()
    for cp, glyph in new.items():
        assert outline(base, old_glyphs, old[cp]) == outline(compact, new_glyphs, glyph), cp
    return {"sourceGlyphs": len(old), "retainedGlyphs": len(new), "outlineAndMetrics": "identical"}


def encode_webp(data):
    with TemporaryDirectory() as scratch:
        src, dst = [Path(scratch) / name for name in ("source.png", "lossless.webp")]
        src.write_bytes(data)
        subprocess.run(["cwebp", "-quiet", "-lossless", "-exact", "-z", "9", "-metadata", "icc",
                        str(src), "-o", str(dst)], check=True)
        return dst.read_bytes()


def pixel_equality(source, target):
    with Image.open(BytesIO(source)) as old, Image.open(BytesIO(target)) as new:
        assert old.size == new.size
        assert old.convert("RGBA").tobytes() == new.convert("RGBA").tobytes()
        assert old.info.get("icc_profile") == new.info.get("icc_profile")
        return list(old.size)


def build(parent, existing, sdk):
    refs = runtime_assets(parent)
    payload = {name: data for name, data in parent.items()
               if not name.startswith("assets/") or name in refs}
    # Historical manifests refer to superseded inventory and stay in the parent.
    for name in ("round3-manifest.json", "round4-manifest.json"):
        del payload[name]

    conversions = {}
    codepoints = font_codepoints({**payload, "src/rc362-loading.js": (HERE / "loading.js").read_bytes()})
    for name in sorted(refs):
        data = parent[name]
        if name.startswith(WEBP_DIRS) and name.endswith(".png") and len(data) >= 20_000:
            target = name.removesuffix(".png") + ".webp"
            if existing is not None and target not in existing:
                continue
            output = existing[target] if existing is not None else encode_webp(data)
            if len(output) < len(data):
                dimensions = pixel_equality(data, output)
                conversions[name] = {"target": target, "method": "lossless WebP", "pixels": dimensions}
                del payload[name]
                payload[target] = output
                for text in ("index.html", "src/locale.css", "src/rc360.css", "src/art-catalog.js"):
                    payload[text] = payload[text].replace(name.encode(), target.encode())
        if name.startswith(FONT_DIR) and name.endswith(".woff2"):
            output = existing[name] if existing is not None else subset_font(data, codepoints)
            report = font_equality(data, output, codepoints)
            assert len(output) < len(data)
            payload[name] = output
            conversions[name] = {"target": name, "method": "glyph subset", **report}
    payload["src/rc362-loading.js"] = (HERE / "loading.js").read_bytes()
    html = payload["index.html"].decode()
    html = swap(html, '    <script src="./src/game.js"></script>',
                '    <script src="./src/rc362-loading.js"></script>\n'
                + ('    <script src="./src/rc362-sdk.js"></script>\n' if sdk else '')
                + '    <script src="./src/game.js"></script>')
    if sdk:
        payload["src/rc362-sdk.js"] = (HERE / "sdk.js").read_bytes()
        game = payload["src/game.js"].decode()
        game = swap(game, "    render();\n    raf = requestAnimationFrame(loop);",
                    "    render();\n    window.LostshipCrazyGames?.frame(g?.mode,g?.time);\n"
                    "    raf = requestAnimationFrame(loop);")
        payload["src/game.js"] = game.encode()
        audio = payload["src/audio-engine.js"].decode()
        audio = swap(audio, "  const blocked = () =>", "  let hostMuted = false;\n  const blocked = () =>\n    hostMuted ||")
        audio = swap(audio, "  root.SurvivorAudio = Object.freeze({",
                     "  root.SurvivorAudio = Object.freeze({\n"
                     "    setHostMuted(value) { hostMuted = value === true; void reconcile(); },")
        payload["src/audio-engine.js"] = audio.encode()
    else:
        assert payload["src/game.js"] == parent["src/game.js"]

    manifest = json.loads(parent["round5-manifest.json"])
    manifest.update(version=VERSION + (".sdk" if sdk else ""), review="RC3.6.2 Basic Launch",
                    researchBase=PARENT_COMMIT, parentSha256=PARENT_SHA,
                    ruleSource=digest(payload["src/game.js"]), sdk="optional-v3" if sdk else "none")
    assert manifest["difficultyConfig"] == json.loads(parent["round5-manifest.json"])["difficultyConfig"]
    display = {key: value for key, value in manifest.items() if key != "files"}
    html, count = re.subn(r"window\.SurvivorBuild = \{[^\n]+\};",
                         lambda _: "window.SurvivorBuild = " + json.dumps(display, separators=(",", ":")) + ";", html)
    assert count == 1
    payload["index.html"] = html.encode()
    manifest["files"] = {name: digest(data) for name, data in sorted(payload.items())
                         if name != "round5-manifest.json"}
    payload["round5-manifest.json"] = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode()
    assert set(runtime_assets(payload)) == set(name for name in payload if name.startswith("assets/"))
    assert all(payload[name] == data for name, data in parent.items()
               if name.endswith((".mp3", ".mp4")) and name in payload)
    return payload, refs, conversions


def write_zip(path, payload):
    with ZipFile(path, "w", ZIP_DEFLATED) as target:
        for name, data in sorted(payload.items()):
            info = ZipInfo(name, (2026, 12, 9, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            target.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)


def inventory(target, parent, payload, refs, conversions):
    def sizes(bundle):
        with ZipFile(bundle) as z:
            return {i.filename: [i.file_size, i.compress_size] for i in z.infolist()}

    before, after = sizes(PARENT), sizes(target)
    duplicates = defaultdict(list)
    for name, data in parent.items():
        duplicates[digest(data)].append(name)
    rows = []
    for name in sorted(parent.keys() | payload.keys()):
        transform = conversions.get(name)
        final = transform["target"] if transform else name
        if name in {item["target"] for item in conversions.values()} and name not in parent:
            continue
        if transform:
            action = transform["method"]
        elif name not in payload:
            action = "archive only"
        elif name not in parent:
            action = "added"
        else:
            action = "unchanged" if parent[name] == payload[name] else "source/manifest update"
        rows.append({"path": name, "before": before.get(name), "after": after.get(final),
                     "action": action, "runtimeReferences": sorted(refs.get(name, [])),
                     **({"transform": transform} if transform else {})})
    def totals(zip_path, members):
        return {"archiveBytes": zip_path.stat().st_size, "expandedBytes": sum(x[0] for x in members.values()),
                "files": len(members), "sha256": digest(zip_path.read_bytes())}
    report = {"columnOrder": ["expandedBytes", "deflatedMemberBytes"],
              "before": totals(PARENT, before), "after": totals(target, after),
              "duplicateGroupsBefore": [paths for paths in duplicates.values() if len(paths) > 1], "entries": rows}
    serialized = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
    return serialized


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("target", type=Path)
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--sdk", action="store_true")
    cli.add_argument("--inventory", type=Path)
    cli.add_argument("--reuse", type=Path)
    args = cli.parse_args()
    assert digest(PARENT.read_bytes()) == PARENT_SHA
    parent = archive(PARENT)
    existing = archive(args.target) if args.check else archive(args.reuse) if args.reuse else None
    payload, refs, conversions = build(parent, existing, args.sdk)
    if not args.check:
        write_zip(args.target, payload)
    assert archive(args.target) == payload
    assert max(args.target.stat().st_size, sum(map(len, payload.values()))) <= MAX_BYTES
    if args.inventory:
        result = inventory(args.target, parent, payload, refs, conversions)
        if args.check:
            assert args.inventory.read_text() == result
        else:
            args.inventory.write_text(result)
    print(digest(args.target.read_bytes()), args.target.name, args.target.stat().st_size,
          sum(map(len, payload.values())), len(payload))


if __name__ == "__main__":
    main()
