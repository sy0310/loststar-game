"""Native pixel cels for the two top-down blades and their contact sequence."""
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK, DARK, STEEL, PALE = "#1c1828", "#443a54", "#817d9b", "#c9c2d1"
EDGE, BRONZE, COPPER, GOLD = "#f5dfdd", "#733d36", "#c4744b", "#f6ad68"
FIRE, HOT = "#f58245", "#fff2c0"


def blade(tag, frame):
    im = Image.new("RGBA", (65, 65))
    draw = ImageDraw.Draw(im)
    for sign in (-1, 1):
        def path(points):
            reach = .78 if tag == "b" and sign < 0 else 1
            return [(32 + round(x * sign * reach), 32 + round(y * sign * reach)) for x, y in points]

        def plate(color, points):
            draw.polygon(path(points), fill=color)

        def line(color, points, width=1):
            draw.line(path(points), fill=color, width=width)

        if tag == "a":
            plate(INK, [(-28,8),(-29,0),(-25,-10),(-18,-18),(-8,-25),(2,-28),(15,-26),
                        (25,-21),(29,-13),(20,-17),(12,-18),(1,-16),(-8,-11),(-14,-4),(-21,8)])
            plate(DARK, [(-26,6),(-27,0),(-23,-9),(-17,-17),(-7,-23),(2,-26),(15,-24),
                         (23,-20),(25,-16),(17,-19),(9,-20),(0,-18),(-10,-12),(-17,-3),(-21,6)])
            plate(STEEL, [(-26,2),(-23,-10),(-16,-16),(-7,-22),(3,-25),(14,-24),(22,-20),
                          (14,-22),(4,-22),(-5,-20),(-13,-14),(-21,-6),(-22,3)])
            line(EDGE, [(-25,-1),(-22,-9),(-16,-15),(-8,-21),(2,-24),(12,-24),(19,-22)],2)
            plate(PALE, [(-20,-10),(-13,-16),(-9,-19),(-8,-15),(-13,-10),(-18,-5)])
            plate(PALE, [(-6,-20),(1,-23),(8,-23),(7,-20),(0,-19),(-6,-16)])
            line(INK, [(-12,-16),(-10,-14),(-9,-12)])
            plate(INK, [(-24,7),(-20,-3),(-8,-10),(3,-7),(3,-2),(-9,3),(-14,7)])
            plate(STEEL, [(-22,5),(-17,-2),(-9,-7),(-1,-6),(-5,-2),(-12,1),(-15,5)])
            plate(DARK, [(-14,4),(-10,-3),(-6,-4),(-4,0),(-8,4)])
            line(BRONZE, [(-21,4),(-14,1),(-6,-2)],4)
            line(COPPER, [(-21,3),(-14,0),(-7,-2)],2)
            for x,y in [(-18,2),(-14,0),(-10,-1)]:
                line(GOLD, [(x,y-2),(x+1,y+1)])
        else:
            front = sign > 0
            tip = 26 if front else 19
            plate(INK, [(-24,7),(-22,-6),(-19,-9),(-19,-17),(-10,-25),(-4,-25),
                        (3,-31),(tip,-26),(tip+3,-20),(15,-22),(9,-17),(12,-13),
                        (3,-11),(-4,-5),(-8,2),(-16,7)])
            plate(DARK, [(-22,5),(-20,-5),(-17,-9),(-17,-16),(-9,-23),(-3,-23),
                         (4,-29),(tip-1,-25),(tip+1,-22),(14,-24),(7,-17),(8,-15),
                         (2,-13),(-6,-6),(-10,1),(-16,5)])
            plate(STEEL, [(-20,-3),(-17,-8),(-16,-16),(-9,-22),(-3,-22),(4,-28),
                          (tip-2,-25),(13,-25),(7,-22),(3,-19),(-6,-17),(-10,-11),(-15,-5)])
            line(EDGE, [(-19,-5),(-16,-9),(-15,-16),(-9,-21),(-3,-21),(4,-27),(tip-4,-24)],2)
            plate(PALE, [(6,-25),(13,-25),(9,-21),(5,-18),(0,-18),(3,-22)])
            plate(PALE, [(-12,-17),(-8,-20),(-3,-19),(-5,-15),(-10,-12)])
            plate(INK, [(-21,3),(-18,-6),(-13,-11),(-4,-12),(2,-8),(-3,-1),(-12,4)])
            plate(BRONZE, [(-19,2),(-16,-5),(-11,-9),(-5,-9),(-1,-7),(-6,-2),(-13,2)])
            for x,y in [(-16,-3),(-12,-5),(-8,-7)]:
                line(COPPER,[(x-1,y+3),(x+2,y-2)],3)
                line(GOLD,[(x,y+1),(x+1,y-2)])
            line(INK,[(-12,-13),(-9,-12),(-7,-11)])
            line(STEEL,[(-19,3),(-14,4),(-8,1),(-5,-3)],2)
        line(HOT if frame==2 else GOLD if frame==1 else COPPER,[(-20,4),(-18,3)])
        draw.point(path([(-6,-6)])[0],fill=EDGE)
    points=[(22,29),(27,23),(36,23),(42,28),(43,35),(37,41),(28,41),(22,36)]
    draw.polygon(points, fill=INK)
    draw.polygon([(24,29),(28,25),(36,25),(40,29),(40,35),(36,39),(28,39),(24,35)],fill=STEEL)
    draw.line([(24,31),(28,25),(35,25),(38,27)],fill=EDGE,width=2)
    draw.polygon([(28,29),(32,27),(37,30),(37,34),(33,37),(28,34)],fill=DARK)
    draw.line([(27,36),(30,38),(35,38),(39,34)],fill=COPPER,width=2)
    draw.rectangle((30,30,34,33),fill=(COPPER,GOLD,HOT)[frame])
    draw.line([(30,31),(31,30)],fill=HOT if frame else GOLD)
    return im


