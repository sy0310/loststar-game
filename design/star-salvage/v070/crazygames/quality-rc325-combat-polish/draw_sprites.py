"""Top-down pixel masters for the selected blade and shield; authored at their own grid."""
from hashlib import sha256
from math import cos, pi, sin
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "quality-rc321-combat-weapons"))
from draw_sprites import PALETTE, sprite


def blade(stage):
    image, poly, runs = sprite((41, 37))
    for back in (False, True):
        def plate(color, *vertices):
            poly(color, *[(40-x, 36-y) if back else (x, y) for x, y in vertices])

        # Opposed crescent blades with an open hook, stepped bevels and independent bearings.
        plate("ink", (1,26),(1,18),(4,11),(9,6),(15,3),(22,1),(30,1),(36,3),(39,7),
              (33,5),(27,6),(21,8),(16,11),(14,14),(15,18),(12,21),(8,21),(5,22),(3,25))
        plate("depth", (2,22),(3,16),(6,11),(11,6),(17,4),(23,2),(30,2),(35,3),(37,5),
              (31,4),(25,6),(19,8),(14,12),(12,15),(13,18),(11,19),(7,19),(4,23))
        plate("violet", (3,18),(6,12),(11,8),(18,5),(24,3),(30,3),(35,4),
              (27,5),(21,7),(17,8),(11,12),(8,16),(7,19),(4,21))
        plate("steel", (2,20),(4,14),(8,9),(13,6),(20,3),(24,2),(30,2),(34,3),
              (24,3),(18,5),(13,8),(8,12),(5,17),(3,23))
        plate(("white","ion","silver")[stage], (2,22),(4,15),(8,10),(13,6),(20,3),(26,2),(31,2),
              (22,4),(16,6),(11,9),(7,13),(4,18),(3,22))
        plate("lilac", (7,14),(11,10),(15,8),(19,7),(17,9),(13,10),(10,13),(9,15))
        plate("silver", (10,8),(13,6),(17,5),(16,6),(12,8),(11,9))
        plate("ink", (9,18),(9,15),(11,13),(14,13),(16,15),(16,18),(14,20),(11,20))
        plate("steel", (10,16),(12,14),(14,14),(15,16),(15,18),(13,19),(11,18))
        plate("well", (11,16),(13,15),(14,16),(14,18),(12,18))
        plate(("blue","cyan","teal")[stage], (12,16),(13,16),(13,17),(12,17))
        plate("bronze", (8,12),(10,11),(10,12),(8,13))
    poly("ink", (20,9),(24,11),(30,17),(29,21),(21,28),(17,26),(10,20),(11,16))
    poly("depth", (20,11),(24,13),(28,17),(28,20),(21,26),(17,24),(12,20),(13,16))
    poly("steel", (13,16),(19,11),(22,12),(24,14),(21,15),(19,14),(15,18),(14,21),(12,19))
    poly("violet", (26,17),(28,19),(25,23),(21,26),(17,24),(20,23),(22,23),(25,20))
    poly("white", (14,15),(19,11),(21,12),(18,13),(15,16))
    poly("well", (20,13),(25,18),(24,20),(20,24),(15,19),(16,17))
    poly("teal", (20,15),(24,18),(23,20),(20,22),(17,19),(17,18))
    poly(("cyan","ion","blue")[stage], (20,16),(22,18),(22,19),(20,21),(18,19),(18,18))
    runs("ion", (19,17,20,18))
    runs("bronze", (13,18,13,19),(26,18,26,19),(18,13,19,13),(21,23,22,23))
    return image


def shard():
    image, poly, runs = sprite((11,15))
    poly("ink",(7,1),(9,4),(9,7),(6,12),(1,14),(3,10),(4,6))
    poly("depth",(7,2),(8,4),(8,7),(6,10),(3,12),(5,8),(5,5))
    poly("white",(7,2),(8,4),(8,6),(7,8),(7,5),(6,4))
    poly("lilac",(6,6),(7,7),(6,9),(4,11),(5,8))
    runs("blue",(5,6,5,8))
    return image


def shear(stage):
    image, poly, runs = sprite((31, 27))
    if stage == 0:
        poly("insulator",(5,20),(10,14),(18,7),(26,3),(23,8),(15,13),(9,20),(5,23))
        poly("cyan",(7,19),(12,13),(21,6),(25,4),(20,9),(13,13),(11,16))
        poly("ion",(11,16),(14,12),(20,8),(18,11),(14,14))
        runs("lilac",(6,14,7,14),(22,11,23,11),(9,21,10,21))
    elif stage == 1:
        poly("violetGlow",(4,23),(8,19),(11,17),(12,17),(10,20),(6,23))
        poly("cyan",(17,10),(20,6),(27,2),(24,5),(20,8))
        runs("ion",(18,8,20,8),(10,18,11,18),(21,15,22,15))
        runs("lilac",(3,18,3,19),(25,10,26,10),(14,23,14,24))
    else:
        runs("steel",(3,24,4,24),(27,2,28,2),(26,12,26,13))
        runs("blue",(7,18,7,18),(22,7,22,7),(14,24,14,24))
    return image


