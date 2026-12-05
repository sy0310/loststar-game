#!/usr/bin/env python3
"""Original pixel artwork for the A01 review. Coordinates are painted on a 24-unit grid."""
import argparse
import hashlib
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
INK, VOID, STEEL, ASH = "#100e25", "#231c3c", "#51496a", "#89839d"
SILVER, IVORY, WHITE = "#bab8ca", "#eaded4", "#fff3df"
PLUM, PURPLE, LILAC = "#3a215e", "#7644b4", "#ba7af0"
OCEAN, CYAN, ICE = "#087aaf", "#14d8fa", "#b7f6ff"
BRASS, AMBER = "#9d5c3c", "#ffb347"
NEAREST = Image.Resampling.NEAREST


class Paint:
    def __init__(self, width, height=None, project=None):
        self.image = Image.new("RGBA", (width, height or width))
        self.draw = ImageDraw.Draw(self.image)
        self.project = project or (lambda x, y: (int(x * width / 24), int(y * width / 24)))

    def poly(self, color, *points):
        self.draw.polygon([self.project(*p) for p in points], fill=color)

    def line(self, color, *points, width=1):
        self.draw.line([self.project(*p) for p in points], fill=color, width=width)

    def dot(self, color, x, y, size=1):
        self.poly(color, (x, y), (x + size * .6, y), (x + size * .6, y + size * .6), (x, y + size * .6))


def mirror(points, side):
    return [(x if side == 1 else 23 - x, y) for x, y in points]


def hull(p, detail, shade=False):
    w = 1 if detail < 4 else 2
    p.poly(INK, (11, 0), (13, 0), (16, 5), (16, 8), (19, 10), (23, 18),
           (23, 20), (20, 20), (17, 17), (17, 22), (15, 23), (13, 23),
           (12, 21), (10, 23), (8, 23), (6, 22), (6, 17), (3, 20),
           (0, 20), (0, 18), (4, 10), (7, 8), (7, 5))
    if shade:
        return
    for side in (1, -1):
        def panel(color, *shape):
            p.poly(color, *mirror(shape, side))

        def seam(color, *shape):
            p.line(color, *mirror(shape, side), width=w)

        panel(PLUM, (7, 8), (7, 15), (3, 19), (1, 19), (2, 15), (4, 11))
        panel(PURPLE, (6, 10), (6, 14), (2, 18), (3, 14), (4, 12))
        panel(LILAC, (5, 11), (6, 10), (5, 13), (2, 16))
        panel(STEEL, (7, 6), (10, 5), (11, 10), (9, 16), (7, 17), (6, 15))
        panel(IVORY if side == 1 else SILVER, (7, 7), (9, 6), (10, 7), (9, 13), (7, 15))
        panel(ASH, (8, 13), (10, 10), (9, 15), (7, 16))
        panel(VOID, (8, 16), (10, 17), (10, 21), (9, 23), (7, 22), (7, 19))
        panel(STEEL, (8, 17), (9, 17), (10, 20), (9, 22), (7, 22), (7, 20))
        panel(SILVER, (8, 17), (9, 17), (9, 20), (8, 21), (7, 20))
        panel(OCEAN, (7, 22), (8, 21), (9, 21), (10, 22), (9, 23), (8, 23))
        panel(ICE, (8, 22), (9, 22))
        panel(BRASS, (4, 15), (6, 13), (5, 16), (3, 17))
        seam(AMBER, (4, 15), (5, 14))
        if detail >= 2:
            seam(WHITE if side == 1 else ASH, (7.4, 7), (8.7, 6.6))
            seam(VOID, (7.1, 11), (9.2, 9.5))
            seam(PLUM, (4, 13), (5.2, 11.8))
            seam(CYAN, (2.5, 18.5), (3.6, 17.6))
        if detail >= 3:
            seam(ASH, (7.2, 9.9), (8.9, 8.4))
            seam(STEEL, (4.6, 16.6), (5.7, 15.5))
            seam(IVORY, (7.9, 18.4), (8.6, 19.7))
            for x, y in [(7.7, 8.0), (8.2, 12.1), (5.7, 12.8), (8.2, 20.6)]:
                p.dot(INK, *mirror([(x, y)], side)[0], .4)
        if detail >= 4:
            for x, y in [(7.7, 8.5), (7.7, 9.2), (8.4, 13.7), (7.3, 14.7), (5.8, 14.4), (2.6, 17.3)]:
                seam(WHITE if side == 1 else LILAC, (x, y), (x + .32, y - .27))
            for x, y in [(3.6, 15.8), (4, 15.4), (4.4, 15.0), (4.8, 14.7)]:
                seam(BRASS, (x, y), (x + .16, y + .35))
    p.poly(STEEL, (11, 0), (12, 0), (15, 5), (15, 10), (13, 12), (10, 12), (8, 10), (8, 5))
    p.poly(WHITE, (11, 1), (12, 1), (14, 5), (13, 8), (10, 8), (9, 5))
    p.poly(SILVER, (12, 2), (14, 5), (14, 8), (13, 10), (12, 8))
    p.poly(PLUM, (10, 5), (12, 4), (13, 6), (13, 9), (12, 11), (10, 10))
    p.line(LILAC, (10, 6), (11, 5), (12, 5), width=w)
    p.line(PURPLE, (12, 6), (12, 9), (11, 10), width=w)
    p.dot(CYAN, 11, 6.5, .65)
    p.poly(PLUM, (10, 12), (13, 12), (14, 16), (13, 21), (10, 21), (9, 17))
    p.line(LILAC, (10, 18), (10, 20), (11, 21), width=w)


