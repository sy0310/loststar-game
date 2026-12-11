"""Finish chainstorm UI cutouts and author independent overhead emitters."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, SHADOW, STEEL, EDGE = "#17162c", "#382b49", "#786887", "#d7c8df"
SLATE, COPPER, GOLD = "#9b8ea9", "#ac6556", "#efb18a"
CYAN, ICE, PALE = "#56bedd", "#d1f8ff", "#9dabf4"


def icon(folder, tag):
    source = Image.open(ROOT / "art/source" / f"{tag}.png").convert("RGBA")
    alpha = source.getchannel("A").point(lambda value: 255 if value>=128 else 0)
    box = alpha.getbbox()
    assert box and box != (0,0,*source.size), "Expected isolated transparent subject"
    source = source.crop(box)
    for size in (16,24,32,64,96,128):
        pad = max(1,round(size*.052))
        factor = (size-2*pad)/max(source.size)
        scaled = source.resize(tuple(round(n*factor) for n in source.size),Image.Resampling.LANCZOS)
        mask = scaled.getchannel("A").point(lambda value:255 if value>=123 else 0)
        indexed = scaled.convert("RGB").quantize(colors=32 if size<=24 else 56 if size<=32 else 96,
                                                  dither=Image.Dither.NONE).convert("RGBA")
        indexed.putalpha(mask)
        canvas=Image.new("RGBA",(size,size))
        canvas.alpha_composite(indexed,((size-indexed.width)//2,(size-indexed.height)//2))
        canvas.save(folder/f"chainstorm-{size}.png",optimize=True)


def emitter(tag,frame):
    wide = tag=="b"
    image = Image.new("RGBA",(53,57))
    d = ImageDraw.Draw(image)
    live=(CYAN,PALE,ICE)[frame]
    def plate(color,points,side=1):
        d.polygon([(26+side*x,y) for x,y in points], fill=color)

    if wide:
        plate(INK,[(-7,6),(7,6),(12,13),(21,19),(24,28),(23,43),(15,52),(-15,52),(-23,43),(-24,28),(-21,19),(-12,13)])
        plate(STEEL,[(-6,9),(6,9),(9,16),(19,21),(22,28),(21,41),(14,50),(-14,50),(-21,41),(-22,28),(-19,21),(-9,16)])
        plate(SHADOW,[(-6,19),(6,19),(10,30),(7,47),(-7,47),(-10,30)])
    else:
        plate(INK,[(-8,5),(8,5),(12,14),(15,24),(16,42),(12,51),(7,54),(-7,54),(-12,51),(-16,42),(-15,24),(-12,14)])
        plate(STEEL,[(-6,8),(6,8),(10,15),(13,24),(14,41),(10,49),(5,51),(-5,51),(-10,49),(-14,41),(-13,24),(-10,15)])
        plate(SHADOW,[(-9,20),(9,20),(11,36),(8,47),(-8,47),(-11,36)])
    for side in (-1,1):
        if wide:
            plate(INK,[(11,14),(18,17),(22,24),(21,40),(16,46),(9,43),(8,24)],side)
            plate(SLATE,[(12,16),(17,19),(20,25),(19,38),(15,43),(11,41),(10,24)],side)
            for y in (25,29,33,37):
                d.line((26+side*12,y,26+side*18,y+1), fill=COPPER,width=2)
                d.point((26+side*13,y),fill=GOLD)
            plate(EDGE,[(12,17),(17,19),(19,22),(17,22),(14,20),(11,22)],side)
            plate(live,[(10,25),(12,23),(13,25),(12,30),(10,31)],side)
        else:
            plate(INK,[(4,18),(11,17),(14,25),(13,41),(8,49),(4,47),(4,42),(7,36),(5,29)],side)
            plate(SLATE,[(6,20),(10,19),(12,24),(11,41),(8,46),(6,46),(8,40),(8,29)],side)
            for y in (22,25,29,36,39,42):
                d.line((26+side*6,y,26+side*11,y-1), fill=COPPER,width=2)
                d.point((26+side*7,y-1),fill=GOLD)
            plate(EDGE,[(6,19),(10,18),(11,20),(8,21),(7,23),(5,24)],side)
            plate(live,[(4,31),(8,31),(9,34),(8,35),(4,35)],side)
        # Open fork means the origin at the tip remains clear in top view.
        plate(INK,[(4,18),(8,17),(12,12),(12,4),(8,1),(5,3),(6,7),(6,10),(3,13)],side)
        plate(SLATE,[(5,16),(8,15),(10,11),(10,5),(8,3),(7,4),(8,7),(8,11)],side)
        plate(EDGE,[(8,3),(10,5),(10,9),(9,8),(8,6)],side)
        d.line((26+side*6,10,26+side*4,12),fill=live,width=2)
    if not wide:
        d.rectangle((25,7,27,16),fill=INK)
        d.line((26,8,26,13),fill=live,width=2)
    d.line((23,46,29,46),fill=GOLD,width=2)
    d.line((24,49,28,49),fill=EDGE)
    return image


def saddle():
    image=Image.new("RGBA",(31,27))
    d=ImageDraw.Draw(image)
    d.polygon([(7,5),(23,5),(29,13),(24,22),(6,22),(2,14)],fill=INK)
    d.polygon([(8,7),(22,7),(26,13),(22,20),(8,20),(5,14)],fill=SHADOW)
    d.line([(8,8),(12,8),(19,8),(23,10)],fill=STEEL,width=2)
    for x in (9,21):
        d.point((x,17),fill=GOLD)
    return image


def spark(tag,frame):
    image=Image.new("RGBA",(35,33))
    d=ImageDraw.Draw(image)
    tint=CYAN if tag=="a" else PALE
    spread=(4,7,10,12)[frame]
    if frame<2:
        d.polygon([(10,16),(16,13),(17,7),(19,13),(24,13),(22,17),(26,21),(20,20),(17,25),(16,20)],fill=tint)
        d.line((14,16,22,16),fill=ICE,width=2)
    for side in (-1,1):
        y=16+side*spread
        d.line([(17,y-side*3),(20+frame,y),(24+frame,y-side)],fill=tint if frame<3 else STEEL)
        d.point((26+frame,y+side*2),fill=ICE if frame<2 else tint)
        d.point((9-frame,y-side),fill=tint)
    return image


def main():
    for tag in ("a","b"):
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        if (ROOT/"art/source"/f"{tag}.png").exists():
            icon(folder,tag)
        layers={}
        sheet(folder,"ev03_emitter",[emitter(tag,i) for i in range(3)],(26,30),.65 if tag=="a" else .6,layers)
        sheet(folder,"ev03_saddle",[saddle()],(15,13),.76,layers)
        sheet(folder,"ev03_contact",[spark(tag,i) for i in range(4)],(17,16),.85,layers)
        for row in layers.values():
            row["src"]=row["src"].replace("/ev01/","/ev03/")
        (folder/"catalog.json").write_text(json.dumps(layers,indent=2)+"\n")


if __name__=="__main__":
    main()
