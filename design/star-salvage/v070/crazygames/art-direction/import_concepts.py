#!/usr/bin/env python3
"""Import the exact concept PNGs, never runtime assets. No Git writes."""
import argparse
import hashlib
import json
import pathlib
import struct
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
MANIFEST = json.loads((HERE / "concept-manifest.json").read_text(encoding="utf-8"))
ROOT = HERE
while not (ROOT / ".git").exists() and ROOT.parent != ROOT:
    ROOT = ROOT.parent
if not (ROOT / ".git").exists():
    raise SystemExit("Run from a repository checkout/worktree")

def validate(data, item):
    assert len(data) == item["bytes"], item["filename"] + ": size mismatch"
    assert data[:8] == b"\x89PNG\r\n\x1a\n", item["filename"] + ": not PNG"
    assert data[12:16] == b"IHDR", item["filename"] + ": missing IHDR"
    assert struct.unpack(">II", data[16:24]) == (item["width"], item["height"]), item["filename"] + ": dimensions mismatch"
    assert hashlib.sha256(data).hexdigest() == item["sha256"], item["filename"] + ": SHA-256 mismatch"
    blob = b"blob " + str(len(data)).encode("ascii") + b"\0" + data
    assert hashlib.sha1(blob).hexdigest() == item["git_blob_sha1"], item["filename"] + ": Git blob mismatch"

def target(item):
    p = HERE / "concepts" / item["filename"]
    assert p.relative_to(ROOT).as_posix() == item["repoPath"], "Manifest path mismatch"
    assert not p.is_symlink() and not p.parent.is_symlink(), "Do not import through symlink"
    return p

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("zip", nargs="?")
    parser.add_argument("--verify-only", action="store_true")
    a = parser.parse_args()
    if a.verify_only:
        assert not a.zip, "Choose ZIP import or --verify-only"
        for item in MANIFEST["files"]:
            validate(target(item).read_bytes(), item)
        print("PASS: 4/4 exact original concept PNGs")
        return
    if not a.zip:
        parser.error("Provide the original image ZIP or --verify-only")
    payload = []
    with zipfile.ZipFile(a.zip) as z:
        for item in MANIFEST["files"]:
            # Only the named paths are read, never extract arbitrary ZIP members.
            name = "concepts/" + item["filename"]
            matches = [m for m in z.infolist() if m.filename == name]
            assert len(matches) == 1, name + ": missing or duplicate"
            assert matches[0].file_size == item["bytes"], name + ": size mismatch"
            data = z.read(matches[0])
            validate(data, item)
            p = target(item)
            if p.exists():
                assert p.read_bytes() == data, str(p) + ": refusing overwrite"
            payload.append((p, data))
    for p, data in payload:
        p.parent.mkdir(parents=True, exist_ok=True)
        if not p.exists():
            with p.open("xb") as f:
                f.write(data)
        print("PASS", p.relative_to(ROOT))
    print("4/4 verified. Review git diff and commit only the concept PNG files.")

if __name__ == "__main__":
    main()
