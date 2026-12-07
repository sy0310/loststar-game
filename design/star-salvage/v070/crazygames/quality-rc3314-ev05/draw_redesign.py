"""Draw both EV05 combat silhouettes and contact cels on native pixel grids."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent/"quality-rc331-ev01"))
from draw_art import sheet

INK="#171325"
SPINE="#342742"
PLUM="#614879"
SLATE="#826499"
STEEL="#aa8ec6"
SILVER="#d6bee8"
EDGE="#f5deef"
COPPER="#bd816e"
BRASS="#eab398"
CYAN="#70c9d2"


def twin_wings(frame):
    canvas=Image.new("RGBA",(65,65))
    draw=ImageDraw.Draw(canvas)

    for side in (-1,1):
        def path(points):
            return [(32+side*x,32+side*y) for x,y in points]

        def plate(tint,points):
            draw.polygon(path(points),fill=tint)

        def line(tint,points,width=1):
            draw.line(path(points),fill=tint,width=width)

        # An opposed pair of broad cutter wings with a returning cutting tip.
        plate(INK,[(-28,10),(-29,1),(-26,-8),(-20,-17),(-11,-24),(0,-28),(10,-28),
                   (20,-25),(26,-20),(27,-15),(21,-17),(12,-18),(4,-17),(-4,-13),
                   (-10,-7),(-13,-1),(-18,5),(-22,9)])
        plate(PLUM,[(-26,8),(-27,1),(-24,-8),(-18,-16),(-10,-22),(0,-26),(10,-26),
                    (19,-23),(24,-19),(24,-17),(20,-19),(12,-20),(3,-19),(-5,-15),
                    (-12,-8),(-15,-1),(-19,4),(-23,8)])
        plate(SILVER,[(-26,6),(-26,-1),(-24,-8),(-18,-16),(-10,-22),(-1,-26),(9,-26),
                      (19,-23),(24,-19),(19,-21),(10,-23),(1,-23),(-7,-19),(-15,-13),
                      (-20,-6),(-23,0),(-24,5)])
        line(EDGE,[(-25,0),(-23,-7),(-17,-15),(-10,-21),(-1,-25),(9,-25),(17,-23)],2)
        # Cut up the casting into three thick bevels, retaining a dark, continuous keel.
        plate(SLATE,[(-23,-2),(-21,-8),(-17,-13),(-13,-10),(-16,-5),(-19,1),(-23,5)])
        plate(STEEL,[(-15,-15),(-10,-20),(-4,-22),(-2,-18),(-8,-14),(-12,-10)])
        plate(STEEL,[(-2,-23),(6,-25),(15,-23),(18,-21),(11,-21),(3,-19)])
        line(INK,[(-19,-7),(-16,-6),(-13,-5)])
        line(SPINE,[(-11,-17),(-9,-15),(-7,-14)])
        line(SPINE,[(0,-22),(0,-20),(1,-19)])
        # The broad root is triangulated, so the space between each wing and hub is readable.
        plate(SPINE,[(-24,6),(-17,-2),(-10,-8),(-3,-7),(-2,-2),(-9,0),(-15,4),(-19,7)])
        plate(STEEL,[(-19,3),(-13,-3),(-9,-5),(-5,-5),(-8,-2),(-13,2)])
        plate(INK,[(-16,2),(-12,-2),(-8,-4),(-10,-1),(-13,1)])
        line(COPPER,[(-19,4),(-16,3)])
        line(BRASS,[(-21,2),(-20,1)])
        draw.point(path([(-6,-8)])[0],fill=CYAN)

    # Hollow diamond drive, with its corners bridged to both cutter roots.
    draw.polygon([(14,38),(19,29),(28,24),(38,25),(47,30),(49,37),(40,42),(29,42),(23,39)],
                 fill=INK)
    draw.line([(18,36),(23,31),(28,29),(39,28),(46,31)],fill=STEEL,width=2)
    draw.line([(21,39),(27,37),(34,39),(43,36)],fill=COPPER,width=2)
    draw.polygon([(31,20),(42,29),(44,34),(36,44),(30,45),(20,36),(20,29)],fill=INK)
    draw.polygon([(31,22),(41,30),(41,35),(35,42),(30,43),(22,36),(22,30)],fill=SLATE)
    draw.line([(23,30),(31,23),(38,28)],fill=SILVER,width=2)
    draw.polygon([(31,26),(38,31),(38,35),(33,39),(29,39),(25,35),(25,30)],fill=SPINE)
    draw.polygon([(31,28),(36,32),(35,36),(31,38),(28,35),(27,31)],
                 fill=(CYAN,"#b3e6e9","#d4f8f2")[frame])
    draw.polygon([(31,30),(34,33),(32,35),(29,33)],fill=INK)
    draw.point((30,24),fill=BRASS)
    draw.point((35,40),fill=BRASS)
    return canvas


def folded_edges(frame):
    canvas=Image.new("RGBA",(65,65))
    draw=ImageDraw.Draw(canvas)

    for side in (-1,1):
        def path(points):
            return [(32+side*x,32+side*y) for x,y in points]

        def plate(tint,points):
            draw.polygon(path(points),fill=tint)

        def line(tint,points,width=1):
            draw.line(path(points),fill=tint,width=width)

        # Angular blade with a hooked inner notch, separate cutting steps and buttress.
        plate(INK,[(-20,6),(-25,2),(-24,-6),(-18,-12),(-18,-18),(-11,-24),(-5,-24),
                   (1,-30),(11,-28),(22,-25),(24,-21),(15,-22),(10,-16),(13,-14),
                   (7,-12),(4,-7),(-4,-4),(-8,1),(-14,5)])
        plate(PLUM,[(-19,4),(-23,1),(-22,-5),(-16,-11),(-16,-17),(-10,-22),(-4,-22),
                    (2,-28),(11,-26),(21,-24),(22,-22),(15,-24),(11,-21),(8,-16),
                    (9,-14),(5,-14),(2,-8),(-5,-6),(-9,-1),(-15,3)])
        plate(SILVER,[(-22,-2),(-21,-5),(-15,-11),(-15,-16),(-9,-21),(-3,-21),(2,-27),
                      (10,-26),(21,-24),(15,-24),(8,-24),(2,-18),(-5,-17),(-10,-12),
                      (-11,-8),(-17,-4)])
        line(EDGE,[(-20,-4),(-15,-9),(-15,-15),(-9,-20),(-3,-20),(2,-26),(10,-25),(17,-24)],2)
        plate(STEEL,[(2,-23),(7,-24),(14,-23),(9,-20),(7,-16),(2,-14),(-3,-17)])
        plate(SLATE,[(-9,-17),(-3,-19),(1,-15),(-1,-12),(-6,-11),(-11,-9),(-12,-13)])
        plate(STEEL,[(-15,-8),(-7,-10),(-3,-8),(-6,-6),(-12,0),(-19,1),(-20,-3)])
        line(INK,[(-2,-20),(1,-17),(3,-17)])
        line(INK,[(-13,-9),(-10,-7),(-7,-7)])
        # Exposed piston and diagonally open heel on each cutter assembly.
        plate(SPINE,[(-19,3),(-16,-4),(-8,-7),(-2,-6),(0,-1),(-6,1),(-10,0),(-15,5)])
        plate(INK,[(-16,2),(-14,-3),(-7,-5),(-7,-3),(-11,0)])
        line(COPPER,[(-14,1),(-11,1),(-7,-2),(-4,-3)],2)
        line(BRASS,[(-10,0),(-7,-2)])
        draw.point(path([(-8,-13)])[0],fill=CYAN)

    draw.polygon([(21,22),(29,19),(36,22),(40,27),(43,30),(43,39),(35,45),(27,43),
                  (23,39),(18,35),(19,27)],fill=INK)
    draw.polygon([(22,25),(29,21),(35,24),(39,29),(41,31),(41,37),(35,43),(27,41),
                  (22,35),(20,30)],fill=PLUM)
    draw.line([(21,30),(23,26),(29,23),(34,25)],fill=SILVER,width=2)
    draw.line([(34,42),(39,37),(40,34)],fill=STEEL,width=2)
    draw.line([(25,39),(29,41),(33,41)],fill=COPPER,width=2)
    draw.polygon([(29,26),(34,27),(38,32),(36,37),(32,39),(27,36),(24,32)],fill=SPINE)
    draw.polygon([(29,28),(33,29),(36,32),(34,36),(30,37),(27,34),(27,31)],
                 fill=(CYAN,"#abdde3","#d9f1f1")[frame])
    draw.line([(30,31),(32,31),(33,33),(31,34)],fill=INK)
    draw.point((23,34),fill=BRASS)
    draw.point((38,29),fill=BRASS)
    return canvas


def wing_contact(frame):
    canvas=Image.new("RGBA",(57,57))
    draw=ImageDraw.Draw(canvas)
    if frame==0:
        draw.polygon([(43,12),(44,19),(40,27),(34,34),(25,40),(15,43),(9,42),
                      (18,38),(28,31),(35,24),(39,17)],fill="#9d73bc")
        draw.polygon([(41,14),(43,17),(40,23),(36,29),(30,34),(24,37),(13,41),
                      (21,36),(28,30),(34,23)],fill=SILVER)
        draw.line([(41,17),(37,23),(32,29),(26,34),(20,37)],fill=EDGE,width=2)
        draw.line([(34,30),(37,33),(38,37)],fill=BRASS)
        draw.line([(25,32),(21,31),(17,27)],fill=BRASS)
    elif frame==1:
        draw.line([(42,15),(42,19),(38,24),(34,29),(28,34),(21,38),(15,40)],fill=SILVER,width=2)
        draw.line([(36,25),(31,31),(26,34)],fill=EDGE)
        draw.line([(26,33),(21,31),(17,29)],fill=COPPER)
        draw.line([(35,31),(38,35),(40,39)],fill=BRASS)
    elif frame==2:
        draw.line([(39,20),(35,26),(31,30)],fill="#a280bc")
        draw.line([(25,32),(22,34),(18,36)],fill="#8d6ba7")
        draw.line([(39,35),(42,39)],fill=COPPER)
        draw.point((16,27),fill=BRASS)
    else:
        draw.point((12,25),fill=COPPER)
        draw.point((44,41),fill="#9a657b")
        draw.point((19,39),fill="#8d6ba7")
    return canvas


def edge_contact(frame):
    canvas=Image.new("RGBA",(57,57))
    draw=ImageDraw.Draw(canvas)
    if frame==0:
        draw.polygon([(39,10),(40,17),(34,24),(32,30),(26,34),(18,43),(19,37),
                      (24,31),(26,25),(32,20)],fill=SILVER)
        draw.line([(38,15),(34,21),(30,24),(28,30),(24,33),(20,38)],fill=EDGE,width=2)
        draw.line([(28,21),(24,24),(22,26)],fill="#f8ced0",width=2)
        draw.line([(33,29),(31,33),(27,36)],fill="#ac86c3",width=2)
        draw.line([(33,28),(38,27),(42,24)],fill="#ffd3aa")
        draw.line([(24,28),(20,26),(16,25)],fill=COPPER)
    elif frame==1:
        draw.line([(38,15),(34,20),(31,22)],fill=SILVER,width=2)
        draw.line([(29,26),(27,30),(24,33),(21,37)],fill=EDGE,width=2)
        draw.line([(19,27),(16,24),(13,23)],fill=BRASS)
        draw.line([(37,29),(41,27),(44,24)],fill=COPPER)
    elif frame==2:
        draw.line([(36,19),(33,23)],fill="#aa89c3")
        draw.line([(23,32),(20,36)],fill="#b68fc6")
        draw.line([(13,23),(9,21)],fill=COPPER)
        draw.line([(44,24),(47,22)],fill=BRASS)
        draw.point((17,33),fill="#c0877c")
    else:
        draw.point((9,19),fill="#b77c77")
        draw.point((49,21),fill="#a67683")
        draw.point((15,34),fill=COPPER)
    return canvas


def main():
    designs=(("a",twin_wings,wing_contact,.62,.78),("b",folded_edges,edge_contact,.61,.75))
    for tag,blade,impact,blade_scale,hit_scale in designs:
        folder=ROOT/"art"/tag
        folder.mkdir(parents=True,exist_ok=True)
        catalog={}
        sheet(folder,"ev05_blade",[blade(i) for i in range(3)],(32,32),blade_scale,catalog)
        sheet(folder,"ev05_hit",[impact(i) for i in range(4)],(28,28),hit_scale,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/ev05/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
