"""Refine the production B blade and contact cels on the original native grids."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#191324"
GUNMETAL="#362645"
PLUM="#5e4578"
STEEL="#9073aa"
FROST="#c5a9de"
EDGE="#f3dff6"
COPPER="#d6a08a"


def blade(frame):
    image=Image.new("RGBA",(45,61))
    p=ImageDraw.Draw(image)
    # The three armor sections share a continuous dark load-bearing spine.
    p.polygon([(17,2),(27,5),(34,10),(36,16),(35,19),(40,24),(42,31),(39,38),
               (35,41),(34,47),(25,55),(16,58),(7,56),(6,52),(13,46),(14,39),
               (13,34),(17,29),(14,25),(14,20),(9,15),(8,11)],fill=INK)
    p.polygon([(16,7),(27,10),(32,15),(31,20),(36,25),(36,31),(32,36),(31,43),
               (26,49),(17,54),(13,54),(19,46),(19,38),(18,34),(21,30),(18,24),
               (19,20),(13,14)],fill=GUNMETAL)

    # Leading plate, middle hook and lower jaw each have a distinct face and edge.
    p.polygon([(17,4),(27,7),(34,12),(34,15),(30,18),(24,16),(21,13),(13,13),(10,11)],fill=PLUM)
    p.polygon([(17,4),(27,7),(34,12),(34,14),(31,14),(26,11),(19,8),(13,10),(11,11)],fill=FROST)
    p.line([(17,5),(26,8),(32,12)],fill=EDGE)
    p.line([(19,11),(23,12),(26,15)],fill=STEEL)
    p.line([(25,16),(28,17),(31,17)],fill="#211929")

    p.polygon([(29,20),(35,20),(39,25),(40,31),(37,36),(33,38),(28,35),(27,29),(24,25)],fill=PLUM)
    p.polygon([(30,21),(35,22),(38,26),(39,31),(36,35),(33,36),(35,31),(35,27),(31,25),(28,24)],fill=FROST)
    p.line([(35,23),(38,27),(38,31),(36,33)],fill=EDGE,width=2)
    p.line([(28,28),(29,32),(32,34)],fill=STEEL)
    p.line([(34,37),(36,36)],fill="#221729")

    p.polygon([(27,38),(31,37),(33,41),(32,46),(27,51),(22,55),(15,57),(8,55),(8,53),
               (14,50),(17,44),(21,42)],fill=STEEL)
    p.polygon([(30,39),(32,42),(31,46),(27,50),(21,54),(15,56),(10,54),(17,52),
               (23,49),(27,45)],fill=FROST)
    p.line([(30,42),(29,46),(23,51),(15,54)],fill=EDGE,width=2)
    p.line([(17,48),(22,45),(24,43)],fill=PLUM,width=2)

    # Recessed hexagonal bearing with visible steel ribs and copper fasteners.
    p.polygon([(17,19),(25,19),(31,24),(32,31),(28,38),(21,41),(13,36),(11,29),(13,23)],fill=INK)
    p.polygon([(17,21),(25,21),(29,24),(30,31),(27,36),(21,39),(15,35),(13,29),(15,24)],fill=STEEL)
    p.line([(15,25),(17,22),(24,22),(27,24)],fill=FROST)
    p.polygon([(18,24),(24,24),(27,28),(27,32),(23,36),(18,35),(15,31),(15,28)],fill=GUNMETAL)
    p.polygon([(20,25),(24,26),(25,29),(24,33),(20,34),(17,31),(17,28)],fill="#285367")
    p.polygon([(19,27),(23,27),(24,30),(22,32),(19,31),(18,29)],fill=("#72d7e4","#a9edf2","#d0f8f5")[frame])
    p.point((21,29),fill="#285367")
    p.line([(13,31),(14,32)],fill=COPPER)
    p.point((26,22),fill=COPPER)
    p.line([(24,36),(26,35)],fill=COPPER)
    p.point((31,35),fill="#342539")
    p.point((32,27),fill=COPPER)
    return image


def contact(frame):
    image=Image.new("RGBA",(47,47))
    p=ImageDraw.Draw(image)
    # +Y is tangent to the existing orbit after the engine rotates the sprite.
    if frame==0:
        p.polygon([(19,13),(23,14),(26,19),(27,26),(25,33),(19,38),(22,31),
                   (23,25),(22,19),(16,14)],fill="#a77cc4")
        p.polygon([(20,15),(23,16),(25,21),(25,26),(23,32),(21,34),(23,26),(22,21)],
                  fill=EDGE)
        p.line([(23,19),(24,22),(24,26)],fill="#fff9ee",width=2)
        p.line([(20,24),(15,19)],fill="#e8b58e",width=2)
        p.line([(27,21),(31,18)],fill="#ffd6a6")
    elif frame==1:
        p.line([(20,15),(24,17),(26,22),(25,29),(22,33)],fill="#e1bde8",width=2)
        p.line([(25,20),(25,24),(24,28)],fill=EDGE)
        p.line([(19,23),(14,18),(12,16)],fill="#e6ab81")
        p.line([(28,23),(32,19),(34,17)],fill="#f8c89b")
    elif frame==2:
        p.line([(24,19),(26,23),(25,27)],fill="#b99acb")
        p.line([(14,17),(11,14),(8,13)],fill="#be8a82")
        p.line([(34,17),(36,14)],fill=COPPER)
        p.point((31,13),fill="#fde0b3")
        p.point((21,29),fill="#aa769b")
    else:
        p.line([(8,13),(6,12)],fill="#9b676a")
        p.point((39,12),fill="#a8757b")
        p.point((29,9),fill=COPPER)
        p.point((20,23),fill="#9d719c")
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
