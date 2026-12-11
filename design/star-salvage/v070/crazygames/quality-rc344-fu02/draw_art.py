"""Rebuild the heavy B cleaver's native pivoted cels and contact atlases."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK = "#171423"
DEEP = "#2c2737"
SLATE = "#535368"
STEEL = "#81899e"
PALE = "#b5c3cd"
EDGE = "#f4ead9"
RUST = "#71342f"
COPPER = "#b45d36"
BRASS = "#e49451"
GOLD = "#ffd081"
HOT = "#fff0b7"
EMBER = "#ee653a"


def blade(cel):
    image = Image.new("RGBA", (81,73))
    d = ImageDraw.Draw(image)

    def plate(color,points):
        d.polygon([(x+40,y+36) for x,y in points],fill=color)

    def seam(color,points,width=1):
        d.line([(x+40,y+36) for x,y in points],fill=color,width=width)

    # Shorter counterblade and slotted fork under the counterweight.
    plate(INK,[(-6,-4),(-20,-3),(-35,7),(-37,16),(-29,14),(-26,25),(-14,22),(-9,16),(0,12)])
    plate(DEEP,[(-7,-2),(-20,-1),(-33,8),(-34,13),(-28,11),(-24,22),(-15,20),(-9,14),(-1,11)])
    plate(STEEL,[(-34,13),(-32,8),(-21,1),(-14,0),(-16,4),(-25,9),(-29,11)])
    plate(PALE,[(-34,13),(-32,8),(-21,1),(-19,1),(-28,8),(-31,11)])
    plate(STEEL,[(-26,14),(-22,12),(-13,10),(-8,11),(-15,19),(-23,22)])
    seam(PALE,[(-25,16),(-23,20),(-17,18),(-14,16)],2)
    seam(COPPER,[(-27,12),(-22,10),(-17,9)],2)
    seam(INK,[(-19,16),(-15,14),(-13,15)])
    # Angled forward cleaver, hooked apex and recessed edge breaks.
    plate(INK,[(-11,-12),(-10,-20),(2,-25),(10,-25),(23,-34),(35,-33),(39,-29),
               (28,-25),(24,-19),(29,-16),(23,-11),(19,-4),(11,-3),(6,5),(-5,10),(-13,3)])
    plate(DEEP,[(-9,-12),(-8,-18),(3,-23),(11,-23),(23,-32),(35,-32),(37,-30),
                (27,-26),(21,-19),(26,-16),(21,-12),(17,-6),(10,-5),(5,3),(-4,8),(-11,2)])
    plate(STEEL,[(-9,-14),(-8,-19),(3,-23),(10,-23),(23,-32),(34,-32),(36,-30),
                 (26,-28),(12,-19),(5,-18),(-2,-12)])
    plate(PALE,[(-8,-16),(-7,-19),(4,-22),(10,-22),(23,-31),(35,-31),
                (26,-29),(12,-20),(5,-20),(-3,-16)])
    seam(EDGE,[(-8,-17),(-6,-19),(4,-22),(10,-22),(23,-31),(34,-31)])
    plate(SLATE,[(11,-20),(22,-27),(26,-27),(20,-21),(19,-17),(11,-15),(6,-15)])
    plate(STEEL,[(9,-19),(19,-25),(22,-25),(17,-20),(12,-17),(6,-16)])
    plate(STEEL,[(16,-13),(23,-16),(24,-15),(20,-12),(16,-7),(10,-7),(8,-5)])
    seam(PALE,[(13,-10),(18,-12),(22,-15)])
    seam(INK,[(11,-22),(12,-20),(13,-19)])
    seam(INK,[(5,-19),(6,-17),(7,-15)])
    # Interlocked jaws open around the armored copper charge cassette.
    plate(INK,[(-13,5),(-13,-8),(-8,-13),(2,-14),(10,-12),(11,-6),(8,1),(6,8),(-7,11)])
    plate(SLATE,[(-12,3),(-12,-7),(-7,-11),(1,-12),(8,-11),(9,-6),(6,1),(4,7),(-7,9)])
    plate(RUST,[(-10,-1),(-9,-6),(-5,-9),(3,-10),(7,-8),(6,-3),(3,3),(-4,5),(-8,3)])
    for x,y in ((-8,-5),(-4,-6),(0,-7),(4,-8)):
        seam(INK,[(x-1,y+5),(x+2,y-2)],4)
        seam(COPPER,[(x-1,y+4),(x+1,y-1)],3)
        seam(BRASS,[(x,y+2),(x+1,y-1)])
    coldness = (COPPER,BRASS,HOT)[cel]
    seam(coldness,[(-10,5),(-5,6),(2,4)],2)
    if cel:
        seam(coldness,[(4,-8),(10,-11),(14,-12)],cel)
        seam(BRASS,[(2,-16),(7,-18)],2)
    # Substantial hollow bearing and four edge fasteners.
    plate(INK,[(-13,10),(-8,5),(1,5),(8,9),(9,15),(4,20),(-4,21),(-11,18)])
    plate(DEEP,[(-11,10),(-7,6),(1,6),(7,10),(8,14),(3,19),(-4,19),(-10,17)])
    seam(STEEL,[(-11,13),(-10,10),(-6,7),(1,7),(6,10)],2)
    seam(COPPER,[(-9,16),(-4,19),(3,19),(6,15)],2)
    plate(INK,[(-7,11),(-3,8),(2,9),(5,13),(2,17),(-3,17),(-7,15)])
    seam(coldness,[(-6,12),(-3,10),(1,10),(4,12)])
    seam(BRASS,[(-5,16),(-1,17),(2,16)])
    for x,y in ((-7,-10),(9,-10),(-9,9),(5,16),(17,-8),(-24,18)):
        seam(PALE,[(x,y),(x+1,y)])
    return image


def cut(cel):
    im = Image.new("RGBA",(73,73))
    d = ImageDraw.Draw(im)
    if cel < 2:
        w = 3 - cel
        path = [(47,9),(39,16),(36,26),(27,34),(28,43),(20,55),(18,61)]
        d.line(path,fill=RUST,width=w+3)
        d.line(path,fill=BRASS,width=w+1)
        d.line([(46,10),(39,17),(36,26),(27,34),(28,42),(21,54)],fill=HOT,width=w)
        d.polygon([(37,29),(43,22),(43,26),(37,33),(32,37),(31,41),(29,40),(32,34)],fill=EDGE)
        d.line([(55,22),(47,28),(43,29)],fill=GOLD,width=2)
        d.line([(25,46),(21,48),(16,55)],fill=GOLD,width=2)
    else:
        d.line([(49,17),(43,23),(39,30)],fill=BRASS,width=2)
        d.line([(27,43),(22,50),(17,53)],fill=BRASS,width=2)
        d.line([(26,30),(20,32),(16,37)],fill=COPPER)
    for x,y in ((12,40),(55,30),(44,19),(22,49)):
        d.line([(x,y),(x+3-cel,y-2)],fill=GOLD if cel<2 else BRASS)
    return im


def ignition(cel):
    im = Image.new("RGBA",(89,89))
    d = ImageDraw.Draw(im)
    if cel < 3:
        n=(8,12,10)[cel]
        d.polygon([(43,44-n),(47,38),(55,37),(44+n,44),(53,48),
                   (53,55),(45,44+n),(38,53),(36,48),(44-n,45),
                   (36,42),(37,36)],fill=(RUST,EMBER,COPPER)[cel])
        d.polygon([(43,37),(45,39),(52,41),(50,45),(53,49),(46,50),(42,52),
                   (39,47),(37,45),(40,40)],fill=BRASS)
        d.polygon([(44,37 if cel==1 else 40),(46,42),(51,44),(47,47),(44,49),(41,46),
                   (39,44),(42,42)],fill=HOT)
        d.rectangle((43,43,45,45),fill=EDGE)
    rays=((-2,-5),(3,-4),(5,-1),(4,3),(1,5),(-4,3),(-5,-2))
    for i,(dx,dy) in enumerate(rays):
        k=(2,3,4,6,7)[cel]-(i%3==1)
        x,y=44+dx*k,44+dy*k
        ink=HOT if cel==1 and i%2==0 else GOLD if cel<4 else COPPER
        d.polygon([(x,y),(x+dx,y+dy),(x+dx//2+1,y+dy//2-1)],fill=ink)
        if 1<=cel<=3 and i%2==0:
            d.line([(x+dx*2,y+dy*2),(x+dx*2+1,y+dy*2+1)],fill=EMBER)
    return im


def main():
    folder=ROOT/"art"
    catalog={}
    sheet(folder,"fu02_blade",[blade(i) for i in range(3)],(39,49),.58,catalog)
    sheet(folder,"fu02_cut",[cut(i) for i in range(3)],(36,36),.87,catalog)
    sheet(folder,"fu02_ignition",[ignition(i) for i in range(5)],(44,44),.91,catalog)
    for row in catalog.values():
        row["src"]=row["src"].replace("/ev01/","/fu02/")
    (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
