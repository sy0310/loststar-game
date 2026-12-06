"""Finish W02-derived icon cutouts and draw independent EV02 overhead animation cels."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK, DEEP, STEEL, EDGE = "#15162d","#302947","#776594","#d6bede"
COPPER, GOLD, SHADOW = "#a06a61","#dfaa75","#53446e"
CYAN, ICE = "#3dbad9","#c3f8ff"


def icon(master,folder,variant):
    alpha=master.getchannel("A")
    master=master.crop(alpha.point(lambda n:255 if n>=128 else 0).getbbox())
    for size in (16,24,32,64,96,128):
        padding=max(1,round(size*.065))
        factor=(size-2*padding)/max(master.size)
        scaled=master.resize(tuple(round(axis*factor) for axis in master.size),Image.Resampling.LANCZOS)
        alpha=scaled.getchannel("A").point(lambda n:255 if n>=117 else 0)
        indexed=scaled.convert("RGB").quantize(
            colors=28 if size<=24 else 44 if size<=32 else 96,dither=Image.Dither.NONE).convert("RGBA")
        indexed.putalpha(alpha)
        out=Image.new("RGBA",(size,size))
        out.alpha_composite(indexed,((size-indexed.width)//2,(size-indexed.height)//2))
        if size<=32:
            # Repair tiny lamp highlights using actual cyan source pixels in each half.
            marks=ImageDraw.Draw(out)
            for side in (0,1):
                valid=[]
                for y in range(size):
                    for x in range(side*size//2,(side+1)*size//2):
                        r,g,b,a=out.getpixel((x,y))
                        if a and b>r+28 and g>r+20:
                            valid.append((g+b,x,y))
                if valid:
                    _,x,y=max(valid)
                    marks.point((x,y),fill=ICE if variant=="a" else "#ffe0ab")
        out.save(folder/f"hunterswarm-{size}.png",optimize=True)


def hull(variant,frame):
    is_arc=variant=="a"
    width,height=(59,58) if is_arc else (61,55)
    center=width//2
    image=Image.new("RGBA",(width,height))
    d=ImageDraw.Draw(image)
    bright=("#256985",CYAN,ICE)[frame]
    beacon=("#9d6e5d","#f0ae65","#ffdf9b")[frame]
    def paint(color,points,side=1,dy=0):
        d.polygon([(center+side*x,y+dy) for x,y in points],fill=color)

    paint(INK,[(-9,13),(-4,7),(4,7),(9,13),(12,24),(11,41),(8,49),(4,52),(-4,52),(-8,49),(-11,41),(-12,24)])
    paint(DEEP,[(-7,15),(-3,11),(3,11),(7,15),(9,26),(8,41),(6,48),(-6,48),(-8,41),(-9,26)])
    paint(STEEL,[(-7,20),(-3,13),(3,13),(7,20),(7,34),(4,38),(-4,38),(-7,34)])
    paint(EDGE,[(-4,16),(0,12),(4,16),(5,19),(2,17),(-3,18)])
    paint(SHADOW,[(-7,30),(7,30),(6,41),(3,45),(-3,45),(-6,41)])
    paint(bright if is_arc else beacon,[(-4,24),(0,21),(4,24),(2,30),(-2,30)])
    paint(INK,[(-4,36),(4,36),(5,46),(-5,46)])
    paint(COPPER,[(-3,40),(3,40),(3,43),(-3,43)])
    d.line((center-3,45,center+3,45),fill=EDGE)

    for side in (-1,1):
        # Nose weapon ports share the true node origin. The body sits behind the ports.
        rise=1 if frame==2 else 0
        paint(INK,[(2,5),(6,5),(8,8),(8,19),(2,18)],side,rise)
        paint(STEEL,[(3,6),(5,6),(7,8),(7,16),(3,16)],side,rise)
        paint(bright,[(3,7),(6,7),(6,9),(3,9)],side,rise)
        if is_arc:
            paint(INK,[(12,21),(16,16),(22,8),(27,7),(28,17),(27,31),(22,43),(16,50),(11,50),(12,41),(16,33),(17,23)],side)
            paint(STEEL,[(13,21),(18,16),(23,10),(26,9),(26,18),(25,30),(20,41),(15,47),(13,47),(14,41),(18,34),(19,24)],side)
            paint(EDGE,[(21,14),(25,10),(25,14),(23,19),(20,21),(19,19)],side)
            paint(SHADOW,[(20,23),(24,19),(24,27),(21,35),(18,38),(19,30)],side)
            paint(bright,[(20,27),(22,24),(22,29),(20,33),(18,35)],side)
            paint(COPPER,[(19,35),(22,33),(23,35),(20,39),(17,41),(17,38)],side)
            paint(GOLD,[(17,39),(21,35),(22,35),(19,39)],side)
            paint(DEEP,[(15,42),(20,39),(18,45),(14,48)],side)
            paint(CYAN,[(14,45),(16,44),(16,46),(14,47)],side)
        else:
            paint(INK,[(9,16),(15,11),(24,14),(28,22),(29,33),(26,41),(23,48),(13,49),(11,38),(8,31)],side)
            paint(STEEL,[(10,17),(15,13),(22,15),(26,22),(27,32),(24,38),(21,46),(14,46),(13,37),(10,30)],side)
            paint(EDGE,[(11,18),(15,14),(21,16),(25,21),(20,20),(16,19),(12,23)],side)
            paint(SHADOW,[(14,24),(23,22),(26,24),(24,30),(17,32),(12,30)],side)
            paint(DEEP,[(15,24),(22,24),(23,29),(16,30)],side)
            paint(bright,[(16,25),(21,25),(21,27),(16,28)],side)
            paint(COPPER,[(13,32),(24,29),(25,33),(23,36),(14,37)],side)
            paint(GOLD,[(15,33),(23,31),(23,33),(16,35)],side)
            paint(DEEP,[(15,38),(22,36),(23,39),(20,44),(15,45)],side)
            paint(beacon,[(17,40),(20,39),(20,42),(17,43)],side)
            paint(CYAN,[(16,45),(20,44),(20,46),(16,47)],side)
        d.point((center+side*(21 if is_arc else 25),24),fill=GOLD)
        d.point((center+side*9,32),fill=EDGE)
    return image


def flare(variant,frame):
    image=Image.new("RGBA",(27,25));d=ImageDraw.Draw(image)
    tint=CYAN if variant=="a" else "#ffd18e"
    for side in (-1,1):
        x=13+4*side; y=11-frame
        d.polygon([(x-2,y+4),(x-2,y),(x,y-3),(x+2,y),(x+2,y+4)],fill=tint)
        d.line((x,y-2,x,y+2),fill="#f5fcf9")
        d.point((x+side*2,y-4),fill=tint)
    return image


def strike(variant,frame):
    image=Image.new("RGBA",(37,31));d=ImageDraw.Draw(image)
    tint="#90e8f4" if variant=="a" else "#ffd0a0"
    reach=4+frame*3
    for side in (-1,1):
        y=15+side*reach
        d.polygon([(16-frame,y),(19,y-side*2),(24+frame,y+side),(21,y+side*2)],fill=tint)
        d.point((27+frame,y+side),fill="#fff7e6")
    if frame<2:
        d.line((14,15,21+frame*2,15),fill="#fff8e6",width=2)
    return image


def main():
    master=Image.open(ROOT/"art/source/EV02-icon-master.png").convert("RGBA")
    assert master.getchannel("A").getextrema()==(0,255)
    split=master.width//2
    for tag,area in (("a",(0,0,split,master.height)),("b",(split,0,master.width,master.height))):
        folder=ROOT/"art"/tag
        icon(master.crop(area),folder,tag)
        catalog={}
        sheet(folder,"ev02_hunter",[hull(tag,i) for i in range(3)],(29 if tag=="a" else 30,9),
              .62 if tag=="a" else .59,catalog)
        sheet(folder,"ev02_flash",[flare(tag,i) for i in range(3)],(13,12),.66,catalog)
        sheet(folder,"ev02_impact",[strike(tag,i) for i in range(4)],(18,15),.72,catalog)
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
