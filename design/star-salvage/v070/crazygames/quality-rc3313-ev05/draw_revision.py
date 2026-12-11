"""Shape the B variant on the signed direction's native orbit-sprite grids."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#151122"
SPINE="#352846"
PLUM="#5f4577"
FACET="#9577ae"
LILAC="#cfb2e1"
EDGE="#f9e8f5"
COPPER="#d8a08a"


def blade(frame):
    image=Image.new("RGBA",(45,61))
    p=ImageDraw.Draw(image)
    # Swept forward cutting hook. Its shoulder survives behind the armor plates.
    p.polygon([(28,18),(36,18),(41,22),(42,29),(39,35),(38,42),(32,48),(26,53),
               (18,56),(7,58),(12,54),(19,49),(21,45),(17,44),(18,40),(23,36),
               (26,29),(24,25)],fill=INK)
    p.polygon([(27,23),(34,22),(39,26),(38,32),(35,39),(30,44),(23,50),(16,53),
               (23,45),(23,40),(27,34),(29,28)],fill=SPINE)
    # A compact shoulder leads into the articulated spine above the long final edge.
    p.polygon([(31,20),(36,20),(40,23),(41,29),(38,34),(33,33),(31,29),(28,28)],fill=PLUM)
    p.polygon([(32,21),(36,21),(39,24),(40,28),(38,30),(36,26),(31,25)],fill=FACET)
    p.line([(36,22),(39,25),(40,28)],fill=LILAC)
    p.line([(32,30),(36,31),(38,32)],fill="#251832")
    # A short swept upper tooth echoes the unequal crescent from the accepted icon.
    p.polygon([(7,12),(14,7),(23,3),(29,3),(35,6),(39,11),(38,16),(32,20),
               (25,20),(20,24),(17,22),(19,17),(13,17),(9,15)],fill=INK)
    p.polygon([(9,12),(16,8),(24,5),(29,5),(34,8),(37,11),(36,15),(31,18),
               (24,18),(20,21),(22,16),(16,15),(12,15)],fill=PLUM)
    p.polygon([(9,12),(16,8),(24,5),(29,5),(34,8),(36,11),(35,12),(31,10),
               (27,8),(22,8),(15,11)],fill=LILAC)
    p.line([(11,12),(18,9),(25,6),(29,6),(33,8)],fill=EDGE)
    p.line([(26,11),(31,12),(33,14),(31,16)],fill=FACET)
    p.polygon([(22,16),(25,14),(29,15),(30,18),(25,19),(21,21)],fill=SPINE)
    p.point((28,16),fill=COPPER)
    # Main blade inset is separated by a black re-entrant notch and a bevel.
    p.polygon([(36,33),(38,36),(36,42),(31,47),(25,52),(18,55),(8,57),(14,53),
               (20,48),(23,44),(20,43),(25,39),(31,38)],fill=FACET)
    p.polygon([(37,35),(37,39),(34,44),(30,47),(25,51),(18,54),(9,57),(14,53),
               (19,51),(25,46),(31,42),(34,38)],fill=LILAC)
    p.line([(37,36),(36,40),(33,44),(29,47),(25,50),(17,54),(10,56)],fill=EDGE,width=2)
    p.polygon([(25,40),(31,38),(32,39),(29,42),(25,44),(23,43)],fill=PLUM)
    p.line([(20,50),(24,47),(27,45)],fill="#ad90c0")
    p.line([(28,37),(33,36),(35,35)],fill=INK)
    p.point((30,40),fill=COPPER)
    # The hollow bearing is mechanically distinct from both cutting profiles.
    p.polygon([(17,19),(24,19),(30,23),(32,29),(29,35),(24,39),(17,38),(12,34),
               (11,28),(13,23)],fill=INK)
    p.polygon([(17,21),(24,21),(28,24),(30,29),(27,34),(23,37),(17,36),(14,33),
               (13,28),(15,24)],fill=FACET)
    p.line([(15,26),(17,23),(23,22),(26,24)],fill=LILAC)
    p.polygon([(18,24),(23,24),(27,28),(25,33),(22,35),(17,33),(15,29)],fill=SPINE)
    p.polygon([(19,26),(23,26),(25,29),(23,33),(19,32),(17,29)],fill=("#6ec7d4","#aaebed","#ddf8f5")[frame])
    p.polygon([(20,28),(22,28),(23,30),(21,31),(19,30)],fill="#213c58")
    p.point((14,31),fill=COPPER)
    p.point((25,23),fill=COPPER)
    p.point((25,35),fill=COPPER)
    return image


def contact(frame):
    image=Image.new("RGBA",(47,47))
    p=ImageDraw.Draw(image)
    # Local +Y is the direction of motion. Hold the cut at the real contact point.
    if frame==0:
        p.polygon([(27,10),(29,14),(27,20),(25,26),(21,32),(15,36),(19,31),
                   (22,24),(25,18)],fill="#9a73ba")
        p.polygon([(26,13),(28,12),(27,18),(24,23),(22,27),(17,33),(20,27),
                   (23,21)],fill=EDGE)
        p.line([(25,17),(23,22),(20,27)],fill="#fff8e9",width=2)
        p.line([(21,24),(17,21),(14,20)],fill="#ffcba3")
        p.line([(27,19),(32,16),(34,13)],fill="#d9a385")
        p.point((14,26),fill="#f8dfb5")
    elif frame==1:
        p.line([(28,13),(27,17),(24,22),(22,26),(18,31)],fill="#d9b7e6",width=2)
        p.line([(26,18),(24,22),(22,25)],fill=EDGE)
        p.line([(19,24),(15,20),(12,19)],fill="#d9a385")
        p.line([(30,18),(34,15),(37,14)],fill="#fac99b")
        p.point((18,29),fill="#db9b86")
    elif frame==2:
        p.line([(25,20),(22,25)],fill="#a587ba")
        p.line([(13,19),(10,17),(8,17)],fill="#a76d76")
        p.line([(37,14),(39,11)],fill=COPPER)
        p.point((15,26),fill="#d9a385")
    else:
        p.point((8,15),fill="#a76d76")
        p.point((41,10),fill="#a1787a")
        p.point((15,25),fill="#8b5f76")
    return image


def main():
    folder=ROOT/"art"
    catalog={}
    sheet(folder,"ev05_blade",[blade(i) for i in range(3)],(22,30),.63,catalog)
    sheet(folder,"ev05_hit",[contact(i) for i in range(4)],(23,23),.78,catalog)
    for row in catalog.values():
        row["src"]=row["src"].replace("/ev01/","/ev05/")
    (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