def reactor(p, phase):
    p.poly(INK, (10, 12), (13, 12), (14, 14), (14, 17), (12, 19), (10, 18), (9, 16), (9, 14))
    p.poly(PURPLE, (10, 13), (13, 13), (14, 15), (13, 17), (11, 18), (9, 16), (9, 15))
    p.poly(OCEAN, (11, 13), (13, 14), (13, 16), (12, 17), (10, 16), (10, 14))
    p.poly(CYAN if phase % 3 else ICE, (11, 14), (12, 14), (13, 15), (12, 16), (11, 16), (10, 15))
    p.dot(WHITE, 11.3, 14.9, 1)
    if phase % 2:
        p.dot(ICE, 13.4, 15, .6)


def flame(p, phase, hero=False):
    length = [15, 18, 17, 20, 16, 19, 17, 14][phase]
    p.poly(PLUM, (8, 3), (16, 3), (17, 7), (14, length - 2), (12, length + 2), (10, length), (7, 9))
    p.poly(OCEAN, (9, 3), (15, 3), (15, 8), (12, length), (10, length - 2), (8, 8))
    p.poly(CYAN, (10, 3), (14, 3), (14, 7), (12, length - 2), (10, length - 6), (9, 8))
    p.poly(ICE, (10, 3), (13, 3), (13, 7), (11, length - 5), (10, 8))
    p.line(WHITE, (11, 4), (11, 8), width=2 if hero else 1)
    p.dot(CYAN, 15, length - 2)
    p.dot(OCEAN, 9, length + 1)


def turret(p):
    p.poly(INK, (9, 2), (14, 2), (15, 9), (17, 13), (17, 17), (14, 20),
           (9, 20), (6, 17), (6, 13), (8, 9))
    p.poly(STEEL, (7, 13), (10, 10), (14, 10), (16, 14), (16, 17), (13, 19), (9, 18))
    p.poly(PURPLE, (8, 14), (10, 11), (14, 11), (15, 15), (13, 17), (9, 17))
    p.poly(IVORY, (10, 3), (13, 3), (13, 11), (14, 13), (12, 14), (10, 12))
    p.line(ASH, (12, 5), (12, 12))
    p.line(OCEAN, (10, 4), (13, 4))
    p.dot(ICE, 11, 3, 2)
    p.line(AMBER, (8, 14), (10, 13))
    p.line(LILAC, (13, 16), (15, 14))


def drone(p, rank, cx=12, cy=12, detail=1):
    def panel(color, *points):
        p.poly(color, *((cx + x * detail, cy + y * detail) for x, y in points))

    panel(INK, (-2, -6), (2, -6), (4, -3), (7, -2), (7, 2), (5, 3), (3, 2),
          (2, 5), (-2, 5), (-3, 2), (-5, 3), (-7, 2), (-7, -2), (-4, -3))
    for s in [-1, 1]:
        panel(PLUM if rank == 2 else STEEL, (s, -2), (s*5, -3), (s*7, -1), (s*6, 2), (s*3, 1))
        panel(AMBER if rank else SILVER, (s*4, -2), (s*6, -1), (s*5, 1), (s*4, 0))
        panel(OCEAN, (s*5, 1), (s*6, 1), (s*6, 2), (s*5, 3))
    panel(IVORY, (-2, -5), (2, -5), (3, -2), (2, 3), (-2, 3), (-3, -2))
    panel(PURPLE, (-2, -2), (2, -2), (2, 2), (0, 4), (-2, 2))
    panel(CYAN, (-1, -1), (1, -1), (1, 1), (0, 2), (-1, 1))
    panel(ICE, (0, -1), (1, 0), (0, 1), (-1, 0))


