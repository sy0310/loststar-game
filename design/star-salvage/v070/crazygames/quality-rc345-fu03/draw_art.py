"""Native top-down pixel cels for the two fusion mechanisms."""
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#151726"
GOLD="#e7aa72"
ALLOYS={
    "a":("#293a4a","#4d7683","#a0bfc2","#d9ece7","#398685","#75d2cd","#defbe9","#89614c"),
    "b":("#3f3048","#82627f","#b398ad","#f0d1d0","#964b70","#e49cb2","#fff0da","#926658"),
}


def transform(cx,cy,heading):
    c,s=math.cos(heading),math.sin(heading)
    return lambda points:[(round(cx+x*c-y*s),round(cy+x*s+y*c)) for x,y in points]


def ring(tag):
    image=Image.new("RGBA",(103,103))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    a=tag=="a"
    for i in range(3 if a else 2):
        tr=transform(51,51,i*(math.tau/(3 if a else 2))+.13)
        def fill(color,points):
            d.polygon(tr(points),fill=color)
        def line(color,points,width=1):
            d.line(tr(points),fill=color,width=width)
        if a:
            fill(INK,[(-33,-26),(-26,-36),(-14,-43),(8,-46),(28,-39),(39,-27),(32,-24),(21,-32),(7,-36),(-13,-34),(-24,-28)])
            fill(shadow,[(-31,-26),(-25,-34),(-14,-41),(8,-44),(27,-37),(37,-28),(32,-26),(22,-34),(8,-38),(-13,-36),(-25,-30)])
            line(steel,[(-30,-27),(-23,-34),(-13,-40),(8,-42),(25,-37),(33,-30)],3)
            line(plate,[(-22,-35),(-13,-40),(6,-42),(16,-40)])
            fill(copper,[(-15,-40),(-10,-43),(-7,-39),(-12,-36)])
            fill(copper,[(20,-39),(28,-36),(30,-32),(23,-34)])
            fill(INK,[(-11,-38),(-9,-44),(0,-49),(9,-43),(11,-37),(7,-28),(-2,-24),(-10,-31)])
            fill(jewel,[(-8,-37),(-7,-43),(0,-47),(7,-42),(8,-37),(5,-30),(-2,-26),(-7,-31)])
            fill(laser,[(-7,-41),(0,-47),(3,-42),(3,-35),(-2,-28),(-7,-32)])
            fill(white,[(0,-47),(3,-41),(2,-38),(-3,-40),(-6,-42)])
            line(shine,[(20,-34),(25,-33),(31,-28)],1)
            line(INK,[(-24,-34),(-22,-31)],1)
            line(GOLD,[(23,-37),(27,-35)],1)
        else:
            fill(INK,[(-42,-11),(-42,-21),(-30,-36),(-14,-44),(12,-44),(27,-39),(41,-26),
                      (44,-17),(36,-10),(30,-16),(29,-24),(19,-32),(10,-35),(-12,-35),(-23,-29),(-34,-17),(-36,-11)])
            fill(shadow,[(-40,-12),(-40,-21),(-29,-35),(-14,-42),(12,-42),(26,-37),(39,-25),
                         (42,-17),(36,-12),(33,-16),(31,-24),(20,-34),(10,-37),(-12,-37),(-24,-31),(-35,-18)])
            line(steel,[(-39,-19),(-28,-33),(-13,-41),(11,-41),(24,-37),(38,-25)],3)
            line(plate,[(-39,-16),(-37,-23),(-30,-31),(-17,-39),(-9,-40)])
            line(shine,[(-26,-32),(-18,-37),(-13,-39)],1)
            line(copper,[(-35,-16),(-30,-22),(-23,-27),(-16,-30),(-7,-33)],2)
            fill(INK,[(12,-45),(21,-47),(30,-45),(36,-36),(38,-26),(32,-21),(23,-24),(17,-32),(8,-37)])
            fill(jewel,[(12,-43),(21,-45),(29,-43),(34,-35),(36,-26),(32,-23),(24,-26),(19,-33),(11,-37)])
            fill(laser,[(12,-43),(22,-45),(26,-40),(24,-36),(29,-29),(24,-27),(19,-34),(12,-37)])
            fill(white,[(14,-43),(22,-45),(27,-42),(26,-40),(22,-41),(18,-39)])
            line(shine,[(34,-33),(36,-27),(33,-24)],2)
            line(GOLD,[(-5,-40),(1,-40),(4,-39)],2)
            for x,y in [(-19,-37),(-29,-29),(4,-38),(36,-18)]:
                line(copper,[(x-1,y+1),(x+2,y-1)],2)
    return image


