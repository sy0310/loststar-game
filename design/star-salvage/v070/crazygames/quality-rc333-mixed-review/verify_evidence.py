"""Check the frozen game's identity and the two captured evidence sets."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
BASELINE = ROOT.parent/"quality-rc333-gravity/packages/lostship-v070-rc3.2.13-a.zip"
APPROVED_SHA = "1792ada9e0c14bbdaa37c0c7090e4b9db929c935c3b75478121ddac956d779fc"
GROUPS = {
    "group-1": {"cannon","drone","arc","prism","gravity","repairpod"},
    "group-2": {"missile","blade","shield","prism","gravity","repairpod"},
}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def record_media(media, report):
    rows = {}
    for group in GROUPS:
        video = media/f"{group}.mp4"
        probe = json.loads(subprocess.check_output([
            "ffprobe","-v","error","-show_streams","-show_format","-of","json",str(video)
        ]))
        assert len(probe["streams"]) == 1
        visual = probe["streams"][0]
        assert visual["codec_type"] == "video"
        assert (visual["width"],visual["height"],visual["r_frame_rate"]) == (1280,720,"24/1")
        assert float(probe["format"]["duration"]) == 12
        rows[video.name] = {"sha256":sha(video),"width":1280,"height":720,"fps":24,"seconds":12,"audio":False}
        for width,height in ((1280,720),(821,462)):
            still = media/f"{group}-{width}.png"
            rows[still.name] = {"sha256":sha(still),"width":width,"height":height}
    report.write_text(json.dumps(rows,indent=2)+"\n")


def check():
    assert sha(BASELINE) == APPROVED_SHA
    with ZipFile(BASELINE) as archive:
        assert archive.testzip() is None
        identity = json.loads(archive.read("round5-manifest.json"))
        assert identity["version"] == "0.7.0-rc3.2.13-a"
        assert identity["gravityVisual"] == "pressure"
        assert sum(path.startswith("assets/rc32/") and path.endswith(".png") for path in archive.namelist()) >= 54

    tests = ROOT/"review/tests"
    combat = json.loads((tests/"mixed-run.json").read_text())
    assert combat["build"] == {"version":"0.7.0-rc3.2.13-a","gravityVisual":"pressure"}
    assert combat["fps"] == 24 and combat["totalFrames"] == 288
    assert set(combat["groups"]) == set(GROUPS)
    for group, ids in GROUPS.items():
        case = combat["groups"][group]
        trace = json.loads((tests/f"{group}-trace.json").read_text())
        assert set(case["active"]) == ids and len(ids) == 6
        assert set(trace["active"]) == ids and len(trace["frames"]) == 288
        assert case["initialAlive"] == 38
        assert case["matchingFramesAcrossViewports"] == 288
        assert set(case["iconChecks"]) == {"1280x720","821x462"}
        assert all(row["totalDamage"] > 0 for row in case["attacks"].values())
        assert case["repair"]["total"] > 0
    shield = combat["groups"]["group-2"]["shield"]
    assert shield["blocks"] > 0 and shield["recharged"]["frame"] > shield["firstBlock"]["frame"]

    media = ROOT/"review/media"
    clips = json.loads((tests/"media.json").read_text())
    assert set(clips) == {group+suffix for group in GROUPS for suffix in (".mp4","-1280.png","-821.png")}
    for filename,row in clips.items():
        item = media/filename
        assert sha(item) == row["sha256"], filename
        with item.open("rb") as file:
            header = file.read(24)
        if item.suffix == ".png":
            assert header[:8] == b"\x89PNG\r\n\x1a\n"
            assert struct.unpack(">II",header[16:24]) == (row["width"],row["height"])
        else:
            assert header[4:8] == b"ftyp"
            assert (row["width"],row["height"],row["fps"],row["seconds"],row["audio"]) == (1280,720,24,12,False)
    print("RC3.2.13 A SHA-256 matches, both six-slot captures verified")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--record-media",action="store_true")
    args=parser.parse_args()
    if args.record_media:
        record_media(ROOT/"review/media",ROOT/"review/tests/media.json")
    else:
        check()
