"""Refinish the signed B profile for the actual in-game pixel footprint."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK = "#11172a"
SEAM = "#23283f"
SHADOW = "#3c3f5d"
SLATE = "#626481"
ALLOY = "#9199b4"
EDGE = "#c5d4e1"
COPPER = "#a36d59"
BRASS = "#e3ab76"
GOLD = "#ffc382"
CORE = "#fff1d3"
CYAN = "#53bbd8"
ICE = "#c5f5ff"


def hull(frame):
    """Trim the B panel edges and place the material breaks on the real silhouette."""
    image = Image.new("RGBA", (61, 55))
    d = ImageDraw.Draw(image)
    cap = ("#4c90ab", "#65c8df", ICE)[frame]
    ignition = ("#ab745e", BRASS, CORE)[frame]
    recoil = (0, 1, 3)[frame]

    def plate(color, points, side=1, offset=0):
        d.polygon([(30 + side * x, y + offset) for x, y in points], fill=color)

    # Dark bulkhead under the nose; leave an open channel on both sides farther aft.
    plate(INK, [(-5,5),(5,5),(10,12),(12,24),(9,36),(9,47),(5,51),(-5,51),(-9,47),(-9,36),(-12,24),(-10,12)])
    plate(SLATE, [(-4,8),(4,8),(8,13),(9,23),(5,32),(-5,32),(-9,23),(-8,13)])
    plate(ALLOY, [(-3,10),(3,10),(6,14),(6,20),(3,24),(-3,24),(-6,20),(-6,14)])
    plate(EDGE, [(-3,10),(3,10),(5,13),(2,13),(0,12),(-5,15)])
    plate(SHADOW, [(-6,24),(-3,24),(-2,27),(2,27),(3,24),(6,24),(5,31),(2,34),(-2,34),(-5,31)])
    plate(INK, [(-4,33),(4,33),(6,38),(6,45),(3,48),(-3,48),(-6,45),(-6,38)])
    plate(COPPER, [(-3,38),(3,38),(4,41),(2,44),(-2,44),(-4,41)])
    d.line((28,40,32,40), fill=ignition, width=2)

    for side in (-1, 1):
        # Squared paired gun channels and distinct outer armor shelves.
        plate(INK, [(4,6),(8,6),(10,10),(10,19),(4,19)], side, recoil)
        plate(ALLOY, [(5,7),(8,7),(9,10),(9,16),(5,16)], side, recoil)
        plate(ignition, [(5,8),(7,8),(7,10),(5,10)], side, recoil)
        plate(SHADOW, [(8,22),(16,20),(19,28),(16,34),(7,34)], side)
        plate(INK, [(10,19),(13,13),(21,12),(27,17),(29,26),(29,33),(26,36),(26,44),(22,49),(14,49),(11,44),(11,38),(8,33)], side)
        plate(SLATE, [(12,19),(15,15),(21,14),(26,18),(27,24),(27,32),(24,36),(24,43),(21,47),(15,47),(13,43),(13,37),(10,32)], side)

        plate(ALLOY, [(13,20),(15,16),(21,15),(25,19),(26,24),(23,23),(21,21),(17,22),(14,25)], side)
        plate(EDGE, [(15,17),(21,15),(22,16),(20,18),(16,19),(14,22),(13,22)], side)
        plate(SHADOW, [(20,21),(23,22),(26,26),(26,30),(23,33),(18,34),(14,32),(13,28),(16,24)], side)
        plate(INK, [(17,23),(22,22),(25,25),(25,29),(22,32),(17,33),(14,30),(14,27)], side)
        plate(CYAN, [(16,27),(18,25),(22,24),(24,26),(24,28),(22,29),(17,30),(16,29)], side)
        plate(cap, [(17,27),(22,25),(23,26),(23,27),(21,28),(17,29)], side)
        d.point((30 + side * 20, 26), fill=ICE)

        plate(COPPER, [(13,34),(18,34),(23,32),(26,32),(25,35),(21,37),(17,38),(13,37)], side)
        plate(BRASS, [(15,35),(18,35),(23,33),(25,33),(24,34),(20,36),(16,36)], side)
        plate(SEAM, [(15,39),(18,38),(24,36),(24,42),(21,46),(16,46),(14,43)], side)
        for y in (39, 42):
            d.line((30 + side * 17, y, 30 + side * 21, y-1), fill=ALLOY if y == 39 else cap, width=2)
        d.point((30 + side * 26, 24), fill=BRASS)
        d.point((30 + side * 14, 40), fill=EDGE)
    return image


def muzzle(frame):
    image = Image.new("RGBA", (33, 31))
    d = ImageDraw.Draw(image)
    for side in (-1, 1):
        x = 16 + side * 6
        if frame == 0:
            d.polygon([(x-4,14),(x-2,9),(x,2),(x+2,9),(x+4,14),(x,17)], fill="#c77a51")
            d.polygon([(x-2,13),(x,5),(x+2,13),(x,16)], fill=GOLD)
            d.line((x,7,x,14), fill=CORE, width=2)
            d.point((x+side*3,5), fill=GOLD)
        elif frame == 1:
            d.polygon([(x-2,14),(x,5),(x+2,13),(x,15)], fill=GOLD)
            d.line((x,8,x,13), fill=CORE)
            d.point((x+side*3,3), fill=GOLD)
        else:
            d.line((x,10,x,13), fill=GOLD)
            d.point((x+side*2,8), fill=COPPER)
    return image


def impact(frame):
    image = Image.new("RGBA", (39, 37))
    d = ImageDraw.Draw(image)
    if frame < 2:
        d.polygon([(12,18),(17,16),(19,12),(21,15),(25,15),(22,18),(23,22),(20,21),(17,23),(17,20)], fill=GOLD)
        d.line((17,18,23,17), fill=CORE, width=2)
    for side in (-1, 1):
        x = 23 + frame * 2
        y = 18 + side * (5 + frame * 3)
        d.line((x-4,y-side*3,x,y), fill=(CORE,GOLD,GOLD,COPPER)[frame], width=2 if frame < 2 else 1)
        d.point((x+3,y+side*2), fill=GOLD if frame < 2 else COPPER)
        d.point((15-frame,y-side*2), fill=COPPER)
    return image


def bracket(frame):
    image = Image.new("RGBA", (37, 37))
    d = ImageDraw.Draw(image)
    radius = (15, 13, 13)[frame]
    for sx in (-1,1):
        for sy in (-1,1):
            x, y = 18 + sx * radius, 18 + sy * radius
            d.line([(x-sx*6,y),(x,y),(x,y-sy*6)], fill=("#c88154" if frame == 2 else GOLD), width=2)
            if frame == 1:
                d.point((x-sx*2,y), fill=CORE)
                d.point((x,y-sy*2), fill=CORE)
    return image


def main():
    folder = ROOT / "art"
    folder.mkdir(exist_ok=True)
    catalog = {}
    sheet(folder, "ev02_hunter", [hull(frame) for frame in range(3)], (30,9), .59, catalog)
    sheet(folder, "ev02_flash", [muzzle(frame) for frame in range(3)], (16,16), .66, catalog)
    sheet(folder, "ev02_impact", [impact(frame) for frame in range(4)], (19,18), .78, catalog)
    sheet(folder, "ev02_lock", [bracket(frame) for frame in range(3)], (18,18), .86, catalog)
    lock = catalog["ev02_lock"]
    lock["src"] = lock["src"].replace("/ev01/", "/ev02/")
    (folder / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n")


if __name__ == "__main__":
    main()
