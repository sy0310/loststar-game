"""Refine the approved wide-capacitor top-down hardware for real combat size."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, RECESS, FACET = "#12172b", "#252b45", "#524765"
ARMOR, STEEL, EDGE = "#7a7293", "#aaa7c4", "#e0d9eb"
COPPER, BRASS, GOLD = "#9e5f53", "#d79469", "#ffd19d"
GLASS, CYAN, ICE = "#315e8e", "#76cdeb", "#d7fbff"


def emitter(frame):
    im = Image.new("RGBA", (53,57))
    d = ImageDraw.Draw(im)
    energy = (GLASS,CYAN,ICE)[frame]

    def plate(color, points, side=1):
        d.polygon([(26+side*x,y) for x,y in points],fill=color)

    # A central recessed bus and raised armor leave both outer cans and fork open.
    plate(INK,[(-6,14),(6,14),(10,18),(14,33),(11,46),(6,53),(-6,53),(-11,46),(-14,33),(-10,18)])
    plate(FACET,[(-5,17),(5,17),(8,23),(10,35),(8,45),(4,50),(-4,50),(-8,45),(-10,35),(-8,23)])
    plate(RECESS,[(-4,20),(4,20),(6,25),(6,45),(3,48),(-3,48),(-6,45),(-6,25)])
    d.line((25,24,25,43),fill=COPPER,width=2)
    d.line((27,25,27,39),fill=energy)
    d.line((23,47,29,47),fill=STEEL,width=2)
    d.line((24,49,28,49),fill=BRASS)

    for side in (-1,1):
        # Stepped bracket supporting two exposed windings in each capacitor bay.
        plate(INK,[(8,18),(16,14),(21,17),(25,23),(25,42),(20,48),(12,49),(8,45),(6,32)],side)
        plate(ARMOR,[(9,20),(16,16),(20,18),(23,23),(23,41),(19,46),(13,47),(10,44),(8,32)],side)
        plate(STEEL,[(10,21),(16,17),(20,19),(22,22),(20,24),(18,21),(14,23),(11,25)],side)
        plate(EDGE,[(14,19),(17,17),(20,19),(19,20),(17,19),(13,22)],side)
        plate(RECESS,[(11,25),(19,23),(21,26),(21,40),(18,43),(12,43),(11,39)],side)
        plate(COPPER,[(13,27),(18,25),(19,27),(19,31),(17,33),(13,33)],side)
        plate(COPPER,[(13,36),(18,34),(19,36),(19,39),(17,41),(13,41)],side)
        for y in (27,29,36,38):
            d.line((26+side*13,y,26+side*18,y-1),fill=BRASS,width=2)
            d.point((26+side*15,y),fill=GOLD)
        d.line((26+side*12,34,26+side*20,33),fill=ARMOR,width=2)
        d.line((26+side*10,28,26+side*10,34),fill=energy,width=2)
        d.point((26+side*21,42),fill=EDGE)
        plate(FACET,[(12,44),(17,44),(21,42),(20,45),(16,47),(13,47)],side)

        # Ceramic collar and broad open fork give the live tip its own silhouette.
        plate(INK,[(4,20),(9,19),(14,13),(16,8),(15,3),(11,1),(7,3),(7,7),(10,9),(8,13),(3,16)],side)
        plate(ARMOR,[(6,18),(9,17),(12,13),(14,8),(13,4),(11,3),(9,4),(10,7),(12,9),(10,13),(5,16)],side)
        plate(STEEL,[(8,15),(11,13),(14,8),(13,5),(12,5),(12,8),(10,11),(7,14)],side)
        plate(CYAN,[(8,9),(10,8),(12,9),(12,11),(9,12),(8,11)],side)
        d.line((26+side*9,10,26+side*10,9),fill=energy,width=2)
        d.point((26+side*11,4),fill=EDGE)
    return im


def saddle():
    im=Image.new("RGBA",(31,27))
    d=ImageDraw.Draw(im)
    d.polygon([(7,4),(23,4),(29,11),(26,21),(21,24),(9,24),(3,19),(2,12)],fill=INK)
    d.polygon([(8,6),(22,6),(26,12),(24,19),(19,22),(10,21),(5,17),(5,12)],fill=FACET)
    d.line([(8,9),(11,7),(20,7),(23,9)],fill=STEEL,width=2)
    d.line((6,16,10,19),fill=BRASS,width=2)
    d.line((21,19,25,15),fill=COPPER,width=2)
    return im


def main():
    output=ROOT/"art"
    catalog={}
    sheet(output,"ev03_emitter",[emitter(i) for i in range(3)],(26,30),.6,catalog)
    sheet(output,"ev03_saddle",[saddle()],(15,13),.76,catalog)
    for row in catalog.values():
        row["src"]=row["src"].replace("/ev01/","/ev03/")
    (output/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
