"""Author Collapse Core battle pixels and prepare an independent UI sheet per design."""
import json
import math
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc331-ev01"))
from draw_art import sheet

INK = "#1e142b"
STEEL = "#413354"
STEEL_WARM = "#594063"
PLATE = "#72597d"
BEVEL = "#b18a9f"
SEAM = "#d9bae4"
DARK_COPPER = "#754053"
COPPER = "#b16752"
ORANGE = "#eb9a60"
BRASS = "#ffc58c"
LILAC = "#bc86d9"
FLASH = "#ffe5f4"
VOID = "#130d1e"


def translate_shape(draw, code, origin, angle):
    sine, cosine = math.sin(angle), math.cos(angle)
    for fill, points in code:
        p = [(round(origin[0] + x * cosine - y * sine), round(origin[1] + x * sine + y * cosine)) for x, y in points]
        draw.polygon(p, fill=fill)


def polar_cell(center, radius, sections, rotation=0):
    return [(round(center + math.cos(rotation + math.tau * i / sections) * radius),
             round(center + math.sin(rotation + math.tau * i / sections) * radius))
            for i in range(sections)]


def ram_code(tip):
    return [
        (INK, [(-11,-30),(-6,-35),(7,-35),(11,-31),(10,-15),(7,-11),(-7,-11),(-10,-16)]),
        (DARK_COPPER, [(-10,-29),(-5,-33),(7,-33),(9,-29),(8,-17),(6,-13),(-6,-13),(-8,-18)]),
        (ORANGE, [(-9,-29),(-5,-32),(6,-32),(8,-29),(6,-24),(-6,-24)]),
        (BRASS, [(-8,-29),(-5,-31),(5,-31),(6,-29),(-5,-29)]),
        (COPPER, [(-8,-24),(7,-24),(7,-18),(4,-17),(-5,-17),(-7,-19)]),
        (STEEL, [(-5,-22),(5,-22),(5,-16),(3,-14),(-3,-14),(-5,-15)]),
        (tip, [(-3,-20),(3,-20),(2,-16),(-2,-16)]),
        (BRASS, [(-7,-26),(-5,-26),(-5,-24),(-7,-24)]),
        (DARK_COPPER, [(6,-22),(8,-22),(7,-17),(5,-16)]),
    ]


def gate_code(tip):
    return [
        (INK, [(-25,-10),(-15,-25),(-8,-25),(-8,-15),(-14,-11),(-17,-1),
               (-14,9),(-8,14),(-8,25),(-17,25),(-25,17),(-30,8),(-30,-5)]),
        (DARK_COPPER, [(-24,-10),(-15,-23),(-10,-23),(-10,-17),(-16,-10),(-20,-3),
                       (-17,10),(-10,15),(-10,23),(-16,23),(-23,16),(-28,7),(-28,-4)]),
        (COPPER, [(-25,-9),(-15,-21),(-11,-21),(-12,-17),(-17,-11),(-20,-6),
                  (-24,-1),(-24,7),(-19,15),(-12,19),(-12,22),(-18,20),(-25,13),(-27,5),(-27,-4)]),
        (ORANGE, [(-25,-7),(-16,-20),(-12,-20),(-16,-16),(-21,-10),(-23,-6),(-23,4),(-21,9),(-24,7)]),
        (BRASS, [(-24,-7),(-16,-18),(-16,-16),(-22,-8),(-22,-5),(-24,-3)]),
        (STEEL_WARM, [(-24,-1),(-19,-4),(-19,5),(-17,10),(-22,10),(-24,6)]),
        (tip, [(-21,-2),(-19,-3),(-19,5),(-18,8),(-21,7)]),
        (ORANGE, [(-21,14),(-15,20),(-12,20),(-12,21),(-16,21),(-23,15)]),
    ]


def core(tag, frame):
    width = 77
    center = width // 2
    image = Image.new("RGBA", (width, width))
    d = ImageDraw.Draw(image)
    tip = (LILAC, SEAM, FLASH, BRASS)[frame]
    count, turn = (12, math.pi / 12) if tag == "a" else (8, math.pi / 8)
    for size, color in ((33, INK), (31, STEEL), (28, PLATE), (25, STEEL_WARM),
                        (22, BEVEL), (19, STEEL), (17, INK)):
        d.polygon(polar_cell(center, size, count, turn), fill=color)
    for i in range(count):
        angle = turn + (i+.4)*math.tau/count
        x, y = center+math.cos(angle)*26, center+math.sin(angle)*26
        d.rectangle((round(x)-1,round(y)-1,round(x)+1,round(y)+1),fill=INK)
        d.point((round(x),round(y)),fill=BRASS if i%3==0 else SEAM)
    for i in range(3 if tag=="a" else 2):
        angle = i*math.tau/(3 if tag=="a" else 2)
        translate_shape(d, ram_code(tip) if tag=="a" else gate_code(tip), (center, center), angle)
    for size, color in ((13, "#372346"), (11, "#692e69"), (9, "#4a2056"), (7, VOID)):
        d.polygon(polar_cell(center, size, count, turn), fill=color)
    if tag=="a":
        d.line([(31,36),(33,33),(37,32),(40,33)],fill=tip,width=2)
        d.line([(45,39),(42,44),(37,45)],fill=LILAC,width=1)
    else:
        d.line([(30,39),(32,35),(34,34)],fill=tip,width=2)
        d.line([(42,43),(45,40),(46,38)],fill=tip,width=2)
    if frame==3:
        d.polygon([(36,38),(38,35),(40,38),(38,41)],fill=FLASH)
    return image