def iris(tag,frame):
    image=Image.new("RGBA",(59,59))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    a=tag=="a"
    for i in range(3 if a else 4):
        tr=transform(29,29,i*math.tau/(3 if a else 4)+(.1 if a else .52)+frame*.27)
        shift=frame*2
        d.polygon(tr([(-19,-5+shift),(-13,-16+shift),(-2,-20+shift),(9,-17+shift),(7,-12+shift),
                      (-1,-9+shift),(-9,-1+shift),(-13,5+shift)]),fill=INK)
        d.polygon(tr([(-17,-5+shift),(-12,-15+shift),(-2,-18+shift),(7,-16+shift),(6,-13+shift),
                      (-2,-10+shift),(-11,0+shift),(-13,2+shift)]),fill=steel)
        d.line(tr([(-15,-7+shift),(-11,-14+shift),(-2,-18+shift),(5,-16+shift)]),fill=plate,width=2)
        d.line(tr([(-10,-6+shift),(-4,-10+shift),(3,-13+shift)]),fill=laser if frame<2 else white,width=2)
        d.line(tr([(-15,-3+shift),(-11,-4+shift)]),fill=copper,width=2)
    return image


def node(tag,fire):
    image=Image.new("RGBA",(39,45))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    body=[(19,2),(27,6),(32,15),(29,30),(24,38),(19,42),(13,39),(8,33),(5,17),(10,8)]
    if tag=="b":
        body=[(19,2),(27,9),(33,9),(33,25),(30,31),(23,36),(17,41),(12,36),(7,30),(6,19),(10,11)]
    d.polygon(body,fill=INK)
    d.polygon([(19,6),(25,9),(29,17),(27,29),(23,35),(19,38),(13,35),(10,29),(8,17),(12,10)],fill=steel)
    d.polygon([(19,6),(23,14),(22,22),(19,30),(14,23),(14,13)],fill=jewel)
    d.polygon([(19,6),(20,18),(16,23),(14,13)],fill=white if fire else laser)
    d.line([(19,7),(20,14),(19,19)],fill=white)
    for x in (12,25):
        d.line([(x,18),(x+(1 if x<19 else -1),27)],fill=copper,width=3)
        d.line([(x,21),(x,24)],fill=GOLD)
    d.line([(11,28),(15,34),(19,36),(24,32)],fill=plate,width=2)
    return image


def bolt(tag):
    image=Image.new("RGBA",(21,35))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    d.polygon([(10,2),(16,8),(18,18),(10,31),(3,19),(4,9)],fill=shadow)
    d.polygon([(10,3),(15,9),(15,20),(10,26),(5,19),(6,10)],fill=jewel)
    d.polygon([(10,3),(11,14),(10,24),(6,17),(6,11)],fill=laser)
    d.line([(10,4),(10,16)],fill=white,width=2)
    d.line([(6,17),(5,20),(7,25)],fill=plate,width=2)
    if tag=="b":
        d.line([(13,15),(15,19),(13,22)],fill=GOLD,width=2)
    return image


def vane(tag):
    image=Image.new("RGBA",(23,31))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    d.line([(3,23),(8,19),(11,6),(15,18),(20,22)],fill=jewel,width=3)
    d.line([(6,22),(10,16),(11,7),(15,18),(17,20)],fill=laser,width=2)
    d.point((11,7),fill=white)
    return image


