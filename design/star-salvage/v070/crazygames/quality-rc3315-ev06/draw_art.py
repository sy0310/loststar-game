"""Make EV06 UI crops plus native equipment, shell, reaction and contact cels."""
import json
from math import cos, sin, pi, tau
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

DEEP="#151a32"
RECESS="#2b304f"
ALLOY="#655981"
BEVEL="#a898c4"
VIOLET="#45466a"
BLUE="#469fe6"
CYAN="#70e9ed"
ICE="#d6ffff"


def icons(folder,tag):
    source=Image.open(ROOT/"art/source"/f"{tag}.png").convert("RGBA")
    mask=source.getchannel("A").point(lambda value:255 if value>=128 else 0)
    assert mask.getextrema()==(0,255)
    source=source.crop(mask.getbbox())
    for size in (16,24,32,64,96,128):
        guard=max(1,round(size*.06))
        factor=(size-2*guard)/max(source.size)
        raster=source.resize(tuple(round(n*factor) for n in source.size),Image.Resampling.LANCZOS)
        alpha=raster.getchannel("A").point(lambda value:255 if value>=113 else 0)
        metal=raster.convert("RGB").quantize(colors=24 if size<=24 else 48 if size==32 else 96,
                                             dither=Image.Dither.NONE).convert("RGBA")
        metal.putalpha(alpha)
        final=Image.new("RGBA",(size,size))
        final.alpha_composite(metal,((size-metal.width)//2,(size-metal.height)//2))
        final.save(folder/f"reactiveaegis-{size}.png",optimize=True)


def hardware(tag,frame):
    im=Image.new("RGBA",(35,45))
    d=ImageDraw.Draw(im)
    active=("#376183",BLUE,ICE)[frame]
    if tag=="a":
        d.polygon([(9,3),(25,3),(30,9),(29,23),(25,29),(23,40),(11,42),(6,38),
                   (7,26),(4,20),(5,9)],fill=DEEP)
        d.polygon([(11,5),(24,5),(28,10),(26,22),(22,28),(21,39),(12,40),(8,37),
                   (9,25),(6,18),(7,10)],fill=ALLOY)
        d.polygon([(12,6),(24,6),(27,10),(25,15),(10,15),(8,11)],fill=BEVEL)
        d.polygon([(10,17),(25,16),(24,24),(21,27),(12,27),(9,22)],fill=VIOLET)
        d.polygon([(11,29),(22,28),(20,37),(13,38),(10,35)],fill=RECESS)
        d.line([(11,8),(22,8),(24,10)],fill="#d1c4e0",width=2)
        d.line([(12,18),(20,18),(20,23),(13,23)],fill=active,width=2)
        d.line([(13,31),(18,31),(18,35)],fill=active,width=2)
        d.point((10,13),fill="#f0bca4")
        d.point((24,13),fill="#f0bca4")
    else:
        d.polygon([(7,5),(21,3),(28,6),(31,12),(27,20),(28,33),(23,40),(14,42),
                   (5,38),(7,30),(5,21),(3,13)],fill=DEEP)
        d.polygon([(8,7),(21,5),(27,8),(28,12),(25,20),(26,32),(22,38),(15,39),
                   (7,36),(10,30),(7,20),(5,13)],fill=VIOLET)
        d.polygon([(8,8),(20,6),(25,9),(25,13),(22,15),(12,13),(8,17),(6,12)],fill=BEVEL)
        d.polygon([(22,15),(25,19),(23,29),(25,33),(20,37),(15,37),(17,29),(15,23)],fill=ALLOY)
        d.polygon([(12,14),(19,15),(20,19),(16,24),(11,23),(8,20)],fill=RECESS)
        d.line([(9,11),(17,9),(22,10)],fill="#d4c4e1",width=2)
        d.line([(10,19),(13,17),(18,18),(16,21)],fill=active,width=2)
        d.line([(20,26),(19,30),(21,33)],fill=active,width=2)
        d.point((10,31),fill="#f0bca4")
        d.point((25,12),fill="#f0bca4")
    return im


def circle_points(center,radius,from_angle,to_angle,samples):
    return [(round(center+cos(from_angle+(to_angle-from_angle)*i/samples)*radius),
             round(center+sin(from_angle+(to_angle-from_angle)*i/samples)*radius))
            for i in range(samples+1)]


def interpolate(a,b,t):
    return tuple(round(u+(v-u)*t) for u,v in zip(a,b))


def field(tag,frame):
    im=Image.new("RGBA",(91,91))
    d=ImageDraw.Draw(im)
    center=45
    bright=(CYAN,ICE,BLUE)[frame]
    backing=("#2f69a0","#438fbe","#2c619a")[frame]
    if tag=="a":
        corners=circle_points(center,40,-pi/2,-pi/2+tau,6)
        inner=circle_points(center,36,-pi/2,-pi/2+tau,6)
        for i in range(6):
            a,b=corners[i:i+2]
            c,e=inner[i:i+2]
            edge=tuple(interpolate(a,b,t) for t in (.11,.89))
            home=tuple(interpolate(c,e,t) for t in (.17,.83))
            d.polygon([edge[0],edge[1],home[1],home[0]],fill=backing)
            d.line(edge,fill=bright,width=2)
            d.line([interpolate(c,e,.25),interpolate(c,e,.75)],fill=BLUE,width=2)
            d.rectangle((a[0]-1,a[1]-1,a[0]+1,a[1]+1),fill=ICE if frame==1 else BLUE)
    else:
        for i in range(4):
            start=-pi/2+i*pi/2+.13
            stop=start+1.30
            outer=circle_points(center,40,start,stop,14)
            inner=circle_points(center,36,start+.12,stop-.12,10)
            d.line(outer,fill=backing,width=3)
            d.line(outer,fill=bright,width=2)
            d.line(inner,fill=BLUE,width=2)
            for mark in (outer[0],outer[-1]):
                x,y=mark
                d.rectangle((x-1,y-1,x+1,y+1),fill=bright)
    return im


def pulse(tag,frame):
    im=Image.new("RGBA",(225,225))
    d=ImageDraw.Draw(im)
    center=112
    color=(ICE,CYAN,BLUE,"#607fc0")[frame]
    if tag=="a":
        corners=circle_points(center,110,-pi/2,-pi/2+tau,6)
        inner=circle_points(center,101,-pi/2,-pi/2+tau,6)
        for i in range(6):
            a,b=corners[i:i+2]
            c,e=inner[i:i+2]
            start=.08+frame*.045
            stop=1-start
            front=tuple(interpolate(a,b,t) for t in (start,stop))
            d.line(front,fill=color,width=max(1,4-frame))
            d.line((interpolate(c,e,.25+frame*.025),interpolate(c,e,.75-frame*.025)),fill="#478bca",width=2)
            if frame<3:
                d.point(a,fill=ICE)
    else:
        for i in range(4):
            start=i*pi/2+.15+frame*.06
            stop=i*pi/2+1.41-frame*.05
            outer=circle_points(center,110,start,stop,22)
            d.line(outer,fill=color,width=max(1,4-frame))
            d.line(circle_points(center,101,start+.10,stop-.10,16),fill="#478bca",width=2)
            if frame<3:
                d.line((outer[0],outer[2]),fill=ICE)
                d.line((outer[-3],outer[-1]),fill=ICE)
    return im


def impact(tag,frame):
    im=Image.new("RGBA",(33,33))
    d=ImageDraw.Draw(im)
    tint=(ICE,CYAN,BLUE)[frame]
    if tag=="a":
        for sign in (-1,1):
            x=16+sign*(4+frame)
            d.line([(x,9+frame),(x+sign*4,14),(x+sign*4,18),(x,23-frame)],fill=tint,width=2-frame//2)
        if frame==0:
            d.line([(13,17),(20,15)],fill=ICE)
    else:
        for sign in (-1,1):
            x=16+sign*(4+frame)
            d.line([(x,11),(x+sign*3,13),(x+sign*4,17),(x+sign*2,20)],fill=tint,width=2-frame//2)
            d.point((x+sign*6,22-frame),fill=CYAN)
        if frame==0:
            d.point((16,16),fill=ICE)
    return im


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        if (ROOT/"art/source"/f"{tag}.png").exists():
            icons(folder,tag)
        catalog={}
        sheet(folder,"ev06_generator",[hardware(tag,i) for i in range(3)],(17,23),.62,catalog)
        sheet(folder,"ev06_field",[field(tag,i) for i in range(3)],(45,45),1,catalog)
        sheet(folder,"ev06_pulse",[pulse(tag,i) for i in range(4)],(112,112),1,catalog)
        sheet(folder,"ev06_impact",[impact(tag,i) for i in range(3)],(16,16),.78,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/ev06/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