def spark(p, frame, fusion=True):
    x, y = 12, 12
    spread = [2, 5, 7, 9, 10, 11][frame]
    for spoke in range(8):
        angle = (spoke + .17) * math.tau / 8
        end = (x + math.cos(angle) * spread, y + math.sin(angle) * spread)
        mid = ((x+end[0])/2 - math.sin(angle) * 1.4, (y+end[1])/2 + math.cos(angle) * 1.4)
        tail = (x + math.cos(angle)*spread*.3, y + math.sin(angle)*spread*.3)
        color = (LILAC if fusion else CYAN) if spoke % 2 else (AMBER if fusion else OCEAN)
        p.line(color, tail, mid, end)
        if frame < 4:
            p.dot(WHITE if fusion else ICE, *end, 1)
    if frame < 4:
        p.poly(CYAN, (12, 9), (15, 12), (12, 15), (9, 12))
        p.poly(WHITE, (12, 10), (14, 12), (12, 14), (10, 12))


def shield(p, phase):
    points = [(12 + 11*math.cos(i*math.pi/3), 12 + 11*math.sin(i*math.pi/3)) for i in range(6)]
    for i, start in enumerate(points):
        end = points[(i+1) % 6]
        p.line((15, 133, 183, 90), start, end)
        a, b = (start, end) if (i + phase) % 3 == 0 else (end, start)
        p.line(CYAN if (i + phase) % 3 == 0 else OCEAN, a, ((a[0]*3+b[0])/4, (a[1]*3+b[1])/4))
        p.dot(ICE, *a, .55)


