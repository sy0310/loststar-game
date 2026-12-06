"""Refine the locked formation shape with separate body, weapon and contact cels."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, RECESS, FACET = "#101627", "#252c43", "#48516d"
GUNMETAL, STEEL, ICE = "#6f7e9a", "#adbed0", "#d7e4ea"
COPPER, BRASS = "#a46d57", "#edbf8c"
GLASS, CYAN, CORE = "#205f79", "#6dd7ed", "#e0fcff"
AMBER, HOT = "#ffbe76", "#fff4d4"


def hull(frame):
    image = Image.new("RGBA", (63, 55))
    d = ImageDraw.Draw(image)
    light = (GLASS, CYAN, CORE)[frame]

    def plate(color, points, side=1):
        d.polygon([(31 + side*x, y) for x,y in points], fill=color)

    # Forward sensor wedge and recessed center rail under the independent weapon.
    plate(INK,[(-5,5),(5,5),(9,12),(9,19),(12,24),(10,37),(6,47),(-6,47),(-10,37),(-12,24),(-9,19),(-9,12)])
    plate(FACET,[(-4,7),(4,7),(7,12),(7,18),(4,21),(-4,21),(-7,18),(-7,12)])
    plate(STEEL,[(-4,8),(4,8),(6,12),(4,12),(2,10),(-2,10),(-4,13),(-6,13)])
    plate(RECESS,[(-5,15),(5,15),(5,19),(-5,19)])
    plate(CYAN,[(-3,16),(3,16),(3,17),(-3,17)])
    plate(GUNMETAL,[(-8,24),(8,24),(7,34),(4,42),(-4,42),(-7,34)])
    plate(RECESS,[(-4,29),(4,29),(3,40),(-3,40)])
    d.line((29,36,33,36),fill=COPPER,width=2)
    d.line((29,39,33,39),fill=BRASS)

    for side in (-1,1):
        plate(FACET,[(7,24),(13,20),(17,27),(14,35),(8,34)],side)
        plate(INK,[(9,19),(13,15),(22,13),(28,16),(30,22),(29,36),(26,45),(22,49),(14,49),(11,45),(11,38),(8,32)],side)
        plate(GUNMETAL,[(11,20),(14,17),(22,15),(27,18),(28,22),(27,35),(24,44),(21,47),(15,47),(13,43),(13,37),(10,31)],side)

        # Two distinct armor shelves with a dark gasket before the glass bay.
        plate(STEEL,[(12,21),(15,18),(22,16),(26,19),(27,22),(25,25),(22,23),(17,24),(13,27)],side)
        plate(ICE,[(15,19),(22,16),(24,17),(22,19),(17,20),(14,22)],side)
        plate(FACET,[(11,28),(15,25),(19,24),(23,24),(26,27),(24,31),(19,31),(16,32),(12,34)],side)
        plate(INK,[(13,29),(17,26),(22,25),(25,28),(25,34),(21,37),(15,36),(12,33)],side)
        plate(GLASS,[(15,29),(18,27),(22,27),(23,29),(23,33),(20,35),(16,34),(14,32)],side)
        plate(light,[(16,30),(20,28),(22,29),(22,31),(20,33),(16,33)],side)
        d.point((31+side*20,29),fill=CORE)

        plate(COPPER,[(13,37),(18,37),(23,36),(26,34),(25,38),(22,41),(16,41),(13,39)],side)
        plate(BRASS,[(15,37),(19,37),(24,35),(24,37),(21,38),(16,39)],side)
        plate(RECESS,[(15,42),(22,42),(24,44),(21,48),(16,48),(15,46)],side)
        d.line((31+side*17,44,31+side*21,44),fill=STEEL,width=2)
        d.line((31+side*17,47,31+side*20,47),fill=light)
        d.point((31+side*26,23),fill=BRASS)
        d.point((31+side*13,39),fill=ICE)
    return image


def mount(frame):
    image = Image.new("RGBA",(29,31))
    d = ImageDraw.Draw(image)
    rise = (0,2,1)[frame]
    d.polygon([(8,11),(13,8),(18,9),(21,14),(21,19),(17,23),(11,23),(7,20),(6,15)],fill=INK)
    d.polygon([(9,12),(14,9),(18,11),(19,15),(18,20),(15,22),(11,21),(8,18),(8,14)],fill=FACET)
    d.line([(8,15),(10,11),(12,11)],fill=STEEL,width=2)
    d.line([(17,11),(19,14),(19,17)],fill=COPPER,width=2)
    d.rectangle((10,4+rise,17,16+rise),fill=INK)
    d.polygon([(11,5+rise),(16,5+rise),(17,9+rise),(16,15+rise),(11,15+rise)],fill=GUNMETAL)
    d.line((11,6+rise,11,13+rise),fill=STEEL,width=2)
    d.line((13,6+rise,15,6+rise),fill=HOT if frame else RECESS,width=2)
    d.line((11,11+rise,16,11+rise),fill=BRASS)
    d.point((14,20),fill=AMBER)
    return image


def flash(frame):
    image = Image.new("RGBA",(25,34))
    d = ImageDraw.Draw(image)
    if frame == 0:
        d.polygon([(7,21),(9,15),(11,13),(12,3),(14,13),(16,15),(18,21),(13,25),(11,25)],fill="#c7814e")
        d.polygon([(9,21),(11,16),(12,7),(14,16),(15,21),(12,24)],fill=AMBER)
        d.line((12,11,12,23),fill=HOT,width=2)
        d.line((8,19,16,19),fill=AMBER)
    elif frame == 1:
        d.polygon([(9,21),(11,12),(12,6),(14,11),(15,21),(12,23)],fill=AMBER)
        d.line((12,10,12,21),fill=HOT,width=2)
        d.point((8,12),fill=BRASS)
        d.point((17,14),fill=BRASS)
    else:
        d.line((12,11,12,21),fill=BRASS)
        d.point((12,8),fill=AMBER)
        d.point((15,16),fill=COPPER)
    return image


def lock(frame):
    image = Image.new("RGBA",(43,43))
    d = ImageDraw.Draw(image)
    edge = (18,14,14)[frame]
    for sx in (-1,1):
        for sy in (-1,1):
            x,y = 21+sx*edge,21+sy*edge
            length = (5,7,4)[frame]
            d.line([(x-sx*length,y),(x,y),(x,y-sy*length)],fill=(AMBER,BRASS,COPPER)[frame],width=2)
            if frame==1:
                d.point((x-sx*2,y),fill=HOT)
                d.point((x,y-sy*2),fill=HOT)
    if frame==1:
        d.line((20,4,22,4),fill=BRASS)
    return image


def contact(frame):
    image = Image.new("RGBA",(43,39))
    d = ImageDraw.Draw(image)
    if frame<2:
        d.polygon([(14,19),(19,16),(22,12),(23,17),(28,18),(25,20),(22,24),(21,21),(16,22)],fill=AMBER)
        d.line((18,20,25,18),fill=HOT,width=2)
    for side in (-1,1):
        x,y = 26+frame*2,19+side*(5+frame*3)
        d.line((x-5,y-side*3,x,y),fill=(HOT,AMBER,BRASS,COPPER)[frame],width=2 if frame==0 else 1)
        d.point((x+3,y+side*2),fill=BRASS if frame<2 else COPPER)
        d.point((14+frame,y-side*2),fill=COPPER)
    return image


def main():
    folder = ROOT / "art"
    folder.mkdir(exist_ok=True)
    layers = {}
    for name,paint,count,anchor,scale in (
        ("hunter",hull,3,(31,23),.58), ("mount",mount,3,(14,16),.68),
        ("flash",flash,3,(12,29),.72), ("lock",lock,3,(21,21),.87),
        ("impact",contact,4,(21,19),.82),
    ):
        sheet(folder,"ev02_"+name,[paint(i) for i in range(count)],anchor,scale,layers)
    for name,row in layers.items():
        if name != "ev02_impact":
            row["src"] = row["src"].replace("/ev01/", "/ev02/")
    (folder/"catalog.json").write_text(json.dumps(layers,indent=2)+"\n")


if __name__=="__main__":
    main()
