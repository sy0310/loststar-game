"""EV01 A revision cels. The forward fork and the under-hull breech share one mount."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK, DEEP, STEEL, EDGE = "#17172b", "#292944", "#6b658f", "#daccdf"
DARK_COPPER, COPPER = "#795565", "#d4a076"
ENERGY = ("#2a5978", "#56b8d8", "#c7f7ff", "#86def9")
MOUNT = (25,52)


def gun(layer, frame):
    image = Image.new("RGBA",(51,75))
    d = ImageDraw.Draw(image)
    offset = (0,0,-2,2)[frame]

    def shape(color, points, side=1):
        d.polygon([(MOUNT[0]+x*side,y+offset) for x,y in points],fill=color)

    if layer=="fork":
        for side in (-1,1):
            shape(INK,[(4,4),(13,4),(18,9),(17,25),(19,31),(18,36),(12,37),(6,34),(5,22)],side)
            shape(STEEL,[(6,6),(12,6),(16,10),(15,25),(17,31),(15,34),(9,35),(7,32)],side)
            shape(EDGE,[(6,6),(12,6),(15,9),(7,10),(7,22),(6,23)],side)
            shape(DEEP,[(10,10),(15,10),(14,23),(11,25),(10,19)],side)
            shape(ENERGY[frame],[(7,11),(9,10),(9,24),(8,29),(7,27)],side)
            for y in (14,28):
                shape(DARK_COPPER,[(5,y),(16,y-1),(18,y+2),(16,y+5),(6,y+5)],side)
                shape(COPPER,[(6,y),(15,y-1),(16,y+1),(6,y+2)],side)
                d.point((25+side*14,y+2+offset),fill="#f2cfac")
    else:
        shape(INK,[(-12,29),(12,29),(23,37),(24,54),(20,63),(11,71),(-11,71),(-20,63),(-24,54),(-23,37)])
        shape(DEEP,[(-11,31),(11,31),(21,38),(22,54),(18,61),(10,69),(-10,69),(-18,61),(-22,54),(-21,38)])
        shape(STEEL,[(-12,58),(-8,56),(8,56),(12,58),(12,64),(8,67),(-8,67),(-12,64)])
        for side in (-1,1):
            shape(STEEL,[(11,32),(21,38),(22,52),(17,61),(12,62),(10,56)],side)
            shape(DARK_COPPER,[(18,39),(22,39),(23,44),(22,53),(18,57),(15,55),(16,47)],side)
            shape(COPPER,[(18,38),(21,38),(21,41),(18,42),(17,49),(15,49),(15,46)],side)
            for y in (47,51,55):
                shape(ENERGY[frame],[(17,y),(20,y-1),(21,y),(19,y+2),(17,y+2)],side)
            d.point((25+side*17,59+offset),fill=EDGE)
        for y in (60,63,66):
            shape(ENERGY[frame],[(-5,y),(5,y),(4,y+1),(-4,y+1)])
    return image


def spark(frame):
    image=Image.new("RGBA",(49,41))
    d=ImageDraw.Draw(image)
    for sign, skew in ((-1,1),(1,-1)):
        reach=6+3*frame
        tint=("#c0f6ff","#8ce5ff","#78badd","#5486b7")[frame]
        xs=24+skew*2
        ys=20+sign*reach
        d.line([(xs-7,ys-sign),(xs-3,ys),(xs+1,ys-3*sign),(xs+4,ys+2*sign),(xs+8,ys+sign)],fill=tint,width=1)
        d.polygon([(xs+8,ys+sign),(xs+12,ys+2*sign),(xs+9,ys+3*sign)],fill=tint)
        if frame<2:
            d.point((xs+15,ys+3*sign),fill="#f8fbff")
            d.line((xs-4,ys,xs+1,ys-3*sign),fill="#f0fbff")
    if frame<2:
        width=8-2*frame
        d.polygon([(24-width,20),(24,18+frame),(24+width,20),(24,22-frame)],fill="#e9fbff")
    return image


def main():
    folder=ROOT/"art"
    catalog={}
    for identifier,layer in (("ev01_turret","fork"),("ev01_breech","breech")):
        sheet(folder,identifier,[gun(layer,i) for i in range(4)],MOUNT,.72,catalog)
    sheet(folder,"ev01_contact",[spark(i) for i in range(4)],(24,20),.86,catalog)
    (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__ == "__main__":
    main()