def emitter(stage):
    image, poly, runs = sprite((33, 33))
    # X-shaped four-jaw clamp. Cutouts separate the jaws even when drawn over the ship.
    for turn in range(4):
        def arm(color, *vertices):
            for _ in range(turn):
                vertices = tuple((32-y, x) for x, y in vertices)
            poly(color, *vertices)

        arm("ink",(1,4),(4,1),(9,1),(13,5),(15,9),(16,13),(12,17),(8,15),(4,12),(1,8))
        arm("depth",(2,4),(4,2),(9,2),(12,5),(14,9),(14,13),(12,15),(8,13),(4,10),(2,7))
        arm("violet",(3,5),(6,3),(9,4),(12,7),(13,11),(11,13),(8,11),(5,9))
        arm("silver",(2,5),(5,2),(9,2),(11,4),(9,5),(7,4),(5,5),(5,7),(3,8))
        arm("white",(3,4),(5,2),(8,2),(7,3),(5,4),(4,6))
        arm("steel",(8,6),(10,6),(12,9),(12,11),(10,10))
        arm("bronze",(5,7),(7,6),(8,7),(7,9),(6,9))
        arm(("teal","blue","cyan","ion")[stage],(8,10),(9,9),(11,11),(10,12))
    poly("ink",(11,8),(21,8),(25,12),(25,20),(21,25),(11,25),(7,20),(7,13))
    poly("steel",(12,9),(20,9),(24,13),(24,19),(20,24),(12,24),(8,19),(8,13))
    poly("depth",(13,10),(19,10),(23,14),(23,18),(19,23),(13,23),(9,18),(9,14))
    poly("well",(13,11),(19,11),(21,13),(22,17),(20,21),(13,22),(10,19),(10,14))
    poly(("well","teal","blue","cyan")[stage],(14,12),(18,12),(20,14),(20,18),(18,20),(14,20),(12,18),(12,14))
    poly(("teal","blue","cyan","ion")[stage],(14,14),(18,13),(19,15),(18,18),(15,19),(13,17))
    runs(("blue","cyan","ion","ion")[stage],(15,14,16,15))
    return image


def field(stage):
    image = Image.new("RGBA", (75,75))
    draw = ImageDraw.Draw(image)
    center = 37

    def point(degrees, radius):
        rad = degrees*pi/180
        return (round(center+cos(rad)*radius), round(center+sin(rad)*radius))

    for sector in range(4):
        head = 90*sector
        if stage == "ready":
            radius, low, high, peak = 29, 13, 77, "cyan"
        elif stage.startswith("break"):
            phase = int(stage[-1])
            radius, low, high, peak = 29+phase*2, 13+phase*9, 77-phase*9, ("ion","blue","teal")[phase]
        else:
            phase = int(stage[-1])
            radius, low, high, peak = 29, 40-phase*11, 50+phase*11, ("blue","cyan","ion")[phase]
        sections = [(low,high)]
        if stage.startswith("break"):
            sections = [(low,41-phase*3),(50+phase*3,high)]
        for start,end in sections:
            if start>end:
                continue
            outer = [point(head+a,radius) for a in range(start,end+1,2)]
            inner = [point(head+a,radius-2) for a in range(start,end+1,2)]
            draw.line(inner, fill=PALETTE["well"], width=2)
            draw.line(outer, fill=PALETTE["teal"], width=2)
            draw.line(outer, fill=PALETTE[peak], width=1)
        if stage == "ready" or stage == "charge2":
            a, b = point(head,28), point(head,32)
            draw.line([a,b],fill=PALETTE["well"],width=4)
            draw.line([a,b],fill=PALETTE[peak],width=2)
            for at in (head+31,head+60):
                draw.point(point(at,30),fill=PALETTE["ion"])
        elif stage.startswith("break"):
            phase=int(stage[-1])
            for at in (head+10+phase,head+81-phase):
                draw.point(point(at,32+phase*2),fill=PALETTE[peak])
    return image


def main():
    native, sheets = ROOT/"art/native", ROOT/"art/sheets"
    native.mkdir(parents=True, exist_ok=True)
    sheets.mkdir(parents=True, exist_ok=True)
    layers = {
        "blade": ([blade(i) for i in range(3)], (20,18), .57, (70,48,58)),
        "shard": ([shard()], (5,7), .8, (48,)),
        "shear": ([shear(i) for i in range(3)], (15,13), .77, (38,54,58)),
        "shield": ([emitter(i) for i in range(4)], (16,16), .51, (60,60,60,60)),
        "field": ([field(stage) for stage in ("ready","break0","break1","break2","charge0","charge1","charge2")],
                  (37,37), 1, (60,48,50,64,58,58,58)),
    }
    catalog={}
    for short,(frames,anchor,scale,durations) in layers.items():
        width,height=frames[0].size
        spread=Image.new("RGBA",(width*len(frames),height))
        entries=[]
        for index,(frame,duration) in enumerate(zip(frames,durations)):
            spread.paste(frame,(index*width,0))
            frame.save(native/f"{short}-{index}.png")
            entries.append({"x":width*index,"y":0,"width":width,"height":height,"anchor":anchor,
                            "bounds":frame.getbbox(),"durationMs":duration})
        path=sheets/f"{short}@2x.png"
        spread.resize((spread.width*2,spread.height*2),Image.Resampling.NEAREST).save(path,optimize=True)
        catalog["rc325_"+short]={"src":f"./assets/rc325/{path.name}","nativeSize":spread.size,"kind":"effect",
                                 "frames":entries,"drawScale":scale,"anchors":{},"sha256":sha256(path.read_bytes()).hexdigest()}
    (sheets/"catalog.json").write_text(json.dumps(catalog,indent=2)+"\n")


if __name__=="__main__":
    main()