def cut(tag, frame):
    im = Image.new("RGBA", (57, 57))
    draw = ImageDraw.Draw(im)
    spread = (0, 5)[frame]
    points = [(28,8-spread),(23,16),(19,24),(20,34),(29,47+spread)]
    if tag == "b":
        points = [(23,6-spread),(17,19),(23,25),(19,34),(27,50+spread)]
    draw.line(points,fill=COPPER,width=4 if not frame else 2)
    draw.line(points,fill=HOT if not frame else GOLD,width=2 if not frame else 1)
    draw.line([(28,24),(32,28),(27,33)],fill=EDGE,width=2 if not frame else 1)
    for x,y in ((15,19),(34,22),(33,35),(10,32),(23,46)):
        draw.line([(x,y),(x+(2+spread)//2,y-1-spread//2)],fill=GOLD)
    return im


def ignition(tag, frame):
    im = Image.new("RGBA", (65, 65))
    draw = ImageDraw.Draw(im)
    n = (9,12,14,16)[frame]
    if frame < 2:
        draw.polygon([(32,32-n),(36,28),(32+n,29),(37,34),(37,32+n),(30,39),
                      (32-n,36),(27,30),(26,25)],fill=FIRE if tag=="b" else COPPER)
        draw.polygon([(32,26),(38,29),(36,36),(30,37),(27,32)],fill=GOLD)
        draw.polygon([(32,28),(36,31),(32,36),(28,32)],fill=HOT)
    for i,(dx,dy) in enumerate(((1,-4),(4,-2),(4,1),(1,4),(-3,3),(-4,-1),(-2,-4))):
        k = (2,3,4,5)[frame] + i%2
        px,py=32+dx*k,32+dy*k
        draw.line([(px-dx,py-dy),(px,py)],fill=GOLD if (i+frame)%3 else FIRE,width=1)
        if frame in (1,2):
            draw.point((px+dx,py+dy),fill=COPPER)
    return im


def icon(master, miniature, size):
    source = miniature if size <= 32 else master
    alpha = source.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    source = source.crop(alpha.getbbox())
    padding = max(1, round(size * .075))
    factor = (size - 2 * padding) / max(source.size)
    method = Image.Resampling.NEAREST if size <= 32 else Image.Resampling.LANCZOS
    scaled = source.resize(tuple(round(n * factor) for n in source.size), method)
    clipped = scaled.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    output = scaled.convert("RGB").quantize(colors=32 if size<=32 else 96, dither=Image.Dither.NONE).convert("RGBA")
    output.putalpha(clipped)
    canvas = Image.new("RGBA", (size, size))
    canvas.alpha_composite(output, ((size-output.width)//2, (size-output.height)//2))
    return canvas


def main():
    for tag in ("a","b"):
        folder = ROOT / "art" / tag
        folder.mkdir(parents=True, exist_ok=True)
        catalog = {}
        sheet(folder, "fu02_blade", [blade(tag,i) for i in range(3)], (32,32), .53, catalog)
        sheet(folder, "fu02_cut", [cut(tag,i) for i in range(2)], (28,28), .78, catalog)
        sheet(folder, "fu02_ignition", [ignition(tag,i) for i in range(4)], (32,32), .84, catalog)
        for row in catalog.values():
            row["src"] = row["src"].replace("/ev01/", "/fu02/")
        (folder / "catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")
        if "--sprites-only" not in sys.argv:
            with Image.open(ROOT / "art/source" / f"{tag}.png") as source:
                master = source.convert("RGBA")
            mask = master.getchannel("A")
            assert mask.getextrema() == (0,255), tag
            for size in (16,24,32,64,96,128):
                icon(master,blade(tag,0),size).save(folder/f"blastwheel-{size}.png",optimize=True)


if __name__ == "__main__":
    main()
