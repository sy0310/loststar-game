"""Author the compact EV04 B sprite and its native flight/impact cels."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK = "#151525"
SLATE = "#544861"
STEEL = "#97839f"
EDGE = "#dfcfdf"
COPPER = "#995339"
BRASS = "#f0aa74"
HEAT = "#ffd397"
CORE = "#fff4ce"


def body():
    image = Image.new("RGBA", (45, 53))
    pixels = ImageDraw.Draw(image)
    pixels.polygon([(18,5),(26,5),(34,14),(37,24),(36,31),(41,38),(39,44),
                    (33,45),(30,48),(14,48),(11,45),(5,44),(3,38),(8,31),
                    (7,24),(10,14)], fill=INK)
    pixels.polygon([(19,7),(25,7),(32,15),(34,23),(31,26),(13,26),(10,23),
                    (12,15)], fill=SLATE)
    pixels.polygon([(19,8),(25,8),(30,15),(33,22),(30,24),(14,24),
                    (11,22),(14,15)], fill=STEEL)
    pixels.polygon([(19,8),(23,7),(27,11),(25,13),(22,10),(19,11),
                    (15,17),(13,16)], fill=EDGE)
    pixels.line((13,21,31,21), fill="#b7a0b8")
    pixels.polygon([(14,26),(30,26),(33,32),(29,38),(15,38),(11,32)], fill=SLATE)
    pixels.polygon([(16,27),(28,27),(30,30),(28,32),(16,32),(14,30)], fill=STEEL)
    pixels.line((18,27,26,27), fill=EDGE)
    pixels.polygon([(17,34),(27,34),(28,39),(26,43),(18,43),(16,39)], fill="#302639")
    pixels.line((19,35,25,35), fill=STEEL)
    pixels.line((19,38,25,38), fill=SLATE)
    for side in (-1,1):
        def coat(points,color):
            pixels.polygon([(22+x*side,y) for x,y in points], fill=color)
        coat([(12,29),(17,35),(17,42),(11,44),(9,39)], SLATE)
        coat([(13,31),(16,36),(15,38),(12,35)], STEEL)
        coat([(11,36),(15,38),(15,41),(12,42),(10,39)], COPPER)
        coat([(12,37),(14,39),(14,40),(12,40)], BRASS)
        coat([(5,30),(8,30),(9,32),(7,34),(5,33)], COPPER)
        coat([(5,30),(7,30),(8,32),(6,32)], HEAT)
    pixels.rectangle((15,43,29,46), fill=COPPER)
    pixels.line((16,43,28,43), fill=BRASS)
    pixels.line((18,45,26,45), fill=INK)
    pixels.line((20,46,24,46), fill=HEAT)
    return image


def plume(frame):
    image = Image.new("RGBA", (19, 24))
    pixels = ImageDraw.Draw(image)
    end = (15,19,17)[frame]
    pixels.polygon([(4,4),(14,4),(12,10),(9,end),(6,10)], fill="#963d42")
    pixels.polygon([(6,4),(12,4),(11,9),(9,end-3),(7,9)], fill="#ec754b")
    pixels.polygon([(7,4),(11,4),(11,8),(9,12),(7,8)], fill=HEAT)
    pixels.line((9,4,9,8), fill=CORE,width=2)
    if frame != 0:
        pixels.point((9,end+1), fill=BRASS)
    return image


def launch(frame):
    image = Image.new("RGBA", (25, 25))
    pixels = ImageDraw.Draw(image)
    span = (5,6,7)[frame]
    tint = (BRASS,"#d77a58",COPPER)[frame]
    pixels.line((12-span,12,9-frame,13), fill=tint,width=2)
    pixels.line((15+frame,13,12+span,12), fill=tint,width=2)
    pixels.line((12,4+frame,12,17-frame), fill=HEAT if frame else CORE,width=2 if frame==0 else 1)
    pixels.point((10,19+frame), fill=tint)
    pixels.point((14,19+frame), fill=tint)
    return image


def impact(frame):
    image = Image.new("RGBA", (83, 83))
    pixels = ImageDraw.Draw(image)
    center = 41
    # Local asymmetric cracks move outward from the actual contact point.
    rays = [(3,-12),(11,-9),(15,2),(8,11),(-4,14),(-12,8),(-15,-2),(-9,-10)]
    expansion = (.68,1,1.43,1.78,2.12,2.44)[frame]
    for index,(dx,dy) in enumerate(rays):
        length = expansion*(.86+index%3*.12)
        x,y = center+round(dx*length),center+round(dy*length)
        if frame < 3:
            pixels.line((x-dx//3,y-dy//3,x,y), fill=(CORE,HEAT,BRASS)[frame],width=2)
        else:
            pixels.line((x-dx//6,y-dy//6,x,y), fill=(BRASS,COPPER,SLATE)[frame-3])
        if frame<4 and index%2==0:
            pixels.point((x+dx//3,y+dy//3), fill=HEAT)
    if frame<4:
        radius = (8,13,12,8)[frame]
        pixels.polygon([(center-radius,center-2),(center-5,center-7),(center,center-radius),
                        (center+7,center-5),(center+radius,center+1),(center+4,center+7),
                        (center-1,center+radius-2),(center-7,center+5)],
                       fill=(HEAT,"#df7c58","#a55649","#734253")[frame])
    if frame<2:
        pixels.polygon([(32,41),(39,39),(41,34),(44,39),(50,41),(44,44),
                        (41,49),(38,44)],fill=CORE if frame==0 else HEAT)
    return image


def main():
    folder = ROOT / "art"
    catalog = {}
    sheet(folder, "ev04_body", [body()], (22,25), .55, catalog)
    sheet(folder, "ev04_plume", [plume(i) for i in range(3)], (9,4), .57, catalog)
    sheet(folder, "ev04_launch", [launch(i) for i in range(3)], (12,12), .67, catalog)
    sheet(folder, "ev04_impact", [impact(i) for i in range(6)], (41,41), 1, catalog)
    for row in catalog.values():
        row["src"] = row["src"].replace("/ev01/","/ev04/")
    (folder / "catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__ == "__main__":
    main()
