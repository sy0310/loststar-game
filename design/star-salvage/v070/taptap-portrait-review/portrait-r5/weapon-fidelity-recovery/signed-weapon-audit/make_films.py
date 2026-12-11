#!/usr/bin/env python3
"""Align 11 seconds of actual canvas output; keep each package's SFX on its own channel."""
import argparse
import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from sources import HERE

BASIC = "historical-w"
EVOLUTION = "historical-e"
FUSION = "historical-f"


def source_group(number):
    return BASIC if number.startswith("W") else EVOLUTION if number.startswith("EV") else FUSION


def source_dir(work, lane, target):
    return work / "final" / lane / "films" / f"{target}-390-844-1-chromium-normal-violet"


def pair(old, new, output, banner):
    # Center equal-size viewports. The accepted portrait safe-area inset makes
    # the new runtime canvas smaller; padding preserves its native pixels.
    filters = ";".join([
        f"[{i}:v]pad=390:876:(ow-iw)/2:32+(844-ih)/2:0x0b0c15[p{i}]" for i in range(2)
    ] + [
        "[p0][p1]hstack=inputs=2[portrait]", "[portrait][4:v]overlay=0:0[v]",
        "[2:a][3:a]join=inputs=2:channel_layout=stereo:map=0.0-FL|1.0-FR[a]",
    ])
    subprocess.run([
        "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
        "-threads", "2", "-filter_complex_threads", "1",
        "-i", str(old), "-i", str(new),
        "-f", "s16le", "-ar", "44100", "-ac", "1", "-i", str(old.with_suffix(".pcm")),
        "-f", "s16le", "-ar", "44100", "-ac", "1", "-i", str(new.with_suffix(".pcm")),
        "-i", str(banner), "-filter_complex", filters, "-map", "[v]", "-map", "[a]", "-t", "11",
        "-c:v", "libx264", "-threads", "2", "-pix_fmt", "yuv420p",
        "-crf", "23", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(output)
    ], check=True)
    streams = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(output)
    ]))["streams"]
    video, sound = streams
    assert video["width"] == 780 and video["height"] == 876 and video["nb_frames"] == "132"
    assert sound["channels"] == 2
    assert float(video["duration"]) == float(sound["duration"]) == 11
    return {"file": output.name, "seconds": 11, "videoFrames": 132, "audioChannels": 2,
            "bytes": output.stat().st_size}


def generate(scratch):
    sources = json.loads((scratch / "sources.json").read_text())
    output = HERE / "media"
    output.mkdir(exist_ok=True)
    (HERE / "evidence").mkdir(exist_ok=True)
    header = Image.new("RGB", (780,32), "#1d2236")
    text = ImageDraw.Draw(header)
    monospace = Path("/System/Library/Fonts/Menlo.ttc")
    font = ImageFont.truetype(str(monospace), 14) if monospace.exists() else ImageFont.load_default()
    text.text((12,7), "SIGNED ARCHIVE  /  SFX LEFT", fill="#f0e6fa", font=font)
    text.text((402,7), "TAPTAP PORTRAIT  /  SFX RIGHT", fill="#f0e6fa", font=font)
    text.line((390,6,390,26),fill="#626284")
    banner = scratch / "comparison-heading.png"
    header.save(banner)
    jobs = []
    for row in sources:
        left = source_dir(scratch, source_group(row["number"]), row["site"])
        right = source_dir(scratch, "current", "signed21-cn")
        for crowd in ("ordinary", "dense"):
            file = f"{row['id']}-{crowd}.mp4"
            jobs.append((left / file, right / file, output / file, banner))
    with ThreadPoolExecutor(max_workers=3) as workers:
        media = list(workers.map(lambda args: pair(*args), jobs))
    (HERE / "evidence/media.json").write_text(json.dumps(media, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch", type=Path)
    generate(parser.parse_args().scratch)
