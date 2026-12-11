"""Prepare the FU01 UI exports and hand-authored native pixel cels."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#1b142b"
SHADOW="#362b50"
PURPLE="#68547f"
PANEL="#9282a4"
EDGE="#d4bcd8"
COPPER="#ac654e"
BRASS="#f6b47c"
LIGHT="#ffe2a9"
CYAN="#60cce4"
ICE="#d8f8ff"
VIOLET="#bd8ce2"


def escort(tag,frame):
    im=Image.new("RGBA",(53,47))
    d=ImageDraw.Draw(im)
    a=tag=="a"
    for side in (-1,1):
        def wing(material,points):
            d.polygon([(26+side*x,y) for x,y in points],fill=material)
        if a:
            wing(INK,[(2,15),(12,14),(25,24),(25,34),(20,40),(10,36),(4,33)])
            wing(PURPLE,[(4,16),(12,16),(23,24),(24,31),(19,36),(12,33),(6,32)])
            wing(PANEL,[(6,17),(12,17),(23,25),(23,28),(17,27),(12,23),(7,22)])
            wing(EDGE,[(9,17),(13,18),(22,24),(18,24),(12,21),(9,20)])
            wing(SHADOW,[(7,24),(13,24),(21,29),(17,33),(12,32),(7,30)])
        else:
            wing(INK,[(2,18),(6,9),(10,4),(13,5),(14,17),(20,19),(23,28),(17,39),(8,37),(5,32)])
            wing(PURPLE,[(4,18),(8,9),(11,6),(12,14),(11,20),(19,21),(21,28),(16,36),(9,35)])
            wing(PANEL,[(6,17),(9,10),(11,9),(10,18),(14,21),(19,22),(20,25),(13,25),(8,22)])
            wing(EDGE,[(8,15),(10,8),(11,7),(11,10),(10,14)])
            wing(SHADOW,[(8,27),(15,26),(19,28),(16,34),(10,34),(7,31)])
        lamp=(CYAN if a else VIOLET, ICE, LIGHT)[frame]
        wing(INK,[(10,24),(15,23),(18,25),(18,32),(14,35),(11,34),(9,30)])
        wing(COPPER,[(10,26),(14,24),(17,26),(17,32),(14,34),(11,33)])
        for y in (26,28,30):
            d.line([(26+side*11,y),(26+side*16,y+1)],fill=BRASS)
        wing(INK,[(5,33),(10,33),(10,38),(9,42),(6,42),(5,38)])
        wing(SHADOW,[(6,34),(9,34),(9,39),(7,41),(6,40)])
        wing(lamp,[(7,37),(8,37),(8,40),(7,42)])
        wing(lamp,[(11,8),(12,8),(12,13),(10,14)] if not a else [(20,28),(22,28),(21,31),(20,31)])
    d.polygon([(26,4 if a else 11),(31,11),(33,25),(31,37),(26,42),(19,36),(20,23),(22,11)],fill=INK)
    d.polygon([(26,7 if a else 13),(30,13),(31,24),(29,37),(24,39),(21,35),(22,22),(23,13)],fill=PURPLE)
    d.line([(25,11),(23,16),(23,23)],fill=EDGE,width=2)
    d.line([(26,27),(26,36)],fill=CYAN if frame else "#487b99",width=2)
    return im


def turret(tag,frame):
    im=Image.new("RGBA",(33,47))
    d=ImageDraw.Draw(im)
    for x in ([13,20] if tag=="b" else [16]):
        d.polygon([(x-3,6),(x+2,6),(x+3,22),(x+1,28),(x-3,23)],fill=INK)
        d.line([(x,8),(x,24)],fill=EDGE,width=2)
        d.line([(x-1,10),(x-1,15)],fill=(COPPER,BRASS,ICE)[frame])
    d.polygon([(9,22),(12,17),(20,17),(24,22),(22,29),(18,32),(13,30),(9,27)],fill=INK)
    d.polygon([(11,23),(14,19),(20,19),(22,23),(20,28),(17,30),(12,27)],fill=PANEL)
    d.line([(13,24),(16,22),(19,23)],fill=(CYAN,VIOLET,LIGHT)[frame],width=2)
    return im


def bolt(tag,frame):
    im=Image.new("RGBA",(19,37))
    d=ImageDraw.Draw(im)
    ribbon=CYAN if tag=="a" else VIOLET
    d.polygon([(9,2),(13,7),(12,21),(9,28),(6,22),(5,8)],fill=PURPLE)
    d.polygon([(9,3),(11,8),(11,19),(9,24),(7,19),(7,7)],fill=ribbon)
    d.line([(9,4),(9,15)],fill=ICE if tag=="a" else LIGHT,width=2)
    if tag=="b":
        d.line([(6,12),(4,17),(5,21)],fill=BRASS)
        d.line([(11,13),(14,18),(13,21)],fill=BRASS)
    if frame:
        d.line([(9,26),(9,32)],fill=ribbon)
    return im


def sparks(tag,kind,frame):
    im=Image.new("RGBA",(51,61))
    d=ImageDraw.Draw(im)
    x=25
    center=10 if kind=="muzzle" else 30
    y=center
    spread=4+frame*2
    hue=CYAN if tag=="a" else VIOLET
    if frame<2:
        d.polygon([(x,y-6),(x+3,y),(x,y+6),(x-3,y)],fill=ICE if tag=="a" else LIGHT)
    for side in (-1,1):
        d.line([(x+side*3,y-1),(x+side*spread,y-4),(x+side*(spread+4),y-5-frame)],fill=hue,width=2 if frame<2 else 1)
        d.point((x+side*(spread+3),y+3+frame),fill=BRASS)
        if tag=="b":
            d.line([(x+side*4,y+2),(x+side*(spread+2),y+5)],fill=BRASS)
    return im


def relay(tag):
    im=Image.new("RGBA",(85,65))
    d=ImageDraw.Draw(im)
    for sign in (-1,1):
        x=42+sign*36
        d.polygon([(x-3,23),(x+3,23),(x+5,28),(x+4,42),(x-4,42),(x-5,34)],fill=INK)
        d.line([(x-2,25),(x+1,25),(x+3,33),(x+1,39)],fill=COPPER,width=2)
        d.line([(x,29),(x,34)],fill=CYAN if tag=="a" else VIOLET)
    return im


def icons(folder,tag):
    source=Image.open(ROOT/"art/source"/f"{tag}.png").convert("RGBA")
    mask=source.getchannel("A").point(lambda n:255 if n>=140 else 0)
    assert mask.getextrema()==(0,255)
    source=source.crop(mask.getbbox())
    for size in (16,24,32,64,96,128):
        guard=max(1,round(size*.065))
        parent=source if size>24 else escort(tag,2)
        parent=parent.crop(parent.getbbox())
        factor=(size-2*guard)/max(parent.size)
        resized=parent.resize(tuple(round(n*factor) for n in parent.size),
            Image.Resampling.NEAREST if size<=24 else Image.Resampling.LANCZOS)
        alpha=resized.getchannel("A").point(lambda n:255 if n>=127 else 0)
        pixels=resized.convert("RGB").quantize(colors=48 if size<=32 else 96,dither=Image.Dither.NONE).convert("RGBA")
        pixels.putalpha(alpha)
        out=Image.new("RGBA",(size,size))
        out.alpha_composite(pixels,((size-pixels.width)//2,(size-pixels.height)//2))
        out.save(folder/f"thunderhive-{size}.png",optimize=True)


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        if "--sprites-only" not in sys.argv:
            icons(folder,tag)
        catalog={}
        sheet(folder,"fu01_escort",[escort(tag,i) for i in range(3)],(26,23),.91,catalog)
        sheet(folder,"fu01_turret",[turret(tag,i) for i in range(3)],(16,23),.91,catalog)
        sheet(folder,"fu01_bolt",[bolt(tag,i) for i in range(2)],(9,12),.77,catalog)
        sheet(folder,"fu01_muzzle",[sparks(tag,"muzzle",i) for i in range(3)],(25,30),.94,catalog)
        sheet(folder,"fu01_contact",[sparks(tag,"contact",i) for i in range(4)],(25,30),.94,catalog)
        sheet(folder,"fu01_relay",[relay(tag)],(42,32),.94,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/fu01/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
