"""Finish EV05 transparent inventory art and author the top-down pixel cels."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, DEEP, PLUM = "#171326", "#332642", "#665184"
STEEL, PALE, EDGE = "#aa8dd0", "#dcc3f0", "#fff0fb"
BRONZE, COPPER, CYAN = "#674558", "#ce9680", "#86daef"

def icon(folder, tag):
    master=Image.open(ROOT/"art/source"/f"{tag}.png").convert("RGBA")
    mask=master.getchannel("A").point(lambda value: 255 if value>=128 else 0)
    assert mask.getextrema()==(0,255)
    master=master.crop(mask.getbbox())
    for size in (16,24,32,64,96,128):
        factor=(size-2*max(1,round(size*.065)))/max(master.size)
        raster=master.resize(tuple(round(axis*factor) for axis in master.size),Image.Resampling.LANCZOS)
        alpha=raster.getchannel("A").point(lambda value: 255 if value>=112 else 0)
        cleaned=raster.convert("RGB").quantize(colors=24 if size<=24 else 45 if size<=32 else 94,
                                               dither=Image.Dither.NONE).convert("RGBA")
        cleaned.putalpha(alpha)
        panel=Image.new("RGBA",(size,size))
        panel.alpha_composite(cleaned,((size-cleaned.width)//2,(size-cleaned.height)//2))
        panel.save(folder/f"spiralsaw-{size}.png",optimize=True)

def blade(tag, frame):
    image=Image.new("RGBA",(45,61))
    d=ImageDraw.Draw(image)
    poly=d.polygon
    if tag=="a":
        poly([(13,4),(24,7),(33,13),(39,22),(40,32),(35,43),(25,53),(11,57),(5,55),
              (14,47),(20,38),(21,28),(18,20),(12,15),(4,12)],fill=INK)
        poly([(13,6),(24,9),(32,15),(37,23),(38,32),(33,42),(24,51),(11,55),(8,54),
              (16,48),(24,37),(25,28),(21,19),(14,14),(7,11)],fill=PLUM)
        poly([(18,9),(28,12),(35,20),(38,27),(38,31),(34,41),(25,50),(11,55),(16,51),
              (24,45),(32,33),(32,24),(28,17),(23,13)],fill=STEEL)
        poly([(19,9),(28,12),(35,20),(38,27),(38,31),(35,39),(26,49),(11,55),(18,51),
              (26,46),(32,37),(35,31),(35,25),(32,19),(27,14)],fill=PALE)
        d.line([(25,13),(31,18),(35,25),(35,32),(30,42),(24,48),(16,52)],fill=EDGE,width=1)
        d.line([(13,12),(21,16),(27,22),(29,30),(27,39),(22,44)],fill="#8e63b0",width=2)
        d.line([(23,21),(25,26),(26,31)],fill=DEEP,width=2)
        d.line([(30,32),(28,37),(26,40)],fill=DEEP,width=2)
        hub=(14,22,31,37)
    else:
        poly([(18,2),(28,5),(35,13),(35,16),(41,22),(42,32),(39,39),(34,43),(34,47),
              (24,56),(11,58),(6,54),(12,46),(11,40),(16,31),(13,24),(15,19),(9,13)],fill=INK)
        poly([(18,5),(27,8),(33,14),(30,20),(19,17),(12,13)],fill=STEEL)
        poly([(19,5),(27,8),(33,14),(31,16),(26,12),(17,8)],fill=PALE)
        poly([(24,18),(34,18),(39,24),(40,32),(36,39),(31,40),(28,34),(27,26),(21,23)],fill=PLUM)
        poly([(33,20),(38,24),(39,31),(36,37),(33,36),(35,30),(35,26),(30,22)],fill=STEEL)
        d.line([(33,20),(38,25),(38,31),(36,34)],fill=PALE,width=2)
        poly([(22,37),(29,36),(33,41),(32,48),(23,55),(12,56),(9,53),(15,48),(16,44)],fill=STEEL)
        poly([(29,39),(32,42),(30,48),(22,54),(13,55),(20,51),(26,46)],fill=PALE)
        d.line([(30,42),(29,47),(22,52),(15,54)],fill=EDGE,width=1)
        d.line([(15,12),(24,14),(27,15)],fill=DEEP,width=2)
        d.line([(24,42),(20,48),(17,50)],fill=DEEP,width=2)
        hub=(12,21,32,39)
    lx,ty,rx,by=hub
    poly([(lx+4,ty),(rx-5,ty),(rx,ty+4),(rx-1,by-5),(rx-5,by),(lx+4,by),
          (lx,by-5),(lx,ty+5)],fill=DEEP)
    d.line([(lx+3,ty+6),(lx+6,ty+2),(rx-6,ty+2),(rx-3,ty+5)],fill=STEEL)
    poly([(22,ty+4),(rx-4,29),(22,by-3),(lx+4,29)],fill=BRONZE)
    poly([(22,ty+7),(rx-7,29),(22,by-6),(lx+7,29)],fill=(CYAN,PALE,EDGE)[frame])
    d.point((22,29),fill=EDGE)
    d.point((lx+2,by-6),fill=COPPER)
    d.point((rx-3,by-6),fill=COPPER)
    return image

def hit(tag, frame):
    image=Image.new("RGBA",(47,47))
    d=ImageDraw.Draw(image)
    tint=(EDGE,PALE,STEEL,COPPER)[frame]
    if tag=="a":
        start=7+frame*2
        d.line([(19,9-frame),(24,9),(27,13),(27,20),(25,23),(18,28+frame)],fill=tint,width=2-frame//2)
        if frame<2:
            d.line([(21,13),(23,12),(25,15),(25,19),(22,23)],fill=EDGE,width=2)
        d.line([(26+frame*2,25),(26+frame*2,25+start//2)],fill=STEEL)
        d.point((18-frame*2,29+frame*2),fill=tint)
    else:
        d.line([(15-frame,15-frame),(22,17),(27,23),(27,30),(22,36+frame)],fill=tint,width=3-frame//2)
        if frame<2:
            d.line([(21,18),(25,22),(26,28)],fill=EDGE,width=2)
        for x,y in ((14,26),(33,23),(29,33),(18,14)):
            end=(x+(x-23)*frame//3,y+(y-23)*frame//3)
            d.line([end,(end[0]+(1 if x>23 else -1),end[1]+2)],fill=COPPER if frame>1 else PALE)
    return image

def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        if (ROOT/"art/source"/f"{tag}.png").exists():
            icon(folder,tag)
        catalog={}
        sheet(folder,"ev05_blade",[blade(tag,i) for i in range(3)],(22,30),.61 if tag=="a" else .63,catalog)
        sheet(folder,"ev05_hit",[hit(tag,i) for i in range(4)],(23,23),.78,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/ev05/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")

if __name__=="__main__":
    main()
