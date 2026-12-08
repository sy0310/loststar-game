"""Rasterize the prepared EV07 icons and author the native combat cels."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

DARK = "#21162e"
MECH = "#544466"
EDGE = "#b49cbb"
LIT = "#e5c8db"
PLUM = "#592258"
DEEP = "#8b286b"
PINK = "#e359a8"
HOT = "#ffabc9"
WHITE = "#fff0e3"
COPPER = "#d49a87"
CYAN = "#64c5cb"
SIZES = (16, 24, 32, 64, 96, 128)


def optically_clamp(source, size):
    guard = max(1, round(size * .06))
    factor = (size - 2 * guard) / max(source.size)
    scaled = source.resize(tuple(round(n * factor) for n in source.size), Image.Resampling.LANCZOS)
    mask = scaled.getchannel("A").point(lambda value: 255 if value >= 136 else 0)
    palette = scaled.convert("RGB").quantize(
        colors=20 if size <= 24 else 40 if size == 32 else 96, dither=Image.Dither.NONE
    ).convert("RGBA")
    palette.putalpha(mask)
    final = Image.new("RGBA", (size, size))
    final.alpha_composite(palette, ((size - palette.width) // 2, (size - palette.height) // 2))
    return final


def small_outline(tag):
    """Keep the central spire and mechanical jaws legible at 16 and 24 CSS px."""
    im = Image.new("RGBA", (24, 24))
    d = ImageDraw.Draw(im)
    if tag == "a":
        d.polygon([(5, 19), (3, 14), (4, 8), (9, 4), (11, 6), (15, 2), (18, 6),
                   (20, 8), (21, 15), (18, 19), (13, 22), (7, 22)], fill=DARK)
        d.polygon([(5, 10), (8, 6), (10, 6), (8, 11), (7, 16), (10, 19), (16, 17),
                   (18, 14), (18, 8), (20, 10), (19, 16), (16, 20), (9, 21), (5, 18)], fill=EDGE)
        d.polygon([(9, 15), (10, 9), (15, 3), (17, 9), (15, 15), (12, 18)], fill=DEEP)
        d.polygon([(11, 11), (15, 3), (16, 9), (13, 15), (11, 15)], fill=PINK)
        d.line([(14, 6), (12, 10), (12, 13)], fill=WHITE)
    else:
        d.polygon([(2, 10), (6, 14), (8, 9), (10, 12), (12, 3), (16, 12), (19, 7),
                   (20, 13), (22, 10), (23, 15), (18, 19), (12, 22), (5, 18), (1, 15)], fill=DARK)
        d.polygon([(4, 15), (7, 16), (10, 15), (12, 18), (15, 15), (19, 15),
                   (22, 12), (21, 16), (16, 19), (12, 21), (7, 18)], fill=EDGE)
        d.polygon([(9, 13), (12, 4), (15, 12), (12, 17)], fill=DEEP)
        d.polygon([(12, 5), (13, 12), (12, 15), (10, 12)], fill=PINK)
        d.line([(12, 7), (11, 11)], fill=WHITE)
        d.line([(6, 14), (8, 11), (9, 14)], fill=PINK)
        d.line([(16, 14), (19, 9), (19, 13)], fill=HOT)
    d.point((7, 16), fill=CYAN)
    d.point((16, 16), fill=COPPER)
    return im


def icons(folder, tag):
    source = Image.open(ROOT / "art/source" / f"{tag}.png").convert("RGBA")
    mask = source.getchannel("A").point(lambda value: 255 if value >= 145 else 0)
    assert mask.getextrema() == (0, 255)
    source = source.crop(mask.getbbox())
    for size in SIZES:
        raster = small_outline(tag).resize((size, size), Image.Resampling.NEAREST) if size <= 24 else optically_clamp(source, size)
        raster.save(folder / f"kaleidoscope-{size}.png", optimize=True)


def node(tag, frame):
    im = Image.new("RGBA", (31, 33))
    d = ImageDraw.Draw(im)
    hot, tip = ((PINK, HOT), (HOT, WHITE), (PINK, WHITE))[frame]
    if tag == "a":
        d.polygon([(4, 21), (4, 13), (8, 8), (11, 9), (16, 2), (21, 8), (23, 7),
                   (27, 13), (27, 22), (22, 26), (20, 29), (11, 29), (8, 25)], fill=DARK)
        d.polygon([(5, 14), (8, 10), (11, 11), (9, 16), (10, 20), (14, 23), (19, 23),
                   (23, 18), (23, 12), (25, 13), (25, 21), (20, 27), (12, 28), (6, 23)], fill=MECH)
        d.line([(7, 14), (9, 11), (10, 11)], fill=LIT)
        d.line([(24, 13), (24, 19), (19, 24)], fill=EDGE, width=2)
        d.polygon([(9, 19), (11, 9), (16, 3), (21, 9), (22, 17), (17, 24), (13, 23)], fill=PLUM)
        d.polygon([(11, 17), (12, 10), (16, 4), (16, 14), (13, 21)], fill=hot)
        d.polygon([(16, 4), (21, 10), (20, 17), (16, 21), (16, 13)], fill=DEEP)
        d.line([(15, 6), (13, 10), (13, 15)], fill=tip)
        d.line([(10, 22), (15, 25), (19, 24)], fill=COPPER)
        d.point((8, 20), fill=CYAN)
        d.point((22, 20), fill=CYAN)
    else:
        d.polygon([(2, 14), (5, 9), (7, 14), (10, 13), (15, 1), (21, 12), (24, 8),
                   (29, 13), (28, 21), (24, 25), (19, 26), (15, 30), (7, 25), (3, 21)], fill=DARK)
        d.polygon([(4, 14), (6, 12), (8, 17), (12, 19), (15, 23), (20, 18), (24, 17),
                   (27, 12), (28, 15), (25, 22), (19, 24), (15, 28), (10, 23), (5, 21)], fill=MECH)
        d.line([(5, 15), (7, 19), (11, 21), (15, 25), (21, 20), (25, 19), (27, 15)], fill=EDGE, width=2)
        d.polygon([(11, 15), (15, 3), (20, 13), (17, 21), (14, 22)], fill=PLUM)
        d.polygon([(12, 15), (15, 4), (16, 13), (15, 20)], fill=hot)
        d.polygon([(15, 4), (19, 13), (17, 19), (16, 13)], fill=DEEP)
        d.line([(15, 7), (13, 13), (13, 15)], fill=tip)
        d.line([(7, 16), (9, 13), (10, 16)], fill=hot)
        d.line([(22, 16), (24, 11), (25, 14)], fill=hot)
        d.point((10, 22), fill=COPPER)
        d.point((20, 22), fill=CYAN)
    return im


def projectile(tag, frame):
    im = Image.new("RGBA", (15, 25))
    d = ImageDraw.Draw(im)
    if tag == "a":
        d.polygon([(7, 2), (12, 10), (11, 15), (7, 23), (3, 16), (2, 11)], fill=DEEP)
        d.polygon([(7, 2), (11, 10), (7, 18), (3, 13)], fill=PINK)
        d.polygon([(7, 3), (7, 12), (4, 14), (3, 11)], fill=HOT)
        d.line([(7, 4), (5, 8), (5, 11 + frame)], fill=WHITE, width=2)
        d.point((10, 12), fill=COPPER)
    else:
        d.polygon([(7, 1), (10, 9), (10, 17), (6, 22), (4, 15), (5, 8)], fill=PINK)
        d.line([(7, 3), (7, 11), (6, 15)], fill=WHITE, width=2)
        d.polygon([(1, 12), (4, 10), (3, 17)], fill=HOT)
        d.polygon([(12, 11), (13, 13), (11, 18)], fill=COPPER if frame else HOT)
    return im


def shard(tag, frame):
    im = Image.new("RGBA", (11, 13))
    d = ImageDraw.Draw(im)
    shift = frame if tag == "b" else 0
    d.polygon([(5 + shift, 2), (8 + shift, 5), (5 + shift, 10), (3 + shift, 7)], fill=DEEP)
    d.line([(5 + shift, 3), (4 + shift, 6), (5 + shift, 8)], fill=HOT)
    return im


def event(tag, kind, frame):
    im = Image.new("RGBA", (37, 43))
    d = ImageDraw.Draw(im)
    tone = (WHITE, HOT, PINK, DEEP)[frame]
    center = 18
    if kind == "turn":
        # These are detached optical facets, with their long axis along the real outgoing shot.
        for side in (-1, 1):
            x = center + side * (4 + frame)
            y = 14 - frame * 2 + (2 * side if tag == "b" else 0)
            d.polygon([(x, y), (x + side * 4, y - 5), (x + side * 2, y + 3), (x, y + 5)],
                      fill=PINK if frame < 2 else DEEP)
            d.line([(x, y + 3), (x + side * 3, y - 3)], fill=tone)
            if frame < 3:
                d.point((x + side * 5, y + 2), fill=COPPER)
        if frame < 2:
            d.polygon([(18, 15), (21, 20), (18, 23), (15, 21)], fill=HOT)
            d.point((18, 19), fill=WHITE)
    elif kind == "hit":
        for side in (-1, 1):
            x = center + side * (5 + frame * 2)
            d.line([(x, 22), (x + side * 4, 18 - frame), (x + side * 7, 16 - frame)],
                   fill=tone, width=2 if frame < 2 else 1)
            d.point((x + side * (7 + frame), 24 + frame), fill=COPPER)
        if frame < 2:
            d.polygon([(15, 20), (18, 17), (21, 21), (19, 24), (16, 23)], fill=HOT)
            d.line([(17, 22), (19, 19)], fill=WHITE)
    else:
        for side in (-1, 1):
            x = center + side * (3 + frame)
            d.line([(x, 24), (x + side * 2, 16 - frame), (x + side * 4, 11 - frame * 2)],
                   fill=tone, width=2 if frame == 0 else 1)
            if tag == "b" and frame < 3:
                d.point((x + side * 6, 15 - frame), fill=COPPER)
        if frame < 2:
            d.line([(18, 19), (18, 14), (19, 9)], fill=WHITE, width=2)
    return im


def main():
    for tag in ("a", "b"):
        folder = ROOT / "art" / tag
        folder.mkdir(parents=True, exist_ok=True)
        icons(folder, tag)
        catalog = {}
        sheet(folder, "ev07_node", [node(tag, i) for i in range(3)], (15, 17), .84, catalog)
        sheet(folder, "ev07_crystal", [projectile(tag, i) for i in range(2)], (7, 12), .79, catalog)
        sheet(folder, "ev07_shard", [shard(tag, i) for i in range(2)], (5, 6), .66, catalog)
        for kind in ("launch", "turn", "hit"):
            sheet(folder, f"ev07_{kind}", [event(tag, kind, i) for i in range(4)], (18, 21), .90, catalog)
        for row in catalog.values():
            row["src"] = row["src"].replace("/ev01/", "/ev07/")
        (folder / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n")


if __name__ == "__main__":
    main()