def flow(tag, frame):
    image = Image.new("RGBA", (19, 16))
    d = ImageDraw.Draw(image)
    colors = (BRASS, SEAM)
    if tag == "a":
        d.polygon([(3,10),(7,7),(9,3),(11,7),(15,10),(13,12),(9,9),(5,12)],fill=DARK_COPPER)
        d.line([(4,10),(9,5),(14,10)],fill=colors[frame],width=2)
        d.point((9,5),fill=FLASH)
    else:
        d.line([(4,10),(8,6),(10,6),(14,10)],fill=colors[frame],width=2)
        d.line([(7,7),(9,4),(11,7)],fill=FLASH)
        d.point((9,11),fill=LILAC)
    return image


def focus(tag, frame):
    image = Image.new("RGBA", (103, 103))
    d = ImageDraw.Draw(image)
    light = (ORANGE, BRASS, FLASH)[frame]
    if tag == "a":
        for i in range(3):
            translate_shape(d, [
                (INK, [(-11,-43),(-5,-48),(5,-48),(11,-43),(9,-39),(4,-44),(-4,-44),(-9,-39)]),
                (light, [(-10,-43),(-5,-47),(5,-47),(10,-43),(9,-41),(5,-45),(-5,-45),(-9,-41)]),
            ], (51,51), i*math.tau/3)
    else:
        for i in range(2):
            translate_shape(d, [
                (INK, [(-51,-9),(-45,-15),(-39,-15),(-39,-11),(-44,-11),(-47,-8),(-47,8),
                       (-44,11),(-39,11),(-39,15),(-45,15),(-51,9)]),
                (light, [(-50,-8),(-45,-13),(-41,-13),(-44,-11),(-48,-7),(-48,7),(-44,11),
                         (-41,13),(-45,13),(-50,8)]),
            ], (51,51), i*math.pi)
    return image


def seal(tag, frame):
    image = Image.new("RGBA", (69, 69))
    d = ImageDraw.Draw(image)
    life = 5 - frame
    center = 34
    age = frame / 4
    outer = round(30 - 25*age)
    inner = max(2, outer-6)
    sectors = 3 if tag=="a" else 4
    color = (BRASS, FLASH, SEAM, LILAC, STEEL_WARM)[frame]
    for i in range(sectors):
        angle = i*math.tau/sectors+(math.pi/6 if tag=="a" else 0)
        translate_shape(d, [(STEEL, [(-5,-outer), (5,-outer),(4,-inner),(-4,-inner)]),
                            (color,[(-2,-outer+1),(3,-outer+1),(0,-inner)])],(center,center),angle)
    width = min(6,life)
    d.polygon([(center-width,center),(center,center-width),(center+width,center),
               (center,center+width)],fill=color)
    d.point((center,center),fill=FLASH)
    return image


def icon_size(source, tag, size):
    if size<=24:
        outline=core(tag,2)
        outline=outline.crop(outline.getbbox())
        icon=outline.resize((size-2,size-2), Image.Resampling.NEAREST)
    else:
        factor=(size-2*max(2,round(size*.06)))/max(source.size)
        raw=source.resize(tuple(round(x*factor) for x in source.size),Image.Resampling.LANCZOS)
        alpha=raw.getchannel("A").point(lambda n:255 if n>=136 else 0)
        icon=raw.convert("RGB").quantize(colors=64 if size==32 else 95,
            dither=Image.Dither.NONE).convert("RGBA")
        icon.putalpha(alpha)
    final = Image.new("RGBA",(size,size))
    final.alpha_composite(icon,((size-icon.width)//2,(size-icon.height)//2))
    return final


def main():
    frames_only = "--frames-only" in sys.argv
    for tag in ("a","b"):
        folder = ROOT / "art" / tag
        folder.mkdir(parents=True, exist_ok=True)
        if not frames_only:
            raw = Image.open(ROOT/"art/source"/f"{tag}.png").convert("RGBA")
            alpha = raw.getchannel("A").point(lambda n:255 if n>=145 else 0)
            assert alpha.getextrema()==(0,255)
            raw = raw.crop(alpha.getbbox())
            for size in (16,24,32,64,96,128):
                icon_size(raw, tag, size).save(folder/f"collapse-{size}.png", optimize=True)
        catalog={}
        sheet(folder,"ev08_core",[core(tag,i) for i in range(4)],(38,38),.87,catalog)
        sheet(folder,"ev08_focus",[focus(tag,i) for i in range(3)],(51,51),1,catalog)
        sheet(folder,"ev08_flow",[flow(tag,i) for i in range(2)],(9,8),.92,catalog)
        sheet(folder,"ev08_seal",[seal(tag,i) for i in range(5)],(34,34),1,catalog)
        for row in catalog.values():
            row["src"]=row["src"].replace("/ev01/","/ev08/")
        (folder/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__ == "__main__":
    main()
