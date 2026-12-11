"""Wrap the R5.2 fixed-locale builds in TapTap's H5 upload directory."""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

R5 = Path(__file__).resolve().parents[1]
ROOT = "lostship-star-surge/"


def checksum(data):
    return hashlib.sha256(data).hexdigest()


def read_bundle(path, prefix=""):
    with ZipFile(path) as bundle:
        assert bundle.testzip() is None
        members = [name for name in bundle.namelist() if not name.endswith("/")]
        assert len(members) == len(set(members))
        assert all(name.startswith(prefix) and ".." not in Path(name).parts for name in members)
        return {name.removeprefix(prefix): bundle.read(name) for name in members}


def wrap(source, target):
    before = read_bundle(source)
    assert "index.html" in before
    with ZipFile(source) as runtime, ZipFile(target, "w") as upload:
        for member in runtime.infolist():
            wrapped = type(member)(ROOT + member.filename, member.date_time)
            wrapped.create_system = 3
            wrapped.external_attr = 0o100644 << 16
            upload.writestr(wrapped, runtime.read(member), compress_type=ZIP_DEFLATED, compresslevel=6)
    assert read_bundle(target, ROOT) == before


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--r41", type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as directory:
        staging = Path(directory)
        parent = args.r41 or staging / "r41.zip"
        if not args.r41:
            subprocess.run([sys.executable, str(R5.parent / "portrait-r4/build.py"),
                            "--out", str(parent)], check=True, stdout=subprocess.DEVNULL)
        results = {}
        for channel, locale in (("cn", "zh-CN"), ("en", "en")):
            runtime = staging / (channel + ".zip")
            subprocess.run([sys.executable, str(R5 / "build.py"), "--locale", locale,
                            "--r41", str(parent), "--out", str(runtime)], check=True,
                           stdout=subprocess.DEVNULL)
            package = args.out / ("lostship-taptap-r5.2-" + channel + ".zip")
            wrap(runtime, package)
            files = read_bundle(package, ROOT)
            results[channel] = {
                **json.loads(runtime.with_suffix(".json").read_text()),
                "package": package.name,
                "flatRuntimeSha256": checksum(runtime.read_bytes()),
                "packageSha256": checksum(package.read_bytes()),
                "packageBytes": package.stat().st_size,
                "entrypoint": ROOT + "index.html",
                "files": len(files),
                "gameSha256": checksum(files["src/game.js"]),
            }
        cn = read_bundle(args.out / results["cn"]["package"], ROOT)
        en = read_bundle(args.out / results["en"]["package"], ROOT)
        assert cn.keys() == en.keys()
        locale_only = sorted(name for name in cn if cn[name] != en[name])
        assert set(locale_only) == {"index.html", "round5-manifest.json"}
        (args.out / "identity.json").write_text(json.dumps({
            "candidate": "R5.2",
            "channels": results,
            "crossLocaleMemberDifferences": locale_only,
        }, indent=2, ensure_ascii=False) + "\n")
        (args.out / "SHA256SUMS").write_text("".join(
            f"{result['packageSha256']}  {result['package']}\n" for result in results.values()))


if __name__ == "__main__":
    main()