def contact(tag,kind):
    image=Image.new("RGBA",(49,49))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    if kind==0:
        d.polygon([(24,6),(28,20),(24,28),(20,20)],fill=laser)
        d.line([(24,8),(24,24)],fill=white,width=2)
        d.line([(14,21),(17,16),(18,15)],fill=laser,width=2)
        d.line([(34,21),(31,16),(30,15)],fill=laser,width=2)
    else:
        d.polygon([(24,16),(30,23),(24,31),(18,24)],fill=jewel)
        d.polygon([(24,19),(28,24),(24,28),(20,24)],fill=white)
        if kind==1:
            d.line([(17,21),(10,15),(8,11)],fill=laser,width=2)
            d.line([(31,26),(38,32),(42,34)],fill=laser,width=2)
        else:
            d.line([(10,32),(17,27),(23,16),(24,10)],fill=laser,width=3)
            d.line([(24,22),(32,18),(38,19)],fill=laser,width=2)
            d.line([(24,21),(25,13),(24,10)],fill=white,width=2)
    return image


def nova(tag,frame):
    image=Image.new("RGBA",(99,99))
    d=ImageDraw.Draw(image)
    shadow,steel,plate,shine,jewel,laser,white,copper=ALLOYS[tag]
    for i in range(3 if tag=="a" else 4):
        tr=transform(49,49,i*math.tau/(3 if tag=="a" else 4)-frame*.19)
        r=(8,19,27,34)[frame]
        d.polygon(tr([(-9,-r+7),(-2,-r-7),(4,-r-3),(8,-r+1),(4,-r+3),(-1,-r+3)]),fill=jewel)
        d.line(tr([(-6,-r+4),(-2,-r-6),(3,-r-3),(6,-r+1)]),fill=laser,width=2)
        if frame < 3:
            d.line(tr([(-5,-r+4),(-2,-r-5),(0,-r-3),(4,-r)]),fill=white,width=2)
            d.line(tr([(7,-r+2),(10,-r+5),(13,-r+8)]),fill=laser,width=2)
            d.point(tr([(-12,-r-3)])[0],fill=white)
        else:
            d.line(tr([(-8,-r-1),(-9,-r-4)]),fill=plate,width=2)
    return image


def icon(img,size):
    mask=img.getchannel("A").point(lambda n:255 if n>=128 else 0)
    img=img.crop(mask.getbbox())
    pad=max(1,round(size*.075))
    scale=(size-2*pad)/max(img.size)
    medium=Image.Resampling.NEAREST if size<=32 else Image.Resampling.LANCZOS
    img=img.resize(tuple(round(n*scale) for n in img.size),medium)
    alpha=img.getchannel("A").point(lambda n:255 if n>=128 else 0)
    img=img.convert("RGB").quantize(colors=34 if size<=32 else 96,dither=Image.Dither.NONE).convert("RGBA")
    img.putalpha(alpha)
    box=Image.new("RGBA",(size,size))
    box.alpha_composite(img,((size-img.width)//2,(size-img.height)//2))
    return box


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(exist_ok=True,parents=True)
        catalog={}
        sheet(folder,"fu03_ring",[ring(tag)],(51,51),.94,catalog)
        sheet(folder,"fu03_iris",[iris(tag,i) for i in range(3)],(29,29),.74,catalog)
        sheet(folder,"fu03_node",[node(tag,i) for i in (0,1)],(19,22),.78,catalog)
        sheet(folder,"fu03_bolt",[bolt(tag)],(10,16),.74,catalog)
        sheet(folder,"fu03_vane",[vane(tag)],(11,15),.85,catalog)
        sheet(folder,"fu03_contact",[contact(tag,i) for i in range(3)],(24,24),.79,catalog)
        sheet(folder,"fu03_nova",[nova(tag,i) for i in range(4)],(49,49),.92,catalog)
        for item in catalog.values():
            item["src"]=item["src"].replace("/ev01/","/fu03/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")
        if "--sprites-only" not in sys.argv:
            with Image.open(ROOT/"art/source"/f"{tag}.png") as image:
                master=image.convert("RGBA")
            assert master.getchannel("A").getextrema()==(0,255)
            for size in (16,24,32,64,96,128):
                icon(ring(tag) if size<=32 else master,size).save(folder/f"eventhorizon-{size}.png",optimize=True)


if __name__=="__main__":
    main()
