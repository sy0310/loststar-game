"""Build and verify the RC3.1 review candidate over the exact RC3 review ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[4]
BUILDER = Path("prototypes/salvage-survivor-demo/international/crazygames-rc31-build.cjs")
BASELINE = HERE.parent / "quality-rc3-ui/packages/lostship-v070-rc3.zip"
PARENT = "f462a8ab927f2871bedbe8d33c32d1145d4fea8de46a036fbc27092e5984e6cf"
PACKAGES = HERE / "packages"
TARGET = PACKAGES / "lostship-v070-rc3.1.zip"
UPDATED = {"index.html", "src/rc3-ui.js", "round5-manifest.json"}
ADDED = "src/rc31.css"


def digest(data):
    return sha256(data).hexdigest()


def runtime_identity(index):
    return json.loads(re.search(rb"window\.SurvivorBuild = (\{[^\n]+\});", index)[1])


def build(baseline, source, output, commit):
    with TemporaryDirectory(prefix="lostship-rc31-build-") as tmp:
        tree = Path(tmp)
        baseline.extractall(tree)
        subprocess.run(["node", source / BUILDER, tree, commit], check=True)
        manifest_path = tree / "round5-manifest.json"
        manifest = json.loads(manifest_path.read_text())
        manifest.update(runtime_identity((tree / "index.html").read_bytes()))
        for name in sorted((UPDATED - {"round5-manifest.json"}) | {ADDED}):
            manifest["files"][name] = digest((tree / name).read_bytes())
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
        with ZipFile(output, "x", ZIP_DEFLATED, compresslevel=9) as archive:
            for file in sorted(tree.rglob("*")):
                if file.is_file():
                    entry = ZipInfo(file.relative_to(tree).as_posix(), (2026, 12, 4, 0, 0, 0))
                    entry.create_system = 3
                    entry.external_attr = 0o100644 << 16
                    archive.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)


def inspect(baseline):
    with ZipFile(TARGET) as archive:
        names = archive.namelist()
        previous = set(baseline.namelist())
        assert archive.testzip() is None and len(names) == len(set(names))
        assert set(names) == previous | {ADDED}
        for name in sorted(previous - UPDATED):
            assert archive.read(name) == baseline.read(name), name
        summed = sum(info.file_size for info in archive.infolist())
        assert summed < 20_000_000, summed
        identity = runtime_identity(archive.read("index.html"))
        original = runtime_identity(baseline.read("index.html"))
        identity_fields = {"version", "review", "baseline", "commit", "parentSha256"}
        assert {k: v for k, v in identity.items() if k not in identity_fields} == {
            k: v for k, v in original.items() if k not in identity_fields
        }
        assert identity["version"] == "0.7.0-rc3.1"
        assert identity["review"] == "RC3.1" and identity["parentSha256"] == PARENT
        assert identity["baseline"] == "7ba3495" and not identity["dirty"]
        manifest = json.loads(archive.read("round5-manifest.json"))
        assert all(manifest[k] == v for k, v in identity.items())
        for name, expected in manifest["files"].items():
            assert digest(archive.read(name)) == expected, name
        return {"file": TARGET.name, "sha256": digest(TARGET.read_bytes()), "bytes": TARGET.stat().st_size,
                "uncompressedBytes": summed, "unchangedParentEntries": len(previous - UPDATED), "build": identity}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    parser.add_argument("--rebuild", type=Path, help="Worktree checked out at the recorded source commit")
    args = parser.parse_args()
    assert digest(BASELINE.read_bytes()) == PARENT
    index, sums = PACKAGES / "identity.json", PACKAGES / "SHA256SUMS"
    with ZipFile(BASELINE) as baseline:
        if not args.verify:
            assert not subprocess.check_output(["git", "status", "--porcelain"], cwd=REPO)
            commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO, text=True).strip()
            PACKAGES.mkdir(exist_ok=True)
            build(baseline, REPO, TARGET, commit)
        record = inspect(baseline)
        checksum = f"{record['sha256']}  {record['file']}\n"
        commit = record["build"]["commit"]
        subprocess.run(["git", "merge-base", "--is-ancestor", commit, "HEAD"], cwd=REPO, check=True)
        if args.verify:
            assert record == json.loads(index.read_text()) and checksum == sums.read_text()
        else:
            index.write_text(json.dumps(record, indent=2) + "\n")
            sums.write_text(checksum)
        if args.rebuild:
            source = args.rebuild.resolve()
            assert subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip() == commit
            with TemporaryDirectory(prefix="lostship-rc31-verify-") as tmp:
                rebuilt = Path(tmp) / TARGET.name
                build(baseline, source, rebuilt, commit)
                # zlib can vary across hosts. Compare unpacked bytes on CI.
                with ZipFile(TARGET) as frozen, ZipFile(rebuilt) as duplicate:
                    assert frozen.namelist() == duplicate.namelist()
                    for name in frozen.namelist():
                        assert frozen.read(name) == duplicate.read(name), name
    print(checksum, end="")


if __name__ == "__main__":
    main()
