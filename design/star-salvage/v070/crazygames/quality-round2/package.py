#!/usr/bin/env python3
"""Verify review exports and freeze the chosen locally playable ZIPs."""
import argparse
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
ART = HERE.parent / "art-direction/production"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def verify_source():
    art = HERE / "combat"
    entries = json.loads((art / "manifest.json").read_text())["entries"]
    for name, entry in entries.items():
        native = (art / "native" / f"{name}.png").read_bytes()
        runtime = (art / "runtime" / f"{name}@2x.png").read_bytes()
        assert digest(native) == entry["nativeSha256"], name
        assert digest(runtime) == entry["sha256"], name
        image = Image.open(io.BytesIO(native)).convert("RGBA")
        atlas = Image.open(io.BytesIO(runtime)).convert("RGBA")
        alpha = image.getchannel("A")
        assert alpha.getextrema()[0] == 0 and alpha.getextrema()[1] > 0, name
        assert list(image.size) == entry["nativeSize"], name
        assert image.resize(atlas.size, Image.Resampling.NEAREST).tobytes() == atlas.tobytes(), name
        assert atlas.size == tuple(side * 2 for side in image.size), name
        frames = entry["frames"]
        for frame in frames:
            x, y, w, h = [frame[key] for key in ("x", "y", "width", "height")]
            assert (0 <= x < x + w <= image.width and 0 <= y < y + h <= image.height), name
            assert frame["bounds"] == list(alpha.crop((x, y, x + w, y + h)).getbbox()), name
        if "durationMs" in entry:
            assert sum(frame["durationMs"] for frame in frames) == entry["durationMs"], name
        for name_layer, sha in entry.get("layers", {}).items():
            assert digest((art / "layers" / f"{name}-{name_layer}.png").read_bytes()) == sha
        if entry.get("replaces"):
            baseline = Image.open(ART / "additional/native" / f'{entry["replaces"]}.png')
            assert baseline.convert("RGBA").getchannel("A").tobytes() == alpha.tobytes(), name
        if name == "r2_hull_armor":
            hull = Image.open(ART / "native/v03-hull.png").getchannel("A")
            assert ImageChops.subtract(alpha, hull).getbbox() is None
    return {"status": "PASS", "runtimeAtlases": len(entries),
            "frames": sum(len(entry["frames"]) for entry in entries.values()),
            "editableLayers": sum(len(entry.get("layers", {})) for entry in entries.values()),
            "exactEnemyAlphaMasks": sum("replaces" in entry for entry in entries.values())}


def verify_build(root, build):
    folder = root / build["id"]
    files = build["files"]
    assert set(files) == {file.relative_to(folder).as_posix() for file in folder.rglob("*") if file.is_file()}
    for name, stat in files.items():
        data = (folder / name).read_bytes()
        assert len(data) == stat["bytes"] and digest(data) == stat["sha256"], name
    catalog = (folder / "src/art-catalog.js").read_text().removeprefix("window.SurvivorArtCatalog = ").strip().removesuffix(";")
    entries = json.loads(catalog)
    assert len(entries) == build["artCount"]
    for name, entry in entries.items():
        actual = folder / entry["src"]
        assert actual.is_file(), name
        source = actual.read_bytes()
        assert digest(source) == entry["sha256"], name
        with Image.open(io.BytesIO(source)) as image:
            assert image.size == tuple(side * 2 for side in entry["nativeSize"]), name
    assert (folder / "src/game.js").read_text().count("const QA = false;") == 1
    return files


def archive(root, folder, build, files):
    name = f'lostship-v070-round2-{build["id"].lower()}.zip'
    package = folder / name
    assert not package.exists(), package
    with ZipFile(package, "w", compression=ZIP_DEFLATED, compresslevel=6) as target:
        for relative in sorted(files):
            info = ZipInfo(relative, (2026, 12, 3, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            info.compress_type = ZIP_DEFLATED
            target.writestr(info, (root / build["id"] / relative).read_bytes())
    with ZipFile(package) as check:
        assert not check.testzip()
        assert digest(check.read("index.html")) == files["index.html"]["sha256"]
    data = package.read_bytes()
    return {"id": build["id"], "file": name, "bytes": len(data), "sha256": digest(data)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build_root", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("packages", nargs="*", default=["C3A", "C3B"])
    args = parser.parse_args()
    manifest = json.loads((args.build_root / "manifest.json").read_text())
    assert not manifest["sourceDirty"], "Build from committed implementation before freezing."
    args.output.mkdir(parents=True, exist_ok=True)
    packages = []
    summary = []
    for build in manifest["candidates"]:
        files = verify_build(args.build_root, build)
        summary.append({key: value for key, value in build.items() if key != "files"})
        if build["id"] in args.packages:
            packages.append(archive(args.build_root, args.output, build, files))
    assert sorted(row["id"] for row in packages) == sorted(args.packages)
    evidence = {"status": "PASS", "sourceCommit": manifest["sourceCommit"], "assets": verify_source(),
                "candidates": summary, "packages": packages}
    (args.output / "index.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(evidence, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
