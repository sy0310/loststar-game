"""Assemble the portable review kit and verify the embedded signed game ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / "quality-rc3318-ev08/packages/lostship-v070-rc3.3.18-a.zip"
GAME_SHA256 = "12488295912c5256040701c69154735db146df1fa02c16d00050773c9f6e887d"
NAME = "lostship-v070-rc3.3.19-evolution-review.zip"
GROUPS = ("line","guard","boss")


def digest(content):
    return sha256(content).hexdigest()


def payload():
    source = SOURCE.read_bytes()
    assert digest(source) == GAME_SHA256
    with ZipFile(SOURCE) as signed:
        assert signed.testzip() is None
        manifest = json.loads(signed.read("round5-manifest.json"))
        assert manifest["version"] == "0.7.0-rc3.3.18-a"
        assert manifest["ev07Presentation"] == "refracting-crown"
        assert manifest["ev08Presentation"] == "three-ram-refined"
        assert len([p for p in signed.namelist() if p.startswith("assets/rc32/") and p.endswith(".png")]) == 102
    review = ROOT/"review"
    media = json.loads((review/"tests/media.json").read_text())["groups"]
    for key in GROUPS:
        required = [f"media/{key}.{ext}" for ext in ("gif","mp4")]
        required += [f"media/{key}-stills.png",f"tests/{key}-trace.json"]
        assert all((review/item).is_file() for item in required)
        trace = json.loads((review/f"tests/{key}-trace.json").read_text())["frames"]
        assert len(trace) == 264
        for ext in ("gif","mp4"):
            asset = (review/f"media/{key}.{ext}").read_bytes()
            assert digest(asset) == media[key][ext]["sha256"]
            assert abs(media[key][ext]["duration"]-11)<.02
    assert (review/"media/icons.png").is_file() and (review/"tests/review-chrome.json").is_file()
    report = json.loads((review/"tests/mixed-chrome.json").read_text())
    assert len(report["groups"]) == 3
    assert {key:len(report["groups"][key]["receipts"]) for key in GROUPS} == {"line":4,"guard":4,"boss":6}
    assert len({row["evolution"] for group in report["groups"].values() for row in group["receipts"]}) == 8
    assert all(group["crossViewportFrames"]==264 for group in report["groups"].values())
    files = {"game/"+SOURCE.name: source,
             "game/SHA256SUMS":f"{GAME_SHA256}  {SOURCE.name}\n".encode()}
    for item in ("README.md","capture-mixed.cjs","scenes.json","make_media.py"):
        files[item] = (ROOT/item).read_bytes()
    for item in sorted(review.rglob("*")):
        if item.is_file():
            files[item.relative_to(ROOT).as_posix()] = item.read_bytes()
    return files


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    verify=parser.parse_args().verify
    expected=payload()
    target=ROOT/"packages"/NAME
    if not verify:
        target.parent.mkdir(exist_ok=True)
        with ZipFile(target,"x") as output:
            for key,content in sorted(expected.items()):
                entry=ZipInfo(key,(2026,12,8,0,0,0))
                entry.create_system=3
                entry.external_attr=0o100644 << 16
                compress=ZIP_STORED if key.endswith((".zip",".png",".gif",".mp4")) else ZIP_DEFLATED
                output.writestr(entry,content,compress_type=compress)
    with ZipFile(target) as output:
        assert output.testzip() is None
        assert len(output.namelist()) == len(expected)
        assert {key:output.read(key) for key in output.namelist()} == expected
    sums=f"{digest(target.read_bytes())}  {target.name}\n"
    sidecar=target.parent/"SHA256SUMS"
    if verify:
        assert sidecar.read_text()==sums
    else:
        sidecar.write_text(sums)
    print(sums,end="")


if __name__=="__main__":
    main()
