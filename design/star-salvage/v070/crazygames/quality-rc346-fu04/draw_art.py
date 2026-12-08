"""Render native transparent weapon cels for the two FU04 candidates."""
import json
from pathlib import Path
import sys
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#181a2c"
DEEP="#263143"
PLATE="#6a859a"
LIGHT="#b6d6de"
WHITE="#ecf9ed"
COPPER="#925740"
BRASS="#e4a166"
ICE="#70dbf5"
TEAL="#73dcc4"


def barrel(tag,frame):
    a=tag=="a"
    im=Image.new("RGBA",(65,69))
    d=ImageDraw.Draw(im)
    glow=(ICE,"#d3f8ff","#fff7c9")[frame] if a else (BRASS,"#fff1be","#d8fff2")[frame]
    base=52 if a else 44
    d.polygon([(32,base-27),(43,base-26),(51,base-14),(49,base-1),(40,base+9),(24,base+9),
               (15,base-3),(15,base-16),(22,base-26)],fill=INK)
    d.polygon([(32,base-25),(41,base-24),(48,base-14),(47,base-2),(39,base+6),(25,base+6),
               (18,base-3),(18,base-15),(24,base-23)],fill=DEEP)
    d.line([(19,base-13),(23,base-20),(29,base-23),(39,base-23),(43,base-19)],fill=LIGHT,width=2)
    for sign in (-1,1):
        def points(seq):
            return [(32+sign*x,y) for x,y in seq]
        def poly(color,seq):
            d.polygon(points(seq),fill=color)
        def line(color,seq,w=1):
            d.line(points(seq),fill=color,width=w)
        if a:
            poly(INK,[(5,3),(10,1),(16,5),(19,16),(17,35),(24,44),(21,52),(14,56),
                      (8,50),(7,38),(5,22)])
            poly(DEEP,[(7,5),(11,3),(14,6),(17,18),(15,36),(21,44),(19,49),(14,53),
                       (10,49),(9,37),(7,21)])
            poly(PLATE,[(8,6),(13,6),(16,18),(14,33),(13,36),(11,28),(11,19)])
            line(LIGHT,[(10,4),(13,6),(15,16),(15,24)],2)
            line(glow,[(8,7),(9,17),(9,29),(11,36)],2)
            for y in (20,34,47):
                poly(COPPER,[(8,y),(16,y-1),(19,y+2),(17,y+5),(9,y+4)])
                line(BRASS,[(9,y),(16,y-1),(18,y+1)])
            line(INK,[(16,38),(18,44),(15,46)])
        else:
            poly(INK,[(3,10),(8,6),(18,4),(22,8),(22,17),(23,19),(21,26),(24,29),
                      (27,39),(20,49),(13,52),(7,48),(7,38),(4,33)])
            poly(DEEP,[(6,11),(9,8),(18,6),(20,9),(20,18),(21,20),(19,27),(22,31),
                       (25,38),(19,46),(14,49),(9,46),(9,37),(6,32)])
            poly(PLATE,[(7,10),(11,8),(17,7),(19,10),(19,16),(16,17),(12,16),(8,15)])
            line(LIGHT,[(8,10),(12,8),(17,7),(19,9)],2)
            for y,x in ((17,10),(26,12),(35,15)):
                poly(COPPER,[(x-2,y),(x+6,y-2),(x+8,y+2),(x+5,y+6),(x,y+6)])
                line(BRASS,[(x-1,y),(x+5,y-2),(x+7,y)],2)
                line(INK,[(x+1,y+2),(x+5,y+2)])
            line(glow,[(7,12),(8,22),(8,29),(10,33)],2)
            line(TEAL,[(17,38),(22,38),(20,42),(16,45)],2)
        line(WHITE,[(11,base-3),(14,base-4)])
    d.line([(29,base-11),(32,base-13),(35,base-11),(35,base-5),(32,base-2),(29,base-6),(29,base-11)],fill=PLATE,width=2)
    d.line([(31,base-8),(33,base-8)],fill=glow,width=2)
    return im