def hero():
    # Three-quarter projection of original authored panels, with a real separate depth layer.
    def project(x, y):
        return (round(106 + (x-12)*5.4 - (y-12)*3.6), round(78 + (x-12)*.95 + (y-12)*4.5))

    top = Paint(224, 174, project)
    hull(top, 4)
    reactor(top, 1)
    glow = Image.new("RGBA", top.image.size)
    for anchor_x in (8.5, 14.5):
        start = project(anchor_x, 23)
        jet = Paint(224, 174, lambda x, y: (round(start[0] + (x-12)*1.9 - (y-3)*2.75),
                                               round(start[1] + (x-12)*.35 + (y-3)*2.9)))
        flame(jet, 3, hero=True)
        glow.alpha_composite(jet.image)
    depth = Image.new("RGBA", top.image.size)
    mask = top.image.getchannel("A")
    for offset in range(8, 0, -1):
        color = Image.new("RGBA", top.image.size, PLUM if offset < 4 else INK)
        color.putalpha(mask)
        depth.alpha_composite(color, (offset//3, offset))
    for axis in (2, 7, 12, 17, 22):
        x, y = project(axis, 16 if axis in (2, 22) else 21)
        ImageDraw.Draw(depth).line([(x, y+5), (x+5, y+6)], fill=STEEL, width=1)
    gun = Paint(224, 174, lambda x,y: project(11.5+(x-12)*.38, 9+(y-12)*.4))
    turret(gun)
    return {"exhaust": glow, "underside": depth, "plating": top.image, "turret": gun.image}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def generate(output):
    for directory in ("native", "runtime", "layers"):
        (output / directory).mkdir(parents=True, exist_ok=True)
    entries = {}

    def store(id, source, cells=None, timings=None, anchor=None, layers=None):
        size = source.size
        native = output / "native" / f"{id}.png"
        runtime = output / "runtime" / f"{id}@2x.png"
        source.save(native, optimize=True)
        source.resize((size[0]*2, size[1]*2), NEAREST).save(runtime, optimize=True)
        width = cells or size[0]
        frames = []
        for i, left in enumerate(range(0, size[0], width)):
            cell = source.crop((left, 0, left+width, size[1]))
            frame = dict(x=left, y=0, width=width, height=size[1],
                         anchor=anchor or [width/2, size[1]/2], bounds=cell.getbbox())
            if timings:
                frame["durationMs"] = timings[i]
            frames.append(frame)
        entries[id] = dict(nativeSize=list(size), frames=frames, sha256=digest(runtime),
                           nativeSha256=digest(native))
        if layers:
            entries[id]["layers"] = {}
            for name, layer in layers.items():
                target = output / "layers" / f"{id}-{name}.png"
                layer.save(target, optimize=True)
                entries[id]["layers"][name] = digest(target)

    def sprite(id, size, draw):
        p = Paint(*size)
        draw(p)
        store(id, p.image)

    def atlas(id, size, count, timings, draw, anchor=None):
        image = Image.new("RGBA", (size*count, size))
        for frame in range(count):
            p = Paint(size)
            draw(p, frame)
            image.alpha_composite(p.image, (size*frame, 0))
        store(id, image, size, timings, anchor)

    for index, size in enumerate((24, 32, 48), 1):
        id = f"v0{index}"
        body, core = Paint(size), Paint(size)
        hull(body, index)
        reactor(core, 0)
        store(f"{id}-hull", body.image)
        store(f"{id}-assembled", Image.alpha_composite(body.image, core.image),
              layers={"plating": body.image, "reactor": core.image})
        atlas(f"{id}-core", size, 4, [170, 160, 180, 210], reactor)
        entries[f"{id}-hull"]["geometry"] = {
            "forward": [0, -1], "center": [size/2, size/2], "drawScale": 48/size,
            "exhaustWorld": [[-7, 22], [5, 22]], "turretWorld": [0, -1],
            "collisionRadiusNativeBaseline": 7,
        }

    atlas("thruster", 24, 8, [48, 46, 52, 48, 54, 50, 50, 55], flame, [12, 3])
    atlas("shield-field", 64, 4, [135]*4, shield)
    atlas("arc-hit", 24, 6, [36]*6, lambda p, frame: spark(p, frame, False))
    atlas("hive-hit", 24, 6, [36]*6, spark)
    sprite("cannon", (24, 24), turret)

    for rank, (id, size) in enumerate(zip(("drone_body", "hunter_drone", "hive_drone"), ((24,24), (28,28), (32,28)))):
        def body(p, rank=rank):
            drone(p, rank, detail=(.92, .94, .87)[rank])
        # Drone sprites are centred in their rectangular atlas cell.
        p = Paint(*size, project=lambda x, y: (round(x*size[0]/24), round(y*size[1]/24)))
        body(p)
        store(id, p.image)

    sprite("drone", (24,24), lambda p: drone(p, 0, detail=1.38))
    sprite("hunterswarm", (24,24), lambda p: [drone(p, 1, x, y, .72) for x, y in ((7,7),(17,8),(12,17))])

    def lightning(p, power):
        for line in [[(3,19),(9,16),(7,12),(14,12),(12,8),(21,4)],
                     [(9,16),(12,19),(19,17)],[(14,12),(18,11),(21,13)]] if power else [[(3,19),(9,16),(7,12),(14,12),(12,8),(21,4)]]:
            p.line(PLUM if power else OCEAN, *line, width=4)
            p.line(LILAC if power else CYAN, *line, width=2)
            p.line(AMBER if power else ICE, *line)
        for x, y in ((3,19),(21,4),(14,12)):
            p.dot(WHITE, x, y, 2)

    sprite("arc", (24,24), lambda p: lightning(p, 0))
    sprite("chainstorm", (24,24), lambda p: lightning(p, 1))

    def hive_icon(p):
        lightning(p, 1)
        for x, y in ((5,15),(18,7),(17,17)):
            drone(p, 2, x, y, .67)

    sprite("thunderhive", (24,24), hive_icon)

    def relay(p):
        for i in range(6):
            angle = i*math.pi/3
            a = (12+math.cos(angle)*11, 12+math.sin(angle)*11)
            b = (12+math.cos(angle)*7.5, 12+math.sin(angle)*7.5)
            c = (12+math.cos(angle+.29)*7, 12+math.sin(angle+.29)*7)
            p.line(INK, c,b,a,width=5)
            p.line(PURPLE, c,b,a,width=3)
            p.line(BRASS, b,a,width=2)
            p.dot(AMBER,*a,1.2)
            p.dot(ICE,*b,.75)

    sprite("thunder_relay", (40,40), relay)
    hero_layers = hero()
    composed = Image.new("RGBA", (224,174))
    for layer in hero_layers.values():
        composed.alpha_composite(layer)
    store("hangar", composed, layers=hero_layers)
    (output / "manifest.json").write_text(json.dumps({
        "source": "Original hand-authored pixel geometry. A01 and A04 are visual references only.",
        "entries": entries,
    }, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT)
    generate(parser.parse_args().output)
