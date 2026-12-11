"""Overhead EV02 with an independent centerline weapon and two rear thrusters."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, SEAM, DARK = "#11172a", "#23283f", "#3c3f5d"
STEEL, ALLOY, EDGE = "#686f8d", "#a2b3c8", "#d5e2e8"
COPPER, BRASS = "#946852", "#e1ad7e"
CYAN, ICE, AMBER = "#5ccee9", "#c4f4ff", "#ffcd89"


def hull(variant, frame):
    image = Image.new("RGBA", (63, 55))
    d = ImageDraw.Draw(image)
    hunter = variant == "b"
    cap = ("#438aa5", CYAN, ICE)[frame]

    def panel(color, points, side=1):
        d.polygon([(31 + side * x, y) for x,y in points], fill=color)

    panel(INK,[(-5,5),(5,5),(10,16),(11,26),(8,35),(6,46),(-6,46),(-8,35),(-11,26),(-10,16)])
    panel(STEEL,[(-4,7),(4,7),(8,18),(7,31),(4,37),(-4,37),(-7,31),(-8,18)])
    panel(ALLOY,[(-3,8),(3,8),(5,15),(4,18),(-4,18),(-5,15)])
    panel(EDGE,[(-3,8),(3,8),(4,10),(-4,10)])
    panel(DARK,[(-5,28),(5,28),(5,35),(3,42),(-3,42),(-5,35)])
    d.line((29,41,33,41), fill=COPPER, width=2)

    for side in (-1,1):
        panel(DARK,[(8,21),(17,23),(20,31),(16,36),(7,32)],side)
        if hunter:
            panel(INK,[(10,21),(18,15),(28,15),(30,22),(29,33),(25,42),(19,48),(11,48),(10,42),(13,36),(10,31)],side)
            panel(STEEL,[(12,22),(18,17),(27,17),(28,23),(27,32),(23,40),(17,46),(13,46),(12,42),(15,35),(12,31)],side)
            panel(ALLOY,[(13,22),(18,18),(26,18),(27,22),(24,24),(22,22),(17,24),(14,28)],side)
            panel(EDGE,[(15,22),(19,18),(25,18),(24,20),(19,21),(16,24)],side)
            panel(INK,[(14,29),(20,24),(25,24),(25,30),(20,36),(15,36)],side)
            panel(CYAN,[(16,29),(20,26),(23,26),(23,29),(20,32),(16,33)],side)
            panel(cap,[(18,29),(21,27),(22,27),(22,29),(18,31)],side)
            panel(COPPER,[(15,36),(19,35),(24,32),(24,35),(20,38),(16,39)],side)
            panel(SEAM,[(13,41),(17,39),(20,40),(18,45),(14,46)],side)
            panel(cap,[(13,44),(18,43),(17,46),(13,47)],side)
        else:
            panel(INK,[(10,16),(17,13),(27,15),(30,22),(29,36),(27,44),(24,49),(14,49),(11,45),(10,37),(9,28)],side)
            panel(STEEL,[(12,17),(17,15),(26,17),(28,22),(27,35),(25,43),(22,47),(16,47),(13,44),(12,36),(11,28)],side)
            panel(ALLOY,[(13,18),(17,16),(25,18),(27,23),(25,27),(22,25),(18,24),(14,26)],side)
            panel(EDGE,[(15,18),(18,16),(24,18),(24,20),(19,19),(15,21)],side)
            panel(INK,[(14,29),(18,26),(24,27),(26,30),(24,36),(17,36),(13,34)],side)
            panel(CYAN,[(16,30),(19,28),(24,29),(24,33),(20,34),(16,33)],side)
            panel(cap,[(17,30),(20,29),(23,30),(23,31),(19,32),(17,32)],side)
            panel(COPPER,[(14,38),(18,38),(24,36),(25,38),(22,41),(16,41)],side)
            panel(SEAM,[(15,42),(22,42),(24,43),(22,47),(17,47)],side)
            panel(cap,[(16,44),(21,44),(21,46),(17,47)],side)
        d.point((31+side*26, 24),fill=BRASS)
        d.point((31+side*13, 34),fill=EDGE)
    return image


def mount(variant, firing):
    image = Image.new("RGBA", (27, 29))
    d = ImageDraw.Draw(image)
    height = 5 if firing else 3
    d.polygon([(8,11),(12,8),(17,10),(19,16),(17,21),(11,23),(7,19),(6,14)], fill=INK)
    d.polygon([(9,12),(13,10),(17,12),(18,16),(16,20),(11,21),(8,18),(8,14)], fill=DARK)
    d.polygon([(9,12),(13,9),(17,11),(16,14),(11,15)], fill=ALLOY if variant=="a" else COPPER)
    d.polygon([(10,height),(16,height),(17,12),(16,17),(10,17),(9,12)], fill=INK)
    d.rectangle((11,height+1,15,14),fill=STEEL if variant=="a" else COPPER)
    d.line((12,height+1,12,13),fill=EDGE if variant=="a" else BRASS,width=2)
    d.line((11,height+1,15,height+1),fill=AMBER if firing else SEAM)
    d.point((14,18),fill=AMBER)
    return image


def muzzle(frame):
    image = Image.new("RGBA", (19, 31))
    d = ImageDraw.Draw(image)
    if frame == 0:
        d.polygon([(5,16),(7,8),(9,1),(11,8),(13,16),(9,19)], fill="#ba753f")
        d.polygon([(7,16),(9,4),(11,16),(9,18)],fill=AMBER)
        d.line((9,8,9,16),fill="#fff3da",width=2)
    elif frame == 1:
        d.polygon([(8,17),(9,4),(11,16),(9,18)],fill=AMBER)
        d.line((9,9,9,15),fill="#fff3da")
    else:
        d.line((9,8,9,14),fill=BRASS)
        d.point((10,5),fill=AMBER)
    return image


def main():
    for variant in ("a","b"):
        folder = ROOT / "art" / variant
        folder.mkdir(parents=True, exist_ok=True)
        catalog = {}
        sheet(folder,"ev02_hunter",[hull(variant,i) for i in range(3)],(31,23),.58,catalog)
        sheet(folder,"ev02_mount",[mount(variant,i) for i in range(2)],(13,15),.64,catalog)
        sheet(folder,"ev02_flash",[muzzle(i) for i in range(3)],(9,27),.72,catalog)
        for row in catalog.values():
            row["src"] = row["src"].replace("/ev01/", "/ev02/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__ == "__main__":
    main()
