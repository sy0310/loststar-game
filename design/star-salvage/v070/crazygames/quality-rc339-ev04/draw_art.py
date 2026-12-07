"""Fit finished EV04 cutouts and author native overhead in-game cels."""
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, DEEP, SEAM = "#181627", "#30253d", "#51425f"
SLATE, STEEL, EDGE = "#756389", "#b49cb7", "#e1cee3"
COPPER, BRASS, HEAT = "#a86148", "#ed9870", "#ffd294"
CORE = "#fff3cc"


def icon(tag, folder):
    source=Image.open(ROOT/"art/source"/f"{tag}.png").convert("RGBA")
    box=source.getchannel("A").point(lambda x:255 if x>=128 else 0).getbbox()
    assert box and box!=(0,0,*source.size)
    source=source.crop(box)
    for size in (16,24,32,64,96,128):
        pad=max(1,round(size*.06))
        factor=(size-2*pad)/max(source.size)
        pixels=source.resize(tuple(round(n*factor) for n in source.size),Image.Resampling.LANCZOS)
        mask=pixels.getchannel("A").point(lambda x:255 if x>=121 else 0)
        pal=pixels.convert("RGB").quantize(colors=32 if size<=24 else 52 if size<=32 else 96,
                                          dither=Image.Dither.NONE).convert("RGBA")
        pal.putalpha(mask)
        result=Image.new("RGBA",(size,size))
        result.alpha_composite(pal,((size-pal.width)//2,(size-pal.height)//2))
        result.save(folder/f"meteorbarrage-{size}.png",optimize=True)


def body(tag):
    im=Image.new("RGBA",(43,65))
    d=ImageDraw.Draw(im)
    heavy=tag=="b"

    def coat(color,points,side=1):
        d.polygon([(21+side*x,y) for x,y in points],fill=color)

    if heavy:
        coat(INK,[(-3,4),(3,4),(10,12),(14,20),(14,33),(18,41),(17,55),(12,57),(9,61),(-9,61),(-12,57),(-17,55),(-18,41),(-14,33),(-14,20),(-10,12)])
        coat(SLATE,[(-3,7),(3,7),(8,13),(12,21),(12,33),(15,41),(14,53),(8,55),(8,58),(-8,58),(-8,55),(-14,53),(-15,41),(-12,33),(-12,21),(-8,13)])
        coat(STEEL,[(-3,8),(3,8),(8,14),(11,22),(7,25),(-7,25),(-11,22),(-8,14)])
        coat(EDGE,[(-2,7),(2,7),(6,12),(5,14),(1,10),(-3,11),(-6,15)])
        coat(DEEP,[(-10,26),(10,26),(10,29),(8,31),(-8,31),(-10,29)])
        coat(STEEL,[(-8,30),(8,30),(11,34),(11,39),(7,42),(-7,42),(-11,39),(-11,34)])
        coat(DEEP,[(-8,43),(8,43),(10,48),(8,53),(-8,53),(-10,48)])
        for side in (-1,1):
            coat(INK,[(10,36),(16,41),(17,52),(12,54),(10,50)],side)
            coat(SEAM,[(11,39),(15,43),(15,50),(12,52)],side)
            coat(BRASS,[(12,45),(15,46),(15,49),(13,49)],side)
            coat(COPPER,[(3,32),(7,31),(9,34),(9,37),(5,37),(3,35)],side)
            coat(HEAT,[(5,32),(7,32),(8,34),(6,35),(4,34)],side)
    else:
        coat(INK,[(-2,2),(2,2),(5,10),(8,17),(9,34),(9,42),(15,48),(15,55),(10,57),(7,61),(-7,61),(-10,57),(-15,55),(-15,48),(-9,42),(-9,34),(-8,17),(-5,10)])
        coat(SLATE,[(-2,5),(2,5),(4,12),(6,18),(7,37),(7,45),(12,49),(12,53),(7,55),(6,58),(-6,58),(-7,55),(-12,53),(-12,49),(-7,45),(-7,37),(-6,18),(-4,12)])
        coat(STEEL,[(-2,5),(2,5),(5,14),(6,21),(3,25),(-3,25),(-6,21),(-5,14)])
        coat(EDGE,[(0,5),(2,8),(3,14),(1,16),(-2,13),(-2,8)])
        coat(DEEP,[(-4,25),(4,25),(5,34),(4,43),(-4,43),(-5,34)])
        coat(COPPER,[(-2,27),(2,27),(3,35),(2,41),(-2,41),(-3,35)])
        d.line((21,28,21,39),fill=HEAT,width=2)
        for side in (-1,1):
            coat(STEEL,[(5,25),(7,27),(7,39),(5,43),(4,42),(5,36)],side)
            coat(SEAM,[(7,40),(9,44),(13,48),(13,51),(9,53),(7,50)],side)
            coat(BRASS,[(7,43),(10,47),(11,49),(9,50),(7,48)],side)
    width=7 if heavy else 6
    d.rectangle((21-width,54,21+width,60),fill=INK)
    d.rectangle((22-width,55,20+width,59),fill=COPPER)
    d.line((23-width,58,19+width,58),fill=BRASS,width=2)
    d.line((19,59,23,59),fill=HEAT)
    return im


def plume(tag,frame):
    im=Image.new("RGBA",(27,38))
    d=ImageDraw.Draw(im)
    broad=6 if tag=="b" else 4
    end=(28,33,30)[frame]
    d.polygon([(13-broad,5),(13+broad,5),(16,16),(13,end),(10,17)],fill="#a84536")
    d.polygon([(13-broad+1,4),(13+broad-1,4),(15,15),(13,end-5),(11,15)],fill="#ff9758")
    d.polygon([(11,4),(15,4),(14,15),(13,21),(12,14)],fill=HEAT)
    d.line((13,4,13,13),fill=CORE,width=2)
    if tag=="b":
        for side in (-1,1):
            x=13+side*7
            d.line((x,7,x-side,13),fill=BRASS,width=2)
    return im


def launch(frame):
    im=Image.new("RGBA",(31,33))
    d=ImageDraw.Draw(im)
    width=(5,4,2)[frame]
    d.polygon([(15-width,19),(15-width+1,11),(15,5+frame*2),(15+width,14),(15+width,20),(15,26-frame)],
              fill=BRASS if frame<2 else COPPER)
    if frame<2:
        d.line((15,9+frame*2,15,21),fill=CORE,width=2)
    for side in (-1,1):
        d.point((15+side*(6+frame),19+frame*2),fill=HEAT)
    return im


def impact(tag,frame):
    im=Image.new("RGBA",(83,83))
    d=ImageDraw.Draw(im)
    mid=41
    outer=(14,25,32,35,36,37)[frame]
    for i in range(9):
        angle=i*math.tau/9+(.12 if tag=="b" else .02)
        length=outer*(.78+(i*7%5)*.06)
        x=round(mid+math.cos(angle)*length)
        y=round(mid+math.sin(angle)*length)
        near=(round(mid+math.cos(angle)*(length-5)),round(mid+math.sin(angle)*(length-5)))
        tint=(CORE,HEAT,BRASS,COPPER,SLATE,SEAM)[frame]
        d.line([near,(x,y)],fill=tint,width=2 if frame<3 else 1)
        if frame<4:
            d.point((x+round(math.cos(angle)*3),y+round(math.sin(angle)*3)),fill=BRASS)
    cloud=(9,15,21,23,22,18)[frame]
    palette=(HEAT,BRASS,"#b7654e","#593c4b","#49384e",SEAM)
    for j in range(6):
        angle=j*math.tau/6+frame*.11
        x=round(mid+math.cos(angle)*cloud*.5)
        y=round(mid+math.sin(angle)*cloud*.5)
        radius=round(cloud*(.32+(j%3)*.06))
        d.polygon([(x-radius,y-1),(x-2,y-radius),(x+radius-1,y-radius+2),(x+radius,y+2),
                   (x+2,y+radius),(x-radius+1,y+radius-2)],fill=palette[frame])
    if frame<3:
        span=(8,12,9)[frame]
        d.polygon([(mid-span,mid),(mid-3,mid-4),(mid,mid-span),(mid+4,mid-4),
                   (mid+span,mid),(mid+5,mid+4),(mid,mid+span),(mid-4,mid+4)],fill=CORE if frame==0 else HEAT)
    return im


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        if (ROOT/"art/source"/f"{tag}.png").exists():
            icon(tag,folder)
        catalog={}
        sheet(folder,"ev04_body",[body(tag)],(21,32),.64 if tag=="a" else .61,catalog)
        sheet(folder,"ev04_plume",[plume(tag,i) for i in range(3)],(13,5),.72,catalog)
        sheet(folder,"ev04_launch",[launch(i) for i in range(3)],(15,16),.67,catalog)
        sheet(folder,"ev04_impact",[impact(tag,i) for i in range(6)],(41,41),1,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/ev04/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