def emitter(tag,frame):
    im=Image.new("RGBA",(37,43))
    d=ImageDraw.Draw(im)
    if tag=="a":
        body=[(18,3),(28,8),(30,18),(29,29),(23,38),(14,38),(7,31),(6,20),(9,11)]
        bevel=[(8,20),(11,11),(18,6),(26,10),(27,17),(22,13),(17,13),(13,17),(13,22)]
    else:
        body=[(15,3),(29,6),(33,14),(33,26),(27,37),(12,38),(6,33),(4,25),(7,13)]
        bevel=[(6,24),(9,13),(15,6),(28,8),(30,12),(23,11),(19,12),(14,14),(11,18),(10,24)]
    d.polygon(body,fill=INK)
    d.polygon(bevel,fill=PLATE)
    d.line(bevel[:5],fill=LIGHT,width=2)
    d.polygon([(12,18),(17,15),(24,16),(27,21),(24,29),(17,34),(12,30),(9,25)],fill=DEEP)
    d.line([(13,23),(16,19),(23,19),(25,23),(21,29),(16,31)],fill=COPPER,width=3)
    colors=("#4e614f",ICE if tag=="a" else TEAL,WHITE)
    d.line([(14,23),(16,20),(22,20),(24,23),(20,28),(16,29)],fill=colors[frame],width=2)
    d.line([(12,31),(16,35),(22,34),(25,29)],fill=BRASS,width=2)
    if frame: d.point((20,21),fill=WHITE)
    return im


def spark(tag,kind):
    im=Image.new("RGBA",(69,69))
    d=ImageDraw.Draw(im)
    rim=ICE if tag=="a" else BRASS
    if kind==2:rim=TEAL if tag=="b" else "#b4e8ff"
    for side in (-1,1):
        def xy(x,y):return 34+x*side,34+y
        d.polygon([xy(0,-18),xy(4,-7),xy(12,-10),xy(9,-1),xy(19,5),xy(9,6),xy(4,15),xy(0,10)],fill=rim)
        d.line([xy(8,5),xy(14,5),xy(22,1)],fill=WHITE,width=2)
        if kind==2:
            d.line([xy(9,-13),xy(17,-21),xy(22,-19)],fill=rim,width=2)
            d.line([xy(7,11),xy(13,18),xy(18,20)],fill=BRASS,width=2)
    d.polygon([(34,22),(38,31),(42,34),(38,38),(34,43),(30,38),(26,34),(30,31)],fill=WHITE)
    return im


def icon(master,size):
    mask=master.getchannel("A").point(lambda v:255 if v>=128 else 0)
    image=master.crop(mask.getbbox())
    pad=max(1,round(size*.075))
    ratio=(size-pad*2)/max(image.size)
    mode=Image.Resampling.NEAREST if size<=32 else Image.Resampling.LANCZOS
    image=image.resize(tuple(round(v*ratio) for v in image.size),mode)
    alpha=image.getchannel("A").point(lambda v:255 if v>=128 else 0)
    image=image.convert("RGB").quantize(colors=36 if size<=32 else 96,dither=Image.Dither.NONE).convert("RGBA")
    image.putalpha(alpha)
    out=Image.new("RGBA",(size,size))
    out.alpha_composite(image,((size-image.width)//2,(size-image.height)//2))
    return out


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(exist_ok=True,parents=True)
        catalog={}
        sheet(folder,"fu04_barrel",[barrel(tag,i) for i in range(3)],(32,52 if tag=="a" else 44),.68,catalog)
        sheet(folder,"fu04_emitter",[emitter(tag,i) for i in range(3)],(18,21),.62,catalog)
        sheet(folder,"fu04_spark",[spark(tag,i) for i in range(3)],(34,34),.71,catalog)
        for row in catalog.values():row["src"]=row["src"].replace("/ev01/","/fu04/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")
        if "--sprites-only" not in sys.argv:
            with Image.open(ROOT/"art/source"/f"{tag}.png") as source:
                master=source.convert("RGBA")
            assert master.getchannel("A").getextrema()==(0,255)
            for size in (16,24,32,64,96,128):
                small=barrel(tag,1)
                icon(small if size<=24 else master,size).save(folder/f"ionbastion-{size}.png",optimize=True)


if __name__=="__main__":
    main()
