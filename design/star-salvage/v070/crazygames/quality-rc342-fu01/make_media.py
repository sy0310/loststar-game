"""Make synchronized review media from the existing FU01 Chromium capture harness."""
import argparse
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / "review/media"
TAGS = (("a", "RC3.4.1 B · 紫色跳链"), ("b", "RC3.4.2 B · 金色跳链"))
CROP = (176, 40, 732, 486)
PANEL = (448, 360)
STILLS = {"film": 74, "dense": 95}


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)


def compose(capture, output):
    font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Unicode.ttf", 18)
    base = Image.new("RGB", (920, 402), "#111925")
    for column, (_, title) in enumerate(TAGS):
        ImageDraw.Draw(base).text((8 + column * 456, 5), title, font=font, fill="#f1f5fd")
    for job, still in STILLS.items():
        name = "normal" if job == "film" else "dense"
        folder = output / name
        folder.mkdir(parents=True, exist_ok=True)
        for index in range(264):
            panel = base.copy()
            for column, (tag, _) in enumerate(TAGS):
                with Image.open(capture / job / tag / f"{index:04d}.png") as frame:
                    game = frame.convert("RGB").crop(CROP)
                    panel.paste(game.resize(PANEL, Image.Resampling.NEAREST), (8 + column * 456, 34))
            panel.save(folder / f"{index:04d}.png", compress_level=0)
            if index == still:
                panel.save(MEDIA / f"fu01-{name}.png", optimize=True)
        ffmpeg("-framerate", 24, "-i", folder / "%04d.png", "-filter_complex_threads", 2, "-filter_complex",
               "fps=20,split[i][j];[i]palettegen=max_colors=128:stats_mode=diff[p];"
               "[j][p]paletteuse=dither=none:diff_mode=rectangle",
               "-loop", 0, MEDIA / f"fu01-{name}.gif")
    ffmpeg("-framerate", 24, "-i", capture / "film/b/%04d.png", "-an",
           "-vf", "scale=640:360:flags=neighbor", "-c:v", "libx264", "-preset", "fast", "-crf", 20,
           "-threads", 2, "-pix_fmt", "yuv420p", "-movflags", "+faststart",
           ROOT / "previews/thunderhive-gold.mp4")


def protected(capture):
    probes = ("baseDrone", "hunter", "chain", "protected", "blastwheel", "eventhorizon", "ionbastion")
    entries = [tuple(capture / "probe" / f"{tag}-{probe}.png" for tag, _ in TAGS) for probe in probes]
    entries.extend(tuple(capture / job / tag / "0018.png" for tag, _ in TAGS) for job in STILLS)
    results = []
    for paths in entries:
        with Image.open(paths[0]) as old, Image.open(paths[1]) as new:
            assert old.size == new.size
            assert ImageChops.difference(old.convert("RGB"), new.convert("RGB")).getbbox() is None, paths
        results.append({"capture": str(paths[0].relative_to(capture)), "differentPixels": 0})
    (ROOT / "review/tests/protected-pixels.json").write_text(json.dumps(results, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("capture", type=Path)
    parser.add_argument("scratch", type=Path)
    args = parser.parse_args()
    compose(args.capture, args.scratch)
    protected(args.capture)
