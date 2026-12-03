#!/usr/bin/env python3
"""Mux actual browser compositor frames with their recorded game WebAudio."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def run(*args, **kw):
    return subprocess.run(args, check=True, **kw)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("capture", type=Path, help="Directory with browser run.json")
    parser.add_argument("take", help="Take name in run.json")
    parser.add_argument("output", type=Path)
    n = parser.parse_args()
    assert not n.output.exists(), n.output
    report = json.loads((n.capture / "run.json").read_text())
    take = next(row for row in report["capture"] if row["name"] == n.take)
    source = n.capture / n.take
    offset = take["audioStart"] - take["first"]
    audio_timing = ["-itsoffset", f"{offset:.6f}"] if offset >= 0 else ["-ss", f"{-offset:.6f}"]
    run("ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-n",
        "-safe", "0", "-f", "concat", "-i", str(source / "frames.ffconcat"),
        *audio_timing, "-i", str(source / "audio.webm"),
        "-map", "0:v:0", "-map", "1:a:0", "-vf", "fps=30,format=yuv420p",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-c:a", "aac", "-b:a", "160k",
        "-shortest", "-movflags", "+faststart", str(n.output))
    info = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format",
                          "-of", "json", str(n.output), capture_output=True).stdout)
    video = next(row for row in info["streams"] if row["codec_type"] == "video")
    audio = next(row for row in info["streams"] if row["codec_type"] == "audio")
    assert [video["width"], video["height"]] == [1920, 1080], video
    signal = run("ffmpeg", "-hide_banner", "-i", str(n.output), "-vn", "-af", "volumedetect",
                 "-f", "null", "-", text=True, capture_output=True).stderr
    mean, peak = [line.split(": ")[-1] for line in signal.splitlines()
                  if "mean_volume:" in line or "max_volume:" in line]
    evidence = {
        "source": report["build"], "kind": report["kind"], "qa": report["qa"], "seed": report.get("seed"),
        "file": n.output.name, "sha256": hashlib.sha256(n.output.read_bytes()).hexdigest(),
        "durationSeconds": float(info["format"]["duration"]), "audibleMean": mean, "audioPeak": peak,
        "dimensions": [video["width"], video["height"]], "videoCodec": video["codec_name"],
        "muxFrames": int(video["nb_frames"]), "compositorFrames": take["frames"], "audioCodec": audio["codec_name"],
    }
    print(json.dumps(evidence, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
