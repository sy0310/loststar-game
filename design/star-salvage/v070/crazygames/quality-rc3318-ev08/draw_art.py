"""Prepare EV08 A revised UI and native pixel cels."""
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

SIZES = (16, 24, 32, 64, 96, 128)
INK = "#201329"
VOID = "#100b1d"
PURPLE = "#4d355c"
ALLOY = "#795482"
SEAM = "#b68cae"
PLUM = "#7b474d"
COPPER = "#be7052"
GOLD = "#f3a568"
EDGE = "#ffd79d"
LILAC = "#d5a1e1"
WHITE = "#fff1d9"


def polar(center, radius, sides, clock=0):
    return [(round(center + math.cos(clock + math.tau*i/sides)*radius),
             round(center + math.sin(clock + math.tau*i/sides)*radius)) for i in range(sides)]


def turned(draw, polygons, center, angle):
    sine, cosine = math.sin(angle), math.cos(angle)
    for fill, points in polygons:
        draw.polygon([(round(center + x*cosine-y*sine), round(center + x*sine+y*cosine))
                      for x,y in points], fill=fill)


def piston(tip, inward):
    q = -23 + inward
    return [
        (INK,[(-13,-35),(-7,-42),(7,-42),(13,-35),(12,-21),(8,-18),(-8,-18),(-12,-23)]),
        (PLUM,[(-11,-34),(-6,-40),(6,-40),(11,-34),(10,-23),(7,-20),(-7,-20),(-10,-24)]),
        (COPPER,[(-10,-33),(-6,-38),(6,-38),(10,-34),(9,-26),(6,-24),(-7,-24),(-9,-27)]),
        (GOLD,[(-8,-35),(-5,-39),(5,-39),(9,-35),(7,-32),(-7,-32)]),
        (EDGE,[(-8,-34),(-5,-37),(5,-37),(7,-35),(4,-34),(-5,-34)]),
        (PURPLE,[(-7,-32),(7,-32),(6,-27),(4,-24),(-4,-24),(-6,-26)]),
        (ALLOY,[(-5,-31),(5,-31),(4,-27),(-4,-27)]),
        (INK,[(-6,-30),(6,-30),(6,q),(4,q+6),(0,q+8),(-4,q+6),(-6,q)]),
        (COPPER,[(-5,-29),(5,-29),(4,q+3),(0,q+6),(-4,q+3)]),
        (tip,[(-2,-28),(2,-28),(2,q+2),(0,q+5),(-2,q+2)]),
        (EDGE,[(-8,-29),(-7,-29),(-7,-27),(-8,-27)]),
        (GOLD,[(7,-29),(8,-29),(8,-27),(7,-27)]),
    ]


def core(frame):
    side = 93
    center = side // 2
    im = Image.new("RGBA", (side, side))
    d = ImageDraw.Draw(im)
    tip = (GOLD, EDGE, EDGE, WHITE, LILAC)[frame]
    # The dark throat has room around it and each outer mechanism is visibly separate.
    for radius,color in ((26,INK),(24,PURPLE),(22,ALLOY),(19,SEAM),(17,PURPLE),
                         (15,"#8e527d"),(13,"#532b5d"),(10,VOID)):
        d.polygon(polar(center,radius,9,math.pi/6),fill=color)
    for jaw in range(3):
        angle=jaw*math.tau/3
        turned(d,[
            (INK,[(-19,-13),(-16,-22),(-11,-29),(11,-29),(16,-22),(19,-13),
                  (14,-8),(7,-14),(-7,-14),(-14,-8)]),
            (ALLOY,[(-18,-14),(-15,-22),(-10,-27),(10,-27),(15,-22),(18,-14),
                    (14,-11),(9,-17),(-9,-17),(-14,-11)]),
            (SEAM,[(-17,-15),(-15,-21),(-11,-24),(-9,-23),(-13,-20),(-14,-15)]),
            (PURPLE,[(17,-15),(15,-21),(11,-24),(9,-23),(13,-20),(14,-15)]),
        ],center,angle)
        turned(d,piston(tip,(0,2,2,4,5)[frame]),center,angle)
    d.line([(center-8,center-4),(center-5,center-7),(center-1,center-8)],fill=LILAC)
    d.line([(center+9,center+3),(center+6,center+7),(center+2,center+8)],fill="#8e527d")
    return im


