#!/usr/bin/env python3
"""Synchronize and package screen recordings from the fixed browser fixtures."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

ARMS = (
    "cannon", "drone", "arc", "missile", "blade", "shield", "prism", "gravity", "repairpod",
    "piercebeam", "hunterswarm", "chainstorm", "meteorbarrage", "spiralsaw", "reactiveaegis",
    "kaleidoscope", "collapse", "thunderhive", "blastwheel", "eventhorizon", "ionbastion",
    "mix-rings", "mix-escort",
)
CAPTURE_KEY = "390-844-1-chromium-normal-violet"
DENSITIES = ("ordinary", "dense")


def path_for(runs, folder, build, case):
    return runs / folder / "films" / f"{build}-{CAPTURE_KEY}" / f"{case}.mp4"


def duration(path):
    return float(subprocess.check_output(("ffprobe", "-v", "error", "-show_entries",
        "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)), text=True))


def combine(target, inputs):
    for video in inputs:
        if not video.is_file() or abs(duration(video) - 11.0) > .02:
            raise ValueError(f"Expected an original continuous eleven-second capture: {video}")
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-filter_complex_threads", "1"]
    for video in inputs:
        cmd += ["-i", str(video)]
    filters = [f"[{i}:v]scale=292:660:force_original_aspect_ratio=decrease,pad=292:660:(ow-iw)/2:(oh-ih)/2[v{i}]"
               for i in range(len(inputs))]
    filters.append("".join(f"[v{i}]" for i in range(len(inputs))) + f"hstack=inputs={len(inputs)}[panel]")
    cmd += ["-filter_complex", ";".join(filters), "-map", "[panel]", "-an", "-c:v", "libx264",
            "-threads", "2", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)]
    subprocess.run(cmd, check=True)
    assert abs(duration(target) - 11.0) < .02


def task(args, arm, density):
    case = f"{arm}-{density}"
    inputs = [path_for(args.runs, f"full-{locale}", build, case)
              for locale in ("cn", "en") for build in (f"r52-{locale}", f"vfx2-{locale}")]
    combine(args.out / f"{case}.mp4", inputs)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--references-only", action="store_true")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if not args.references_only:
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(lambda pair: task(args, *pair),
                          [(arm, density) for arm in ARMS for density in DENSITIES]))
    for density in DENSITIES:
        for arm in ("blastwheel", "eventhorizon"):
            case = f"{arm}-{density}"
            references = (["rc3.4.4-b"] if arm=="blastwheel" else ["rc3.4.4-b", "rc3.4.5-b"])
            clips = [path_for(args.runs,"signed-reference",revision,case) for revision in references]
            clips += [path_for(args.runs,"full-cn",revision,case) for revision in ("r52-cn","vfx2-cn")]
            combine(args.out / f"signed-{case}.mp4",clips)
