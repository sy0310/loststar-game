"""Package review evidence without rebuilding or patching the signed game."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parent
SOURCE=ROOT.parent/"quality-rc346-fu04/packages/lostship-v070-rc3.4.6-b.zip"
GAME_SHA="7e2832d0df44b537e6741ac89714118044d53f4b17373a8e6970128785db14b7"
VERSION="0.7.0-rc3.4.6-b"
NAME="lostship-v070-rc3.4.7-fusion-review.zip"
GROUPS={"gold":2,"orbit":2,"boss":3}


def digest(data):
    return sha256(data).hexdigest()


def payload():
    source=SOURCE.read_bytes()
    assert digest(source)==GAME_SHA
    with ZipFile(SOURCE) as archive:
        assert archive.testzip() is None
        manifest=json.loads(archive.read("round5-manifest.json"))
        assert manifest["version"]==VERSION
        assert manifest["fu01Lightning"]=="gold"
        assert manifest["fu02Refinement"]=="forged-cleaver"
        assert manifest["fu03Presentation"]=="penumbra-armillary"
        assert manifest["fu04Presentation"]=="sanctum-bulwark"
        assert sum(name.startswith("assets/rc32/") and name.endswith(".png") for name in archive.namelist())==126
        for name,checksum in manifest["files"].items():
            assert digest(archive.read(name))==checksum,name

    review=ROOT/"review"
    tests=review/"tests"
    media=json.loads((tests/"media.json").read_text())
    report=json.loads((tests/"film.json").read_text())
    assert report["build"]==VERSION and report["review"]=="RC3.4.7"
    assert set(report["groups"])==set(GROUPS)
    assert len({id for group in report["groups"].values() for id in group["fusions"]})==4
    for name,count in GROUPS.items():
        group=report["groups"][name]
        trace=json.loads((tests/f"{name}-trace.json").read_text())
        receipts=group["receipts"]
        assert sum(row["kind"]=="fusion" for row in receipts)==count
        assert sum(row["kind"]=="evo" for row in receipts)==2*count
        assert all(all(row["missing"]) for row in receipts if row["kind"]=="fusion")
        assert group["crossViewportFrames"]==len(trace["frames"])==264
        assert (review/f"media/{name}-stills.png").is_file()
        for tag,suffix in (("light",".gif"),("821","-821.gif"),("1280","-1280.gif"),("mp4",".mp4")):
            row=media["groups"][name][tag]
            assert abs(row["duration"]-11)<.02
            assert digest((review/f"media/{name}{suffix}").read_bytes())==row["sha256"]
    limit=report["groups"]["boss"]["limit"]
    assert limit["validated"] and len(limit["used"])==6
    assert limit["supportOffered"]==[False,False] and not limit["fusionOffered"]
    assert (review/"media/icons.png").is_file() and (review/"media/near.png").is_file()
    assert digest((review/"media/fresh.mp4").read_bytes())==media["fresh"]["sha256"]
    assert json.loads((tests/"fresh.json").read_text())["runs"][0]["captured"]
    assert json.loads((tests/"review-chrome.json").read_text())["singleGrade"]

    content={"game/"+SOURCE.name:source,"game/SHA256SUMS":f"{GAME_SHA}  {SOURCE.name}\n".encode()}
    for name in ("README.md","capture-mixed.cjs","capture-fresh.cjs","make_media.py","scenes.json","test-review.cjs"):
        content[name]=(ROOT/name).read_bytes()
    for path in sorted(review.rglob("*")):
        if path.is_file():
            content[path.relative_to(ROOT).as_posix()]=path.read_bytes()
    return content


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--verify",action="store_true")
    args=parser.parse_args()
    expected=payload()
    file=ROOT/"packages"/NAME
    if not args.verify:
        file.parent.mkdir(exist_ok=True)
        with ZipFile(file,"x") as archive:
            for name,data in sorted(expected.items()):
                entry=ZipInfo(name,(2026,12,8,0,0,0))
                entry.create_system=3
                entry.external_attr=0o100644<<16
                compression=ZIP_STORED if name.endswith((".zip",".png",".gif",".mp4")) else ZIP_DEFLATED
                archive.writestr(entry,data,compress_type=compression)
    with ZipFile(file) as archive:
        assert archive.testzip() is None and len(archive.namelist())==len(expected)
        assert {name:archive.read(name) for name in archive.namelist()}==expected
    sha=digest(file.read_bytes())
    sums=f"{sha}  {NAME}\n"
    sidecar=file.parent/"SHA256SUMS"
    original=file.parent/"GAME-SHA256SUMS"
    if args.verify:
        assert sidecar.read_text()==sums
        assert original.read_text()==f"{GAME_SHA}  {SOURCE.name}\n"
    else:
        sidecar.write_text(sums)
        original.write_text(f"{GAME_SHA}  {SOURCE.name}\n")
    assert file.stat().st_size<100_000_000
    print(sums,end="")


if __name__=="__main__":
    main()