def focus(frame):
    im=Image.new("RGBA",(113,113))
    d=ImageDraw.Draw(im)
    center=56
    width=(8,10,8,7,5)[frame]
    depth=(49,49,48,30,17)[frame]
    light=(COPPER,GOLD,EDGE,WHITE,LILAC)[frame]
    for jaw in range(3):
        turned(d, [
            (INK,[(-width-2,-depth+5),(-width,-depth),(width,-depth),(width+2,-depth+5),
                  (width,-depth+7),(width-1,-depth+3),(-width+1,-depth+3),(-width,-depth+7)]),
            (light,[(-width-1,-depth+5),(-width+1,-depth+1),(width-1,-depth+1),(width+1,-depth+5),
                    (width-1,-depth+5),(width-2,-depth+3),(-width+2,-depth+3),(-width+1,-depth+5)]),
        ],center,jaw*math.tau/3)
    if frame==3:
        d.rectangle((center-1,center-1,center+1,center+1),fill=WHITE)
    return im


def flow(frame):
    im=Image.new("RGBA",(21,18))
    d=ImageDraw.Draw(im)
    d.polygon([(3,11),(10,3),(17,11),(14,14),(10,9),(6,14)],fill=PLUM)
    d.line([(5,11),(10,5),(15,11)],fill=(EDGE,LILAC)[frame],width=2)
    d.point((10,5),fill=WHITE)
    return im


def seal(frame):
    im=Image.new("RGBA",(99,99))
    d=ImageDraw.Draw(im)
    center=49
    radius=(42,31,23,14,6)[frame]
    light=(EDGE,WHITE,LILAC,COPPER,PLUM)[frame]
    for jaw in range(3):
        turned(d,[
            (PURPLE,[(-12,-radius),(-4,-radius-4),(5,-radius-4),(12,-radius),(5,-radius+8),(-5,-radius+8)]),
            (light,[(-9,-radius),(-4,-radius-2),(5,-radius-2),(9,-radius),(2,-radius+6),(-2,-radius+6)]),
        ],center,jaw*math.tau/3)
    d.polygon(polar(center,max(2,8-frame),6),fill=VOID)
    if frame<3:
        d.point((center,center),fill=WHITE)
    return im


def icon(source,size):
    if size<=24:
        small=core(3)
        small=small.crop(small.getbbox())
        small.thumbnail((size-2,size-2),Image.Resampling.NEAREST)
    else:
        edge=max(2,round(size*.055))
        scale=(size-2*edge)/max(source.size)
        sample=source.resize(tuple(round(side*scale) for side in source.size),Image.Resampling.LANCZOS)
        alpha=sample.getchannel("A").point(lambda value:255 if value>=134 else 0)
        small=sample.convert("RGB").quantize(colors=64 if size==32 else 96,
            dither=Image.Dither.NONE).convert("RGBA")
        small.putalpha(alpha)
    output=Image.new("RGBA",(size,size))
    output.alpha_composite(small,((size-small.width)//2,(size-small.height)//2))
    return output


def main():
    folder=ROOT/"art"
    if "--sprites-only" not in sys.argv:
        source=Image.open(folder/"source"/"collapse.png").convert("RGBA")
        opacity=source.getchannel("A").point(lambda value:255 if value>=138 else 0)
        assert opacity.getextrema()==(0,255)
        source=source.crop(opacity.getbbox())
        for size in SIZES:
            icon(source,size).save(folder/f"collapse-{size}.png",optimize=True)
    catalog={}
    sheet(folder,"ev08_core",[core(i) for i in range(5)],(46,46),1,catalog)
    sheet(folder,"ev08_focus",[focus(i) for i in range(5)],(56,56),1,catalog)
    sheet(folder,"ev08_flow",[flow(i) for i in range(2)],(10,9),1,catalog)
    sheet(folder,"ev08_seal",[seal(i) for i in range(5)],(49,49),1,catalog)
    for row in catalog.values():
        row["src"]=row["src"].replace("/ev01/","/ev08/")
    (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
