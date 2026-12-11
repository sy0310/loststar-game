#!/usr/bin/env python3
"""Extract exact creator-approved ZIPs and compare the registered weapon members."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from audit import CG, config, load, sha

PINNED = "40ea916be8df697e1a995798d97b95fd6624b927"
BASE = ("rc333-gravity", "3.2.13-a", "1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc")
# The package keys are distinct from the version labels shown during approval.
EVOLVED = [
    ("rc332-ev01", "3.3.2", "0162196d7046be568943d2bdcaa2b0687c076a4d2009fa88a052b7046ed332e8"),
    ("rc336-ev02", "3.3.6", "cccfe9f67e2e137049930023fac454e301497c3a7607726129f42dfcdcb828be"),
    ("rc338-ev03", "3.3.8", "45f996e65772d00f9796ca073cae2a77922eddbc8940f7c28d8332a8c86059e6"),
    ("rc3310-ev04", "3.3.10", "ddf4451cd35c99870b9c59cf8cf1ee5744a1ee4e71e4802da28811de37508039"),
    ("rc3314-ev05", "3.3.14-a", "e9369eb34f77c98a06e6b199925c2e55dc84f11514586ee0aaf17f2f89892462"),
    ("rc3315-ev06", "3.3.15-b", "17039e8d122125070a98da4970533d6ea85e0f4623e3a3b0401bbdb0a3072c46"),
    ("rc3316-ev07", "3.3.16-b", "1afc835652575fc897bbd8500b6704d73a7583cfd23dfa1dce3a22cc1e92d37c"),
    ("rc3318-ev08", "3.3.18-a", "12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d"),
]
FUSED = [
    ("rc342-fu01", "3.4.2-b", "f9a9cc9170914724fca1931bbdcdd59b778c5a3a00026aed34960fb45cc9b987"),
    ("rc344-fu02", "3.4.4-b", "f8038d8f4651249304b16f9e0bd0a5edc6f25f8da04af053a42b53402b4f9567"),
    ("rc345-fu03", "3.4.5-b", "2efb98eca6446dfbc95e15545965cbb8967764b3a4654aab2fe65db078f94c4d"),
    ("rc346-fu04", "3.4.6-b", "7e2832d0df44b537e6741ac89714118044d53f4b17373a8e6970128785db14b7"),
]
BASE_FILMS = [
    "rc321-combat-weapons/review/motion/cannon.mp4",
    "rc321-combat-weapons/review/motion/drone.mp4",
    "rc322-combat-polish/review/motion/arc.mp4",
    "rc324-weapons/review/motion/missile.mp4",
    "rc326-blade-motion/review/media/contact.mp4",
    "rc325-combat-polish/review/media/shield.mp4",
    "rc331-weapons/review/media/prism.mp4",
    "rc333-gravity/review/media/native-a.mp4",
    "rc331-weapons/review/media/repairpod.mp4",
]
REPO = HERE.parents[6]


def git_blob(relative, revision=PINNED):
    return subprocess.check_output(["git", "show", f"{revision}:{relative}"], cwd=REPO)


def extract(files, output):
    for member, data in files.items():
        path = Path(member)
        assert not path.is_absolute() and ".." not in path.parts
        dest = output / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)


def read_sources(scratch=None, unpack=False):
    cg = CG.relative_to(REPO)
    reg = json.loads((CG / "quality-rc349-finish/asset-registry.json").read_text())
    known = {}
    rows = []
    for i, (weapon, (folder, version, digest)) in enumerate(
        zip(reg["weapons"], [BASE] * 9 + EVOLVED + FUSED, strict=True)
    ):
        relative = cg / f"quality-{folder}/packages/lostship-v070-rc{version}.zip"
        if version not in known:
            archive = REPO / relative
            if not archive.exists():
                if scratch is None:
                    raise FileNotFoundError(relative)
                archive = scratch / "archives" / relative.name
                archive.parent.mkdir(parents=True, exist_ok=True)
                if not archive.exists():
                    archive.write_bytes(git_blob(relative))
            assert digests(folder, relative.name) == digest, relative
            known[version] = load(archive, digest)
            if unpack:
                extract(known[version], scratch / "site" / ("rc" + version))
        number = weapon["weaponNumber"]
        if i < 9:
            film = "quality-" + BASE_FILMS[i]
            family_film = f"quality-rc333-mixed-review/review/media/group-{2 if i in (3,4,5) else 1}.mp4"
        else:
            ext = ".mp4" if number.startswith("EV") else "-normal.gif"
            film = f"quality-{folder}/review/media/{number.lower()}{ext}"
            family_film = film
        members = {
            kind: [row["path"] for row in (
                [weapon[kind]] if isinstance(weapon.get(kind), dict) else weapon.get(kind, [])
            )]
            for kind in ("icons", "battleArt", "visualModules", "preview")
        }
        rows.append({
            "id": weapon["id"], "number": number, "name": weapon["name"],
            "approvedDirection": weapon["signedDirection"], "signoff": weapon["signoffCommit"],
            "site": "rc" + version, "version": config(known[version])["version"],
            "sha256": digest, "archive": str(relative),
            "originalFilm": str(cg / film), "signedArchiveFilm": str(cg / family_film),
            "approvalRecord": str(cg / f"quality-{folder}/README.md"),
            "members": members,
        })
    return rows, {"rc" + key: files for key, files in known.items()}


def digests(folder, filename):
    manifest = CG / f"quality-{folder}/packages/SHA256SUMS"
    contents = (manifest.read_text() if manifest.exists()
                else git_blob(manifest.relative_to(REPO)).decode())
    return next(line.split()[0] for line in contents.splitlines() if line.split()[-1] == filename)


def compare(rows, originals, builds):
    for row in rows:
        reference = originals[row["site"]]
        row["files"] = {}
        for kind, items in row["members"].items():
            row["files"][kind] = {
                member: {key: sha(files[member]) if member in files else None
                         for key, files in {"signed": reference, **builds}.items()}
                for member in items
            }
        row["audioEngine"] = {key: sha(files["src/audio-engine.js"])
                              for key, files in {"signed": reference, **builds}.items()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch", type=Path)
    parser.add_argument("--unpack", action="store_true")
    args = parser.parse_args()
    rows, originals = read_sources(args.scratch, args.unpack)
    fixed = HERE.parent / "candidate"
    identity = json.loads((fixed / "identity.json").read_text())
    current = {key: load(fixed / value["file"], value["sha256"]) for key, value in identity.items()}
    compare(rows, originals, current)
    if args.unpack:
        for key, files in current.items():
            extract(files, args.scratch / "site" / ("previous-" + key))
    (args.scratch / "sources.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n")
    for row in rows:
        print(row["number"], row["id"], row["site"],
              {kind: [(name, "missing" if values["cn"] is None else "changed")
                      for name, values in items.items() if values["signed"] != values["cn"]]
               for kind, items in row["files"].items()}, "audio",
              row["audioEngine"]["signed"] == row["audioEngine"]["cn"])
