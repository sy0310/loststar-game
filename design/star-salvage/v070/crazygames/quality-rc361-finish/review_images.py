"""Arrange only recorded browser screenshots into paired review images."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw

SCENES = (
    ("deep", "ordinary", "DEEP SPACE"),
    ("salvage", "elites", "SALVAGE FIELD"),
    ("station", "weaver", "STATION GRAVEYARD"),
    ("gravity", "ark", "GRAVITY FRONT"),
    ("storm", "judicator", "STORM SECTOR"),
)


def pair(source, scenario, title, width):
    panels = []
    for index, version in enumerate(("before", "after")):
        with Image.open(source / f"{version}-{scenario}.png") as captured:
            ratio = width / captured.width
            panels.append(captured.convert("RGB").resize((width, round(captured.height * ratio)), Image.Resampling.LANCZOS))
    result = Image.new("RGB", (width * 2 + 12, panels[0].height + 51), "#101924")
    draw = ImageDraw.Draw(result)
    for index, panel in enumerate(panels):
        x = 0 if index == 0 else width + 12
        draw.text((x + 14, 15), f"{title}  /  RC3.6.{index}", fill="#ebf4ff")
        result.paste(panel, (x, 45))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    for zone, scene, title in SCENES:
        pair(args.captures / "chrome", scene, title, 768).save(args.output / f"zone-{zone}.webp", quality=92)
    pair(args.captures / "chrome", "dense", "DENSE ENCOUNTER", 768).save(args.output / "dense.webp", quality=92)
    pair(args.captures / "weapons", "swarm", "THUNDERHIVE FORMATION", 768).save(args.output / "mounted.webp", quality=92)


if __name__ == "__main__":
    main()
