"""Prepare the CrazyGames hover previews from recorded RC3.6.2 canvas windows."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import shutil
import subprocess

from PIL import Image, ImageChops, ImageStat

SCENES = (("opening", 6, 4), ("weaver", 9, 4.5), ("ark", 7, 4), ("endless", 4, 4))
COVERS = {"landscape": (1920, 1080), "portrait": (800, 1200), "square": (800, 800)}
FORMATS = {"landscape": (1920, 1080), "portrait": (1080, 1620)}
FPS = 30
COVER_FRAMES = 24


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def probe(path):
    return json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
        "-of", "json", str(path)
    ]))


def make_video(folder, recordings, aspect, width, height):
    image = folder / f"cover-{aspect}.png"
    output = folder / f"preview-{aspect}.mp4"
    args = ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-loop", "1", "-framerate", str(FPS),
            "-i", str(image)]
    for name, _, _ in SCENES:
        args.extend(("-i", str(recordings / f"{name}.webm")))
    filters = [f"[0:v]trim=end_frame={COVER_FRAMES},setpts=PTS-STARTPTS,"
               f"scale={width}:{height}:flags=lanczos,setsar=1,format=yuv420p[cover]"]
    crop = "crop=906:510" if aspect == "landscape" else "crop=340:510:(iw-340)/2:0"
    for index, (_, start, length) in enumerate(SCENES, start=1):
        filters.append(f"[{index}:v]trim=start={start}:duration={length},setpts=PTS-STARTPTS,"
                       f"fps={FPS},{crop},scale={width}:{height}:flags=neighbor,setsar=1,format=yuv420p[v{index}]")
    timeline = "[cover]" + "".join(f"[v{i}]" for i in range(1, len(SCENES)+1))
    filters.append(f"{timeline}concat=n={len(SCENES)+1}:v=1:a=0[out]")
    args.extend(("-filter_complex_threads", "2", "-filter_complex", ";".join(filters), "-map", "[out]",
                 "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-threads", "3",
                 "-movflags", "+faststart", str(output)))
    subprocess.run(args, check=True)
    evidence = probe(output)
    assert evidence["streams"] == [{"codec_type": "video", "width": width, "height": height}]
    assert 15 <= float(evidence["format"]["duration"]) <= 20
    assert output.stat().st_size <= 50_000_000
    first = folder / ".first-frame.png"
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(output),
                    "-frames:v", "1", str(first)], check=True)
    with Image.open(first) as frame, Image.open(image) as cover:
        actual = frame.convert("RGB").resize((192, 192))
        expected = cover.convert("RGB").resize((192, 192))
        mean_error = max(ImageStat.Stat(ImageChops.difference(actual, expected)).mean)
    first.unlink()
    assert mean_error < 6
    return {"file": output.name, "bytes": output.stat().st_size, "sha256": digest(output),
            "coverMatchMeanChannelError": round(mean_error, 3), **evidence}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("recordings", type=Path)
    cli.add_argument("listing", type=Path)
    args = cli.parse_args()
    captures, folder = args.recordings, args.listing
    session = json.loads((captures / "session.json").read_text())
    assert session["build"] == "0.7.0-rc3.6.2"
    assert session["final"]["bosses"] >= 4 and session["final"]["phase"] == "endless"
    report = {"build": session["build"], "seed": session["seed"], "playbackSpeed": 1,
              "mode": "Standard normal new voyage, real-time selected windows",
              "covers": {}, "captureCuts": [], "outputs": {}, "screenshots": []}
    for aspect, size in COVERS.items():
        p = folder / f"cover-{aspect}.png"
        with Image.open(p) as im:
            assert im.size == size
        report["covers"][aspect] = {"file": p.name, "pixels": list(size), "sha256": digest(p)}
    for name, start, seconds in SCENES:
        media = captures / f"{name}.webm"
        report["captureCuts"].append({"source": media.name, "inSeconds": start, "duration": seconds,
                                     "sourceSha256": digest(media)})
    for aspect, (width, height) in FORMATS.items():
        report["outputs"][aspect] = make_video(folder, captures, aspect, width, height)
    for original, export in (("time-60","screenshot-opening"),("time-300","screenshot-boss"),
                             ("last","screenshot-endless")):
        source = captures / (original + ".png")
        output = folder / (export + ".png")
        shutil.copyfile(source, output)
        with Image.open(output) as picture:
            report["screenshots"].append({"file":output.name,"pixels":list(picture.size),"sha256":digest(output)})
    (folder / "media.json").write_text(json.dumps(report,indent=2)+"\n")


if __name__ == "__main__":
    main()
